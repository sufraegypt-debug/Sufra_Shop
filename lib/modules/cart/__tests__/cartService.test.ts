import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { getOrCreateCart } from "../cartService";

describe("getOrCreateCart", () => {
  afterEach(() => vi.restoreAllMocks());

  it("upserts by userId for authenticated carts", async () => {
    const upsert = vi.spyOn(prisma.cart, "upsert").mockResolvedValue({} as never);

    await getOrCreateCart("user-1", "session-1");

    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1" },
        update: {},
        create: { userId: "user-1" },
      })
    );
  });

  it("upserts by sessionId for guest carts", async () => {
    const upsert = vi.spyOn(prisma.cart, "upsert").mockResolvedValue({} as never);

    await getOrCreateCart(null, "session-1");

    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { sessionId: "session-1" },
        update: {},
        create: { sessionId: "session-1" },
      })
    );
  });

  it("requires a user or guest session", async () => {
    await expect(getOrCreateCart(null, null)).rejects.toThrow("SESSION_OR_USER_REQUIRED");
  });
});
