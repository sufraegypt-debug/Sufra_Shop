import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { removePushSubscription } from "../pushService";

describe("removePushSubscription ownership", () => {
  afterEach(() => vi.restoreAllMocks());

  it("scopes endpoint deletion to the requesting user", async () => {
    const deleteMany = vi.spyOn(prisma.pushSubscription, "deleteMany").mockResolvedValue({ count: 1 });

    await removePushSubscription("user-1", "https://push.example/subscription");

    expect(deleteMany).toHaveBeenCalledWith({
      where: { endpoint: "https://push.example/subscription", userId: "user-1" },
    });
  });

  it("removes only the requesting user's subscriptions when no endpoint is given", async () => {
    const deleteMany = vi.spyOn(prisma.pushSubscription, "deleteMany").mockResolvedValue({ count: 2 });

    await removePushSubscription("user-1");

    expect(deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
  });
});
