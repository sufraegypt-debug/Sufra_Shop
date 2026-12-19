import { randomInt } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";
import { sendEmail } from "@/lib/modules/notifications/emailService";
import { VerificationPurpose } from "@prisma/client";

const COOLDOWN_SECONDS = 60;
const EXPIRATION_MINUTES = 10;
const MAX_ATTEMPTS = 5;

/**
 * Creates and sends a 6-digit numeric verification code for a specific user and purpose.
 * Enforces a 60-second cooldown between resend requests.
 */
export async function sendVerificationCode(
  userId: string,
  purpose: VerificationPurpose,
  locale?: "ar" | "en"
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new Error("USER_NOT_FOUND");
  }

  // Check 60-second cooldown on recent requests for this user & purpose
  const sixtySecondsAgo = new Date(Date.now() - COOLDOWN_SECONDS * 1000);
  const recentCode = await prisma.verificationCode.findFirst({
    where: {
      userId,
      purpose,
      createdAt: { gte: sixtySecondsAgo },
    },
    orderBy: { createdAt: "desc" },
  });

  if (recentCode) {
    const elapsedSec = Math.floor((Date.now() - recentCode.createdAt.getTime()) / 1000);
    const remainingSec = COOLDOWN_SECONDS - elapsedSec;
    throw new Error(`COOLDOWN_ACTIVE:${remainingSec}`);
  }

  // Generate 6-digit numeric code & hash it
  const rawCode = randomInt(100000, 1000000).toString();
  const hashCode = await bcrypt.hash(rawCode, 10);
  const expiresAt = new Date(Date.now() + EXPIRATION_MINUTES * 60 * 1000);

  // Store hashed verification code record
  const codeRecord = await prisma.verificationCode.create({
    data: {
      userId,
      code: hashCode,
      purpose,
      channel: "EMAIL",
      maxAttempts: MAX_ATTEMPTS,
      expiresAt,
    },
  });

  // Dispatch email notification
  const templateKey = purpose === "SIGNUP_VERIFICATION" ? "SIGNUP_VERIFICATION" : "PASSWORD_RESET";
  const emailResult = await sendEmail({
    templateKey,
    recipientEmail: user.email,
    recipientUserId: user.id,
    locale,
    variables: {
      fullName: user.fullName,
      code: rawCode,
    },
  });

  if (!emailResult.success) {
    // Roll back cooldown record so the user can retry once email delivery recovers
    await prisma.verificationCode.delete({ where: { id: codeRecord.id } }).catch(() => {});
    throw new Error(`EMAIL_DELIVERY_FAILED:${emailResult.error || "Unknown email error"}`);
  }

  return { success: true, expiresAt };
}

/**
 * Confirms a verification code provided by the user.
 * Validates expiration, attempt count, and bcrypt hash.
 */
export async function confirmVerificationCode(
  userId: string,
  rawCode: string,
  purpose: VerificationPurpose
) {
  const now = new Date();

  // Find the latest active unconsumed code for this user and purpose
  const codeRecord = await prisma.verificationCode.findFirst({
    where: {
      userId,
      purpose,
      consumedAt: null,
      expiresAt: { gt: now },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!codeRecord) {
    throw new Error("EXPIRED_OR_INVALID_CODE");
  }

  if (codeRecord.attempts >= codeRecord.maxAttempts) {
    throw new Error("MAX_ATTEMPTS_EXCEEDED");
  }

  // Only one concurrent request can claim each remaining attempt.
  const [attemptRecord] = await prisma.verificationCode.updateManyAndReturn({
    where: {
      id: codeRecord.id,
      attempts: { lt: codeRecord.maxAttempts },
      consumedAt: null,
      expiresAt: { gt: now },
    },
    data: { attempts: { increment: 1 } },
    select: { attempts: true, maxAttempts: true },
  });
  if (!attemptRecord) {
    throw new Error("MAX_ATTEMPTS_EXCEEDED");
  }

  // Verify bcrypt hash
  const isMatch = await bcrypt.compare(rawCode.trim(), codeRecord.code);
  if (!isMatch) {
    const remainingAttempts = Math.max(0, attemptRecord.maxAttempts - attemptRecord.attempts);
    if (remainingAttempts === 0) {
      throw new Error("MAX_ATTEMPTS_EXCEEDED");
    }
    throw new Error(`INVALID_CODE:${remainingAttempts}`);
  }

  // Mark code as consumed
  await prisma.verificationCode.update({
    where: { id: codeRecord.id },
    data: { consumedAt: now },
  });

  // Execute side-effect for signup verification
  if (purpose === "SIGNUP_VERIFICATION") {
    await prisma.user.update({
      where: { id: userId },
      data: { emailVerified: true },
    });
  }

  return { success: true };
}
