import Link from "next/link";

export default function LocaleNotFound() {
  return (
    <main className="flex flex-col items-center justify-center min-h-[60dvh] p-6 text-center">
      <h1 className="text-3xl font-extrabold text-[#EC1C24] mb-2">
        404 - Page Not Found
      </h1>
      <p className="text-sm text-gray-600 mb-6">
        The page you are looking for does not exist.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/ar/menu"
          className="bg-[#EC1C24] text-white px-6 py-2.5 rounded-full font-bold hover:bg-[#d0161d] transition-all"
        >
          تصفح المنيو (عربي)
        </Link>
        <Link
          href="/en/menu"
          className="bg-white border border-[#EC1C24] text-[#EC1C24] px-6 py-2.5 rounded-full font-bold hover:bg-red-50 transition-all"
        >
          Browse Menu (EN)
        </Link>
      </div>
    </main>
  );
}
