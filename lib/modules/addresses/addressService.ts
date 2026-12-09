import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

export const AddressSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  phone: z.string().min(8, "Phone number is required"),
  governorate: z.string().min(2, "Governorate is required"),
  city: z.string().min(2, "City is required"),
  area: z.string().min(2, "Area is required"),
  street: z.string().min(2, "Street address is required"),
  building: z.string().min(1, "Building number is required"),
  floor: z.string().optional(),
  apartment: z.string().optional(),
  notes: z.string().optional(),
  isDefault: z.boolean().optional().default(false),
});

export async function getUserAddresses(userId: string) {
  return await prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
}

export async function createAddress(userId: string, input: z.infer<typeof AddressSchema>) {
  const validated = AddressSchema.parse(input);

  if (validated.isDefault) {
    await prisma.address.updateMany({
      where: { userId },
      data: { isDefault: false },
    });
  }

  // If user has no existing addresses, make this default automatically
  const count = await prisma.address.count({ where: { userId } });
  const shouldBeDefault = count === 0 ? true : validated.isDefault;

  return await prisma.address.create({
    data: {
      userId,
      fullName: validated.fullName,
      phone: validated.phone,
      governorate: validated.governorate,
      city: validated.city,
      area: validated.area,
      street: validated.street,
      building: validated.building,
      floor: validated.floor || null,
      apartment: validated.apartment || null,
      notes: validated.notes || null,
      isDefault: shouldBeDefault,
    },
  });
}

export async function updateAddress(userId: string, addressId: string, input: Partial<z.infer<typeof AddressSchema>>) {
  const existing = await prisma.address.findFirst({
    where: { id: addressId, userId },
  });

  if (!existing) {
    throw new Error("ADDRESS_NOT_FOUND");
  }

  if (input.isDefault) {
    await prisma.address.updateMany({
      where: { userId },
      data: { isDefault: false },
    });
  }

  return await prisma.address.update({
    where: { id: addressId },
    data: input,
  });
}

export async function deleteAddress(userId: string, addressId: string) {
  const existing = await prisma.address.findFirst({
    where: { id: addressId, userId },
  });

  if (!existing) {
    throw new Error("ADDRESS_NOT_FOUND");
  }

  await prisma.address.delete({ where: { id: addressId } });
}
