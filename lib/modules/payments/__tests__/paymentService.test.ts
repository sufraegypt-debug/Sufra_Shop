import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildPaymobHmacPayload,
  verifyPaymobWebhookSignature,
} from "../paymentService";

const sampleTransaction = {
  amount_cents: 100000,
  created_at: "2024-06-13T11:33:44.592345",
  currency: "EGP",
  error_occured: false,
  has_parent_transaction: false,
  id: 192036465,
  integration_id: 4097558,
  is_3d_secure: true,
  is_auth: false,
  is_capture: false,
  is_refunded: false,
  is_standalone_payment: true,
  is_voided: false,
  order: { id: 217503754 },
  owner: 302852,
  pending: false,
  source_data: { pan: "2346", sub_type: "MasterCard", type: "card" },
  success: true,
};

const sampleHmacPayload =
  "1000002024-06-13T11:33:44.592345EGPfalsefalse1920364654097558truefalsefalsefalsetruefalse217503754302852false2346MasterCardcardtrue";

describe("Paymob webhook HMAC", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("builds the documented canonical payload for nested POST callbacks", () => {
    expect(buildPaymobHmacPayload({ obj: sampleTransaction })).toBe(sampleHmacPayload);
  });

  it("builds the same canonical payload for flat GET callback fields", () => {
    const flatPayload: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(sampleTransaction)) {
      if (key !== "order" && key !== "source_data") {
        flatPayload[key] = String(value);
      }
    }
    flatPayload.order_id = "217503754";
    flatPayload["source_data.pan"] = "2346";
    flatPayload["source_data.sub_type"] = "MasterCard";
    flatPayload["source_data.type"] = "card";

    expect(buildPaymobHmacPayload(flatPayload)).toBe(sampleHmacPayload);
  });

  it("accepts a valid signature and rejects a modified transaction", () => {
    const secret = "unit-test-paymob-secret";
    vi.stubEnv("PAYMOB_HMAC_SECRET", secret);
    const signature = createHmac("sha512", secret).update(sampleHmacPayload).digest("hex");

    expect(verifyPaymobWebhookSignature({ obj: sampleTransaction }, signature)).toBe(true);
    expect(
      verifyPaymobWebhookSignature(
        { obj: { ...sampleTransaction, success: false } },
        signature
      )
    ).toBe(false);
    expect(verifyPaymobWebhookSignature({ obj: sampleTransaction }, null)).toBe(false);
  });
});