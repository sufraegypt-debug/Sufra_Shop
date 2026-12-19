import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  after: vi.fn(),
  findUnique: vi.fn(),
  sendVerificationCode: vi.fn(),
}));

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, after: mocks.after };
});
vi.mock("@/lib/db/prisma", () => ({
  prisma: { user: { findUnique: mocks.findUnique } },
}));
vi.mock("@/lib/modules/auth/verificationService", () => ({
  sendVerificationCode: mocks.sendVerificationCode,
}));

import { POST } from "../route";

describe("password reset request privacy", () => {
  afterEach(() => vi.clearAllMocks());

  it("returns the same status and body for existing and unknown accounts", async () => {
    mocks.findUnique.mockResolvedValueOnce({ id: "user-id" }).mockResolvedValueOnce(null);

    const existingResponse = await POST(
      new Request("http://localhost/api/v1/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({ email: "person@example.com" }),
      })
    );
    const existingBody = await existingResponse.json();

    const unknownResponse = await POST(
      new Request("http://localhost/api/v1/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({ email: "missing@example.com" }),
      })
    );
    const unknownBody = await unknownResponse.json();

    expect(existingResponse.status).toBe(200);
    expect(unknownResponse.status).toBe(existingResponse.status);
    expect(unknownBody).toEqual(existingBody);
    expect(mocks.after).toHaveBeenCalledTimes(1);
    expect(mocks.sendVerificationCode).not.toHaveBeenCalled();
  });

  it("runs reset-code delivery only after the response is formed", async () => {
    mocks.findUnique.mockResolvedValue({ id: "user-id" });
    mocks.sendVerificationCode.mockResolvedValue({ success: true });

    await POST(
      new Request("http://localhost/api/v1/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({ email: "person@example.com", locale: "en" }),
      })
    );

    expect(mocks.sendVerificationCode).not.toHaveBeenCalled();
    const deferredWork = mocks.after.mock.calls[0][0] as () => Promise<void>;
    await deferredWork();
    expect(mocks.sendVerificationCode).toHaveBeenCalledWith(
      "user-id",
      "PASSWORD_RESET",
      "en"
    );
  });
});
