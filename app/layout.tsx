/**
 * Root layout — minimal shell.
 * All customer-facing pages are rendered by app/[lang]/layout.tsx,
 * which sets html lang, dir, fonts, Navbar, and Footer.
 * This file only needs to satisfy Next.js's requirement for a root layout.
 * The root page.tsx immediately redirects to /en (English default).
 */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning: The [lang] child layout overrides lang/dir/className
    // on html and body. The attribute mismatch is intentional and harmless.
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}