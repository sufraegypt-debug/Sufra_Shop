import Link from "next/link";

export const dynamic = "force-dynamic";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
      <h1 className="text-4xl font-extrabold text-[#ED1C24] mb-2">404 - Page Not Found</h1>
      <p className="text-gray-600 mb-6">The page you are looking for does not exist or has been moved.</p>
      <Link
        href="/"
        className="bg-[#ED1C24] text-[#ffffff] px-6 py-2.5 rounded-full font-bold hover:bg-[#d0161d] transition-all"
      >
        Return Home
      </Link>
    </div>
  );
}
