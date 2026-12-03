/**
 * Central feature flags for Sufra.
 * Flip NEXT_PUBLIC_ORDERS_ENABLED="true" in environment variables on launch day
 * to enable ordering and checkout end-to-end.
 */
export const ORDERS_ENABLED = process.env.NEXT_PUBLIC_ORDERS_ENABLED === "true";
