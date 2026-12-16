import { prisma } from "@/lib/db/prisma";
import { WALLET_AUTO_APPROVE } from "@/lib/config/features";
import { parseEgyptianNationalId } from "@/lib/modules/wallet/walletService";
import {
  uploadImageToCloudinary,
  deleteImageFromCloudinary,
  getPrivateSignedImageUrl,
} from "@/lib/modules/products/cloudinaryService";
import { logAdminAudit } from "@/lib/modules/admin/auditService";
import { WalletApplicationStatus, WalletStatus } from "@prisma/client";
import { z } from "zod";

export const EGYPTIAN_MOBILE_REGEX = /^01[0125][0-9]{8}$/;
export const MIN_ID_IMAGE_BYTES = 300 * 1024;
export const MAX_ID_IMAGE_BYTES = 8 * 1024 * 1024;
export const MIN_ID_IMAGE_WIDTH = 900;
export const MIN_ID_IMAGE_HEIGHT = 560;

export const WalletApplicationSchema = z.object({
  fullName: z.string().trim().min(3, "Full name must be at least 3 characters."),
  phone: z
    .string()
    .trim()
    .regex(EGYPTIAN_MOBILE_REGEX, "Valid Egyptian mobile number is required."),
  nationalId: z
    .string()
    .trim()
    .superRefine((val, ctx) => {
      const parsed = parseEgyptianNationalId(val);
      if (!parsed.valid) {
        ctx.addIssue({
          code: "custom",
          message: `Invalid Egyptian National ID (${parsed.reason}).`,
        });
      }
    }),
  governorate: z.string().trim().min(2, "Governorate is required."),
  area: z.string().trim().min(2, "Area is required."),
  street: z.string().trim().min(2, "Street is required."),
  consent: z.literal(true, {
    error: "Consent is required to verify your identity details.",
  }),
});

export async function submitWalletApplication(input: {
  userId: string;
  fullName: string;
  phone: string;
  nationalId: string;
  governorate: string;
  area: string;
  street: string;
  consent: boolean;
  front: { buffer: Buffer; format: string };
  back: { buffer: Buffer; format: string };
}): Promise<{
  status: WalletApplicationStatus;
  wallet: { balance: number; currency: string } | null;
}> {
  const existingWallet = await prisma.walletAccount.findUnique({
    where: { userId: input.userId },
    select: { id: true },
  });
  if (existingWallet) {
    throw new Error("WALLET_EXISTS");
  }

  const pendingApp = await prisma.walletApplication.findFirst({
    where: { userId: input.userId, status: WalletApplicationStatus.PENDING },
    select: { id: true },
  });
  if (pendingApp) {
    throw new Error("APPLICATION_PENDING");
  }

  const validated = WalletApplicationSchema.parse({
    fullName: input.fullName,
    phone: input.phone,
    nationalId: input.nationalId,
    governorate: input.governorate,
    area: input.area,
    street: input.street,
    consent: input.consent,
  });

  const parsedId = parseEgyptianNationalId(validated.nationalId);
  if (!parsedId.valid) {
    throw new Error("INVALID_NATIONAL_ID");
  }

  if (
    input.front.buffer.length < MIN_ID_IMAGE_BYTES ||
    input.back.buffer.length < MIN_ID_IMAGE_BYTES
  ) {
    throw new Error("IMAGE_TOO_SMALL");
  }
  if (
    input.front.buffer.length > MAX_ID_IMAGE_BYTES ||
    input.back.buffer.length > MAX_ID_IMAGE_BYTES
  ) {
    throw new Error("FILE_TOO_LARGE");
  }

  const folder = `sufra/wallet-kyc/${input.userId}`;
  let frontUpload: { publicId: string; format?: string; width: number; height: number } | null = null;
  let backUpload: { publicId: string; format?: string; width: number; height: number } | null = null;

  const cleanupUploads = async () => {
    const ops: Array<Promise<unknown>> = [];
    if (frontUpload) {
      ops.push(
        deleteImageFromCloudinary(frontUpload.publicId, { type: "private" }).catch(() => {})
      );
    }
    if (backUpload) {
      ops.push(
        deleteImageFromCloudinary(backUpload.publicId, { type: "private" }).catch(() => {})
      );
    }
    await Promise.all(ops);
  };

  try {
    frontUpload = await uploadImageToCloudinary(input.front.buffer, folder, {
      type: "private",
      allowedFormats: ["jpg", "jpeg", "png", "webp"],
      maxBytes: MAX_ID_IMAGE_BYTES,
    });
    if (frontUpload.width < MIN_ID_IMAGE_WIDTH || frontUpload.height < MIN_ID_IMAGE_HEIGHT) {
      throw new Error("IMAGE_DIMENSIONS_TOO_SMALL");
    }

    backUpload = await uploadImageToCloudinary(input.back.buffer, folder, {
      type: "private",
      allowedFormats: ["jpg", "jpeg", "png", "webp"],
      maxBytes: MAX_ID_IMAGE_BYTES,
    });
    if (backUpload.width < MIN_ID_IMAGE_WIDTH || backUpload.height < MIN_ID_IMAGE_HEIGHT) {
      throw new Error("IMAGE_DIMENSIONS_TOO_SMALL");
    }

    const cleanedNationalId = validated.nationalId.replace(/[\s-]/g, "");
    const now = new Date();
    const initialStatus = WALLET_AUTO_APPROVE
      ? WalletApplicationStatus.APPROVED
      : WalletApplicationStatus.PENDING;

    const result = await prisma.$transaction(async (tx) => {
      const txWallet = await tx.walletAccount.findUnique({
        where: { userId: input.userId },
        select: { id: true },
      });
      if (txWallet) {
        throw new Error("WALLET_EXISTS");
      }

      const txPending = await tx.walletApplication.findFirst({
        where: { userId: input.userId, status: WalletApplicationStatus.PENDING },
        select: { id: true },
      });
      if (txPending) {
        throw new Error("APPLICATION_PENDING");
      }

      const createdApp = await tx.walletApplication.create({
        data: {
          userId: input.userId,
          status: initialStatus,
          fullName: validated.fullName,
          phone: validated.phone,
          nationalId: cleanedNationalId,
          dateOfBirth: parsedId.dateOfBirth,
          governorate: validated.governorate,
          area: validated.area,
          street: validated.street,
          consentAt: now,
          frontImagePublicId: frontUpload!.publicId,
          frontImageFormat: frontUpload!.format || input.front.format || "jpg",
          backImagePublicId: backUpload!.publicId,
          backImageFormat: backUpload!.format || input.back.format || "jpg",
          reviewedAt: WALLET_AUTO_APPROVE ? now : null,
        },
      });

      if (WALLET_AUTO_APPROVE) {
        await tx.walletAccount.create({
          data: {
            userId: input.userId,
            currency: "EGP",
            status: WalletStatus.ACTIVE,
            activatedAt: now,
            applicationId: createdApp.id,
          },
        });
        return {
          status: WalletApplicationStatus.APPROVED,
          wallet: { balance: 0, currency: "EGP" },
        };
      }

      return {
        status: WalletApplicationStatus.PENDING,
        wallet: null,
      };
    });

    return result;
  } catch (err) {
    await cleanupUploads();
    throw err;
  }
}

export interface WalletApplicationSummaryRow {
  id: string;
  status: WalletApplicationStatus;
  fullName: string;
  phone: string;
  nationalIdMasked: string;
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  walletStatus: WalletStatus | null;
  imageCount: number;
}

export async function listWalletApplications(filter: {
  status?: WalletApplicationStatus;
  limit?: number;
}): Promise<WalletApplicationSummaryRow[]> {
  const take = Math.max(1, Math.min(100, filter.limit || 50));
  const rows = await prisma.walletApplication.findMany({
    where: filter.status ? { status: filter.status } : undefined,
    orderBy: { submittedAt: "desc" },
    take,
    select: {
      id: true,
      status: true,
      fullName: true,
      phone: true,
      nationalId: true,
      frontImagePublicId: true,
      backImagePublicId: true,
      submittedAt: true,
      reviewedAt: true,
      rejectionReason: true,
      wallet: {
        select: { status: true },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    fullName: row.fullName,
    phone: row.phone,
    nationalIdMasked: `••••••••••${row.nationalId.slice(-4)}`,
    submittedAt: row.submittedAt.toISOString(),
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    rejectionReason: row.rejectionReason ?? null,
    walletStatus: row.wallet?.status ?? null,
    imageCount: (row.frontImagePublicId ? 1 : 0) + (row.backImagePublicId ? 1 : 0),
  }));
}

export async function getWalletApplication(
  id: string,
  includeFullNationalId: boolean
) {
  const app = await prisma.walletApplication.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, email: true, fullName: true } },
      wallet: { select: { id: true, status: true, currency: true, activatedAt: true } },
    },
  });

  if (!app) {
    throw new Error("APPLICATION_NOT_FOUND");
  }

  const frontUrl = app.frontImagePublicId
    ? getPrivateSignedImageUrl(app.frontImagePublicId, app.frontImageFormat || "jpg", 600)
    : null;
  const backUrl = app.backImagePublicId
    ? getPrivateSignedImageUrl(app.backImagePublicId, app.backImageFormat || "jpg", 600)
    : null;

  return {
    id: app.id,
    userId: app.userId,
    userEmail: app.user.email,
    status: app.status,
    fullName: app.fullName,
    phone: app.phone,
    nationalId: includeFullNationalId
      ? app.nationalId
      : `••••••••••${app.nationalId.slice(-4)}`,
    dateOfBirth: app.dateOfBirth.toISOString(),
    governorate: app.governorate,
    area: app.area,
    street: app.street,
    consentAt: app.consentAt.toISOString(),
    submittedAt: app.submittedAt.toISOString(),
    reviewedAt: app.reviewedAt ? app.reviewedAt.toISOString() : null,
    reviewedById: app.reviewedById ?? null,
    rejectionReason: app.rejectionReason ?? null,
    walletStatus: app.wallet?.status ?? null,
    walletActivatedAt: app.wallet?.activatedAt ? app.wallet.activatedAt.toISOString() : null,
    frontUrl,
    backUrl,
  };
}

export async function reviewWalletApplication(input: {
  applicationId: string;
  decision: "APPROVE" | "REJECT" | "SUSPEND";
  reason?: string;
  admin: { userId: string; fullName: string };
  req?: Request;
}) {
  const existingApp = await prisma.walletApplication.findUnique({
    where: { id: input.applicationId },
    include: {
      wallet: true,
    },
  });

  if (!existingApp) {
    throw new Error("APPLICATION_NOT_FOUND");
  }

  const now = new Date();
  const trimmedReason = input.reason?.trim() || "";

  if (input.decision === "REJECT" && trimmedReason.length < 5) {
    throw new Error("REJECTION_REASON_REQUIRED");
  }

  const result = await prisma.$transaction(async (tx) => {
    if (input.decision === "APPROVE") {
      const updatedApp = await tx.walletApplication.update({
        where: { id: existingApp.id },
        data: {
          status: WalletApplicationStatus.APPROVED,
          reviewedById: input.admin.userId,
          reviewedAt: now,
          rejectionReason: null,
        },
      });

      const userWallet = await tx.walletAccount.findUnique({
        where: { userId: existingApp.userId },
      });

      let walletRecord = userWallet;
      if (!userWallet) {
        walletRecord = await tx.walletAccount.create({
          data: {
            userId: existingApp.userId,
            currency: "EGP",
            status: WalletStatus.ACTIVE,
            activatedAt: now,
            applicationId: existingApp.id,
          },
        });
      } else if (userWallet.applicationId === existingApp.id && userWallet.status === WalletStatus.SUSPENDED) {
        walletRecord = await tx.walletAccount.update({
          where: { id: userWallet.id },
          data: { status: WalletStatus.ACTIVE },
        });
      } else if (userWallet.applicationId && userWallet.applicationId !== existingApp.id) {
        throw new Error("WALLET_EXISTS");
      }

      return { application: updatedApp, wallet: walletRecord };
    }

    if (input.decision === "REJECT") {
      if (existingApp.wallet) {
        throw new Error("WALLET_EXISTS");
      }

      const updatedApp = await tx.walletApplication.update({
        where: { id: existingApp.id },
        data: {
          status: WalletApplicationStatus.REJECTED,
          reviewedById: input.admin.userId,
          reviewedAt: now,
          rejectionReason: trimmedReason,
        },
      });

      return { application: updatedApp, wallet: null };
    }

    // SUSPEND
    const userWallet = await tx.walletAccount.findUnique({
      where: { userId: existingApp.userId },
    });
    if (!userWallet) {
      throw new Error("WALLET_NOT_FOUND");
    }

    const updatedWallet = await tx.walletAccount.update({
      where: { id: userWallet.id },
      data: { status: WalletStatus.SUSPENDED },
    });

    const updatedApp = await tx.walletApplication.update({
      where: { id: existingApp.id },
      data: {
        reviewedById: input.admin.userId,
        reviewedAt: now,
        ...(trimmedReason ? { rejectionReason: trimmedReason } : {}),
      },
    });

    return { application: updatedApp, wallet: updatedWallet };
  });

  if (input.decision === "REJECT") {
    const deleteOps: Array<Promise<unknown>> = [];
    if (existingApp.frontImagePublicId) {
      deleteOps.push(
        deleteImageFromCloudinary(existingApp.frontImagePublicId, { type: "private" }).catch(() => {})
      );
    }
    if (existingApp.backImagePublicId) {
      deleteOps.push(
        deleteImageFromCloudinary(existingApp.backImagePublicId, { type: "private" }).catch(() => {})
      );
    }
    await Promise.all(deleteOps);
  }

  await logAdminAudit({
    adminUserId: input.admin.userId,
    adminName: input.admin.fullName,
    action: `WALLET_APPLICATION_${input.decision}`,
    entityType: "WALLET_APPLICATION",
    entityId: existingApp.id,
    beforeJson: {
      status: existingApp.status,
      walletStatus: existingApp.wallet?.status || null,
      rejectionReason: existingApp.rejectionReason,
    },
    afterJson: {
      status: result.application.status,
      walletStatus: result.wallet?.status || null,
      rejectionReason: result.application.rejectionReason,
    },
    req: input.req,
  });

  return result;
}
