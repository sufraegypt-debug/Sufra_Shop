"use client";

import React, { useEffect } from "react";
import { captureException } from "@/lib/utils/errorHandler";

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    captureException(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60dvh] p-6 text-center">
      <h2 className="text-2xl font-extrabold text-[#EC1C24] mb-2">
        Something went wrong!
      </h2>
      <p className="text-sm text-gray-600 mb-6">
        {error?.message || "An unexpected error occurred."}
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="bg-[#EC1C24] text-white px-6 py-2.5 rounded-full font-bold hover:bg-[#d0161d] transition-all cursor-pointer"
      >
        Try again
      </button>
    </div>
  );
}
