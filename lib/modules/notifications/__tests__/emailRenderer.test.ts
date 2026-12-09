import { describe, it, expect } from "vitest";
import {
  validateEmailTemplateContent,
  renderEmailPreview,
  signUnsubscribeToken,
  verifyUnsubscribeToken,
} from "../emailRenderer";

describe("emailRenderer", () => {
  it("detects unclosed HTML tags, unknown placeholders, missing unsubscribe link, and >102KB body", () => {
    const res = validateEmailTemplateContent({
      subjectEn: "Promo for {{unknownVar}}",
      bodyEn: "<div><p>Hello {{fullName}}",
      isMarketing: true,
      declaredPlaceholders: ["fullName", "unsubscribeUrl"],
    });

    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("Unclosed HTML"))).toBe(true);
    expect(res.errors.some((e) => e.includes("unsubscribeUrl"))).toBe(true);
    expect(res.errors.some((e) => e.includes("unknownVar"))).toBe(true);

    const oversized = validateEmailTemplateContent({
      subjectEn: "Hello",
      bodyEn: `<p>${"a".repeat(105 * 1024)}</p><a href="{{unsubscribeUrl}}">Unsubscribe</a>`,
      isMarketing: true,
      declaredPlaceholders: ["unsubscribeUrl"],
    });
    expect(oversized.valid).toBe(false);
    expect(oversized.errors.some((e) => e.includes("102KB"))).toBe(true);
  });

  it("renders placeholders completely leaving zero raw braces when sample values are provided", () => {
    const out = renderEmailPreview({
      subject: "Order #{{orderNumber}} confirmed",
      htmlBody: `<p>Hi {{fullName}}, total {{totalAmount}} EGP. <a href="{{unsubscribeUrl}}">Unsubscribe</a></p>`,
      variables: {
        orderNumber: "SUFRA-1024",
        fullName: "Ahmed Hassan",
        totalAmount: "245.00",
        unsubscribeUrl: "https://sufra.site/api/v1/emails/unsubscribe?email=a&sig=b",
      },
      dir: "ltr",
    });

    expect(out.unresolvedTokens).toEqual([]);
    expect(out.subject).toBe("Order #SUFRA-1024 confirmed");
    expect(out.html).not.toContain("{{");
    expect(out.html).toContain("Ahmed Hassan");
  });

  it("verifies HMAC unsubscribe tokens safely", () => {
    const sig = signUnsubscribeToken("User@Example.COM");
    expect(verifyUnsubscribeToken("user@example.com", sig)).toBe(true);
    expect(verifyUnsubscribeToken("other@example.com", sig)).toBe(false);
  });
});

