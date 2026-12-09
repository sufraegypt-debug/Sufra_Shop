import crypto from "node:crypto";

const VOID_HTML_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

export const MAX_EMAIL_BODY_BYTES = 102 * 1024; // 102 KB

export function extractPlaceholderTokens(text: string): string[] {
  const found = new Set<string>();
  const matches = text.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g);
  for (const m of matches) {
    found.add(m[1]);
  }
  return Array.from(found);
}

/**
 * Checks for unclosed or mismatched HTML tags (ignoring HTML comments and void elements).
 */
export function findUnclosedHtmlTags(html: string): string[] {
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!DOCTYPE[^>]*>/gi, "");
  const stack: string[] = [];
  const tagRegex = /<\s*(\/)?\s*([a-zA-Z][a-zA-Z0-9:-]*)([^>]*)>/g;

  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(cleaned)) !== null) {
    const isClosing = Boolean(match[1]);
    const tagName = match[2].toLowerCase();
    const attrs = match[3] || "";
    const isSelfClosing = attrs.trim().endsWith("/") || VOID_HTML_TAGS.has(tagName);

    if (isSelfClosing) continue;

    if (!isClosing) {
      stack.push(tagName);
    } else {
      const idx = stack.lastIndexOf(tagName);
      if (idx === -1) {
        stack.push(`</${tagName}>`);
      } else {
        stack.splice(idx, 1);
      }
    }
  }

  return stack;
}

export interface ValidateEmailTemplateInput {
  subjectEn: string;
  subjectAr?: string | null;
  bodyEn: string;
  bodyAr?: string | null;
  isMarketing: boolean;
  declaredPlaceholders?: string[];
}

export interface EmailValidationResult {
  valid: boolean;
  errors: string[];
  detectedPlaceholders: string[];
}

export function validateEmailTemplateContent(
  input: ValidateEmailTemplateInput
): EmailValidationResult {
  const errors: string[] = [];

  const variants = [
    { label: "EN", subject: input.subjectEn || "", body: input.bodyEn || "" },
    ...(input.bodyAr
      ? [{ label: "AR", subject: input.subjectAr || "", body: input.bodyAr }]
      : []),
  ];

  const allPlaceholders = new Set<string>();

  for (const v of variants) {
    const bodyBytes = Buffer.byteLength(v.body, "utf8");
    if (bodyBytes > MAX_EMAIL_BODY_BYTES) {
      errors.push(
        `Email body (${v.label}) exceeds 102KB (${(bodyBytes / 1024).toFixed(1)}KB).`
      );
    }

    const unclosed = findUnclosedHtmlTags(v.body);
    if (unclosed.length > 0) {
      errors.push(
        `Unclosed HTML tag(s) detected in ${v.label} body: ${unclosed.join(", ")}.`
      );
    }

    for (const token of extractPlaceholderTokens(`${v.subject} ${v.body}`)) {
      allPlaceholders.add(token);
    }

    if (input.isMarketing) {
      const hasUnsubscribe =
        /\{\{\s*unsubscribeUrl\s*\}\}/i.test(v.body) ||
        /emails\/unsubscribe/i.test(v.body);
      if (!hasUnsubscribe) {
        errors.push(
          `Marketing template (${v.label}) must include {{unsubscribeUrl}} link.`
        );
      }
    }
  }

  if (input.declaredPlaceholders && input.declaredPlaceholders.length > 0) {
    const declaredSet = new Set(input.declaredPlaceholders);
    const unknown = Array.from(allPlaceholders).filter((p) => !declaredSet.has(p));
    if (unknown.length > 0) {
      errors.push(`Unknown placeholder(s): ${unknown.map((u) => `{{${u}}}`).join(", ")}.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    detectedPlaceholders: Array.from(allPlaceholders),
  };
}

export function renderEmailPreview(params: {
  subject: string;
  htmlBody: string;
  variables: Record<string, string>;
  dir?: "ltr" | "rtl";
  isTestBanner?: boolean;
}) {
  let renderedSubject = params.subject || "";
  let renderedHtml = params.htmlBody || "";

  for (const [key, val] of Object.entries(params.variables)) {
    const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, "g");
    renderedSubject = renderedSubject.replace(regex, val ?? "");
    renderedHtml = renderedHtml.replace(regex, val ?? "");
  }

  const unresolvedTokens = extractPlaceholderTokens(`${renderedSubject} ${renderedHtml}`);

  if (params.isTestBanner) {
    renderedSubject = `[TEST] ${renderedSubject}`;
    renderedHtml = `
      <div style="background:#FFEB3B;color:#111111;padding:10px 16px;font-family:Poppins,Arial,sans-serif;font-size:12px;font-weight:700;text-align:center;border-bottom:2px solid #ED1C24;">
        TEST EMAIL PREVIEW — Sent from Sufra Admin Portal
      </div>
      ${renderedHtml}
    `;
  }

  if (params.dir === "rtl" && !/dir=["']rtl["']/i.test(renderedHtml)) {
    renderedHtml = `<div dir="rtl" style="text-align:right;font-family:Almarai,Tahoma,Arial,sans-serif;">${renderedHtml}</div>`;
  }

  return {
    subject: renderedSubject,
    html: renderedHtml,
    unresolvedTokens,
  };
}

function getUnsubscribeSecret(): string {
  return process.env.JWT_SECRET || "sufra-jwt-secret-key-phase1-dev";
}

export function signUnsubscribeToken(email: string): string {
  return crypto
    .createHmac("sha256", getUnsubscribeSecret())
    .update(email.toLowerCase().trim())
    .digest("hex");
}

export function verifyUnsubscribeToken(email: string, signature: string): boolean {
  if (!email || !signature) return false;
  const expected = signUnsubscribeToken(email);
  if (expected.length !== signature.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(signature, "utf8"));
}

export function buildUnsubscribeUrl(email: string, baseUrl?: string): string {
  const host = baseUrl || process.env.NEXT_PUBLIC_APP_URL || "https://sufra.site";
  const cleanHost = host.replace(/\/+$/, "");
  const sig = signUnsubscribeToken(email);
  return `${cleanHost}/api/v1/emails/unsubscribe?email=${encodeURIComponent(
    email.toLowerCase().trim()
  )}&sig=${sig}`;
}

