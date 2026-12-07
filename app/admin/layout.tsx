import type { Metadata, Viewport } from "next";
import { Poppins, Almarai } from "next/font/google";
import "../globals.css";
import AdminShell from "./AdminShell";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-poppins",
  display: "swap",
});

const almarai = Almarai({
  subsets: ["arabic", "latin"],
  weight: ["400", "700", "800"],
  variable: "--font-almarai",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sufra Admin | Operations Portal",
  description: "Sufra operations, catalogue, pricing, orders, and communications portal.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFFFFF",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      dir="ltr"
      data-admin-root="true"
      className={`${poppins.variable} ${almarai.variable} h-full antialiased`}
    >
      <body className="min-h-dvh bg-[#FAFAFA] text-[#111111]">
        <AdminShell>{children}</AdminShell>
      </body>
    </html>
  );
}
