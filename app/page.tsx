import { redirect } from "next/navigation";

/**
 * Root / redirects to /en (English default).
 * Arabic lives at /ar, /ar/menu, etc.
 * All existing QR-code URLs (/products/slug, /menu, etc.) are preserved
 * through rewrites in next.config.ts.
 */
export default function RootPage() {
  redirect("/en");
}
