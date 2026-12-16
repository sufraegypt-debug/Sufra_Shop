import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";
import { signJwtToken, TokenPayload } from "@/lib/middleware/authGuard";
import { z } from "zod";

export const RegisterSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  password: z.string().min(6, "Password must be at least 6 characters"),
  locale: z.enum(["ar", "en"]).optional(),
});

export const LoginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
  totpCode: z.string().optional(),
});

import { sendVerificationCode } from "@/lib/modules/auth/verificationService";

export async function registerUser(input: z.infer<typeof RegisterSchema>) {
  const validated = RegisterSchema.parse(input);
  const normalizedEmail = validated.email.toLowerCase();

  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existing) {
    throw new Error("EMAIL_EXISTS");
  }

  // Check if email previously subscribed to newsletter
  const newsletterSub = await prisma.newsletterSubscriber.findUnique({
    where: { email: normalizedEmail },
  });
  const isSubscribedToNewsletter = !!(newsletterSub && newsletterSub.isActive);

  const passwordHash = await bcrypt.hash(validated.password, 10);

  const user = await prisma.user.create({
    data: {
      fullName: validated.fullName,
      email: normalizedEmail,
      phone: validated.phone || null,
      passwordHash,
      role: "CUSTOMER",
      locale: validated.locale || "ar",
      isSubscribedToNewsletter,
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      role: true,
      emailVerified: true,
      isSubscribedToNewsletter: true,
      createdAt: true,
    },
  });

  // Automatically dispatch signup verification email code
  let verificationEmailSent = false;
  try {
    await sendVerificationCode(user.id, "SIGNUP_VERIFICATION", validated.locale);
    verificationEmailSent = true;
  } catch (err) {
    console.error("[Register] Failed to send verification email on signup:", err);
  }

  const payload: TokenPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
  };

  const token = signJwtToken(payload);

  return { user, token, verificationEmailSent };
}

export async function loginUser(input: z.infer<typeof LoginSchema>) {
  const validated = LoginSchema.parse(input);

  const user = await prisma.user.findUnique({
    where: { email: validated.email.toLowerCase() },
  });

  if (!user || !user.passwordHash) {
    throw new Error("INVALID_CREDENTIALS");
  }

  const isMatch = await bcrypt.compare(validated.password, user.passwordHash);
  if (!isMatch) {
    throw new Error("INVALID_CREDENTIALS");
  }

  if (!user.isActive || user.deletedAt) {
    throw new Error("ACCOUNT_DISABLED");
  }

  // Enforce 2FA for Owner/Manager accounts when enabled
  if ((user.role === "OWNER" || user.role === "MANAGER") && user.twoFactorEnabled && user.twoFactorSecret) {
    if (!validated.totpCode) {
      throw new Error("TOTP_REQUIRED");
    }
    const { verifyTotpCode } = await import("@/lib/modules/auth/totpService");
    if (!verifyTotpCode(user.twoFactorSecret, validated.totpCode)) {
      throw new Error("INVALID_TOTP_CODE");
    }
  }

  const payload: TokenPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
    sv: user.sessionVersion,
  };

  const token = signJwtToken(payload);

  return {
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      adminLocale: user.adminLocale,
      twoFactorEnabled: user.twoFactorEnabled,
      createdAt: user.createdAt,
    },
    token,
  };
}
