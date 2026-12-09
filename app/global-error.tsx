"use client";

import React from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-gray-50 p-6 text-center font-sans">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-lg border border-gray-100">
          <h2 className="text-2xl font-extrabold text-[#ED1C24] mb-2">Something went wrong!</h2>
          <p className="text-sm text-gray-600 mb-6">{error?.message || "An unexpected error occurred."}</p>
          <button
            onClick={() => reset()}
            className="bg-[#ED1C24] text-white px-6 py-2.5 rounded-full font-bold hover:bg-[#d0161d] transition-all cursor-pointer"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
