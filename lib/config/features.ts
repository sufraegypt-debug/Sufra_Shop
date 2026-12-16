/**
 * Central feature flags for Sufra.
 * Flip NEXT_PUBLIC_ORDERS_ENABLED="true" in environment variables on launch day
 * to enable ordering and checkout end-to-end.
 */
export const ORDERS_ENABLED = process.env.NEXT_PUBLIC_ORDERS_ENABLED === "true";

/**
 * Controls whether submitted Sufra Wallet KYC applications are approved automatically.
 * Set WALLET_AUTO_APPROVE="false" to keep new applications in PENDING for manual review.
 */
export const WALLET_AUTO_APPROVE = process.env.WALLET_AUTO_APPROVE !== "false";
