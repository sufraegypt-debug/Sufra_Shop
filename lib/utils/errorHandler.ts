import * as Sentry from "@sentry/nextjs";

/**
 * Captures server-side or client-side exceptions and forwards them to Sentry tracking.
 */
export function captureException(error: unknown, extraContext?: Record<string, any>) {
  console.error("[Sufra Exception]:", error, extraContext || "");

  if (process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN) {
    Sentry.captureException(error, {
      extra: extraContext,
    });
  }
}
