import Link from "next/link";

export const dynamic = "force-dynamic";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
      <h2 className="text-3xl font-extrabold text-[#ED1C24] mb-2">404 - Page Not Found</h2>
      <p className="text-sm text-gray-600 mb-6">The page you are looking for does not exist.</p>
      <Link
        href="/"
        className="bg-[#ED1C24] text-white px-6 py-2.5 rounded-full font-bold hover:bg-[#d0161d] transition-all cursor-pointer"
      >
        Return Home
      </Link>
    </div>
  );
}
