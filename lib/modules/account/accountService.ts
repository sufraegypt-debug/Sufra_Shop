import { prisma } from "@/lib/db/prisma";
import {
  uploadImageToCloudinary,
  deleteImageFromCloudinary,
} from "@/lib/modules/products/cloudinaryService";

const MAX_AVATAR_BYTES_AFTER_OPT = 2 * 1024 * 1024;
const MIN_AVATAR_DIMENSION = 200;

export async function setUserAvatar(
  userId: string,
  buffer: Buffer
): Promise<{ avatarUrl: string }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      isActive: true,
      deletedAt: true,
      avatarUrl: true,
      avatarPublicId: true,
    },
  });

  if (!user || !user.isActive || user.deletedAt) {
    throw new Error("USER_NOT_FOUND");
  }

  const upload = await uploadImageToCloudinary(
    buffer,
    `sufra/avatars/${userId}`
  );

  if (upload.bytes > MAX_AVATAR_BYTES_AFTER_OPT) {
    await deleteImageFromCloudinary(upload.publicId).catch(() => {});
    throw new Error("IMAGE_TOO_LARGE_AFTER_OPT");
  }

  if (
    upload.width < MIN_AVATAR_DIMENSION ||
    upload.height < MIN_AVATAR_DIMENSION
  ) {
    await deleteImageFromCloudinary(upload.publicId).catch(() => {});
    const err = new Error(
      `IMAGE_DIMENSIONS_TOO_SMALL: ${upload.width}x${upload.height}px (minimum ${MIN_AVATAR_DIMENSION}x${MIN_AVATAR_DIMENSION} required)`
    );
    (err as Error & { code?: string }).code = "IMAGE_DIMENSIONS_TOO_SMALL";
    throw err;
  }

  const previousPublicId = user.avatarPublicId;

  await prisma.user.update({
    where: { id: userId },
    data: {
      avatarUrl: upload.secureUrl,
      avatarPublicId: upload.publicId,
    },
  });

  if (previousPublicId && previousPublicId !== upload.publicId) {
    try {
      await deleteImageFromCloudinary(previousPublicId);
    } catch (err) {
      console.error("Best-effort cleanup of previous avatar failed:", err);
    }
  }

  return { avatarUrl: upload.secureUrl };
}

export async function clearUserAvatar(
  userId: string
): Promise<{ avatarUrl: null }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      isActive: true,
      deletedAt: true,
      avatarPublicId: true,
    },
  });

  if (!user || !user.isActive || user.deletedAt) {
    throw new Error("USER_NOT_FOUND");
  }

  const previousPublicId = user.avatarPublicId;

  await prisma.user.update({
    where: { id: userId },
    data: {
      avatarUrl: null,
      avatarPublicId: null,
    },
  });

  if (previousPublicId) {
    try {
      await deleteImageFromCloudinary(previousPublicId);
    } catch (err) {
      console.error("Best-effort cleanup of deleted avatar failed:", err);
    }
  }

  return { avatarUrl: null };
}
