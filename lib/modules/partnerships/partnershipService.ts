import { prisma } from "@/lib/db/prisma";
import { PartnershipTypeKey, PartnershipRequestStatus } from "@prisma/client";
import { z } from "zod";

export const CreatePartnershipRequestSchema = z.object({
  partnershipTypeKey: z.nativeEnum(PartnershipTypeKey, {
    message: "Invalid partnership type key",
  }),
  organizationName: z.string().min(2, "Organization name must be at least 2 characters").max(150),
  industry: z.string().max(100).optional().nullable(),
  organizationSize: z.string().max(50).optional().nullable(),
  organizationWebsite: z.string().url("Invalid website URL").or(z.string().length(0)).optional().nullable(),
  contactName: z.string().min(2, "Contact name must be at least 2 characters").max(150),
  jobTitle: z.string().max(100).optional().nullable(),
  email: z.string().email("Invalid email format").max(255),
  phone: z.string().min(6, "Phone number must be at least 6 characters").max(30),
  city: z.string().max(100).optional().nullable(),
  message: z.string().max(2000).optional().nullable(),
});

export type CreatePartnershipRequestInput = z.infer<typeof CreatePartnershipRequestSchema>;

export async function getPartnershipTypes() {
  const types = await prisma.partnershipType.findMany({
    where: { isActive: true },
    orderBy: { displayOrder: "asc" },
  });

  return types.map((t) => ({
    id: t.id,
    key: t.key,
    name: t.name,
    description: t.description,
    displayOrder: t.displayOrder,
    isActive: t.isActive,
  }));
}

export async function createPartnershipRequest(input: CreatePartnershipRequestInput) {
  const validated = CreatePartnershipRequestSchema.parse(input);
  const normalizedEmail = validated.email.trim().toLowerCase();

  // Basic anti-spam check: prevent duplicate submissions within 60 seconds from same email
  const oneMinuteAgo = new Date(Date.now() - 60 * 1000);
  const recentSubmission = await prisma.partnershipRequest.findFirst({
    where: {
      email: normalizedEmail,
      createdAt: { gte: oneMinuteAgo },
    },
  });

  if (recentSubmission) {
    throw new Error("RATE_LIMIT_EXCEEDED");
  }

  // Verify partnershipType exists
  const typeRecord = await prisma.partnershipType.findUnique({
    where: { key: validated.partnershipTypeKey },
  });

  const createdRequest = await prisma.partnershipRequest.create({
    data: {
      partnershipTypeId: typeRecord?.id || null,
      partnershipTypeKey: validated.partnershipTypeKey,
      organizationName: validated.organizationName.trim(),
      industry: validated.industry?.trim() || null,
      organizationSize: validated.organizationSize?.trim() || null,
      organizationWebsite: validated.organizationWebsite?.trim() || null,
      contactName: validated.contactName.trim(),
      jobTitle: validated.jobTitle?.trim() || null,
      email: normalizedEmail,
      phone: validated.phone.trim(),
      city: validated.city?.trim() || null,
      message: validated.message?.trim() || null,
      status: PartnershipRequestStatus.NEW,
    },
  });

  return {
    id: createdRequest.id,
    partnershipTypeKey: createdRequest.partnershipTypeKey,
    organizationName: createdRequest.organizationName,
    contactName: createdRequest.contactName,
    email: createdRequest.email,
    phone: createdRequest.phone,
    status: createdRequest.status,
    createdAt: createdRequest.createdAt,
  };
}
