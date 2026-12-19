import bcrypt from "bcryptjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { confirmVerificationCode } from "../verificationService";

const activeCode = {
  id: "verification-code-id",
  userId: "user-id",
  channel: "EMAIL",
  code: "hashed-code",
  purpose: "PASSWORD_RESET" as const,
  attempts: 4,
  maxAttempts: 5,
  expiresAt: new Date(Date.now() + 60_000),
  consumedAt: null,
  createdAt: new Date(),
};

describe("confirmVerificationCode attempt limit", () => {
  afterEach(() => vi.restoreAllMocks());

  it("atomically claims an attempt only while below the maximum", async () => {
    vi.spyOn(prisma.verificationCode, "findFirst").mockResolvedValue(activeCode as never);
    const updateManyAndReturn = vi
      .spyOn(prisma.verificationCode, "updateManyAndReturn")
      .mockResolvedValue([{ attempts: 5, maxAttempts: 5 }] as never);
    vi.spyOn(bcrypt, "compare").mockResolvedValue(false);

    await expect(
      confirmVerificationCode("user-id", "wrong-code", "PASSWORD_RESET")
    ).rejects.toThrow("MAX_ATTEMPTS_EXCEEDED");

    expect(updateManyAndReturn).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: activeCode.id,
          attempts: { lt: activeCode.maxAttempts },
        }),
        data: { attempts: { increment: 1 } },
      })
    );
  });

  it("does not compare a code when the atomic attempt claim fails", async () => {
    vi.spyOn(prisma.verificationCode, "findFirst").mockResolvedValue(activeCode as never);
    vi.spyOn(prisma.verificationCode, "updateManyAndReturn").mockResolvedValue([] as never);
    const compare = vi.spyOn(bcrypt, "compare").mockResolvedValue(false);

    await expect(
      confirmVerificationCode("user-id", "wrong-code", "PASSWORD_RESET")
    ).rejects.toThrow("MAX_ATTEMPTS_EXCEEDED");

    expect(compare).not.toHaveBeenCalled();
  });

  it("reports remaining attempts from the atomic update result", async () => {
    vi.spyOn(prisma.verificationCode, "findFirst").mockResolvedValue({
      ...activeCode,
      attempts: 1,
    } as never);
    vi.spyOn(prisma.verificationCode, "updateManyAndReturn").mockResolvedValue([
      { attempts: 2, maxAttempts: 5 },
    ] as never);
    vi.spyOn(bcrypt, "compare").mockResolvedValue(false);

    await expect(
      confirmVerificationCode("user-id", "wrong-code", "PASSWORD_RESET")
    ).rejects.toThrow("INVALID_CODE:3");
  });
});
