import type { Metadata } from "next";
import Link from "next/link";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata: Metadata = {
  title: "404 - Page Not Found | Sufra",
  description: "The page you are looking for does not exist.",
};

export default function GlobalNotFound() {
  return (
    <html lang="en" dir="ltr" className={`${poppins.variable} h-full antialiased`}>
      <body className="min-h-dvh flex flex-col items-center justify-center bg-white p-6 text-center font-poppins">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#EC1C24] mb-3">
          404 - Page Not Found
        </h1>
        <p className="text-sm text-gray-600 mb-6 max-w-md">
          The page you are looking for does not exist.
        </p>
        <Link
          href="/en"
          className="bg-[#EC1C24] text-white px-7 py-3 rounded-full font-bold hover:bg-[#d0161d] transition-all"
        >
          Return Home
        </Link>
      </body>
    </html>
  );
}
