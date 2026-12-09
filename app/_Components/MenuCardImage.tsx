"use client";

import React from "react";

interface MenuCardImageProps {
  imageUrl?: string | null;
  altText: string;
  placeholderName: string;
  bgVariant: "yellow" | "red";
  badgeText?: string;
  badgeVariant?: "yellow" | "red";
  priority?: boolean;
  sizes?: string;
}

function cloudinaryTransformed(url: string, format: "avif" | "webp" | "auto", width: number): string {
  if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) {
    return url;
  }
  const cleanUrl = url.replace(/\/upload\/f_auto,q_auto(?:,w_\d+)?\//, "/upload/");
  return cleanUrl.replace(
    "/upload/",
    `/upload/f_${format},q_auto,c_fill,g_auto,w_${width}/`
  );
}

export default function MenuCardImage({
  imageUrl,
  altText,
  placeholderName,
  bgVariant,
  badgeText,
  badgeVariant = "red",
  priority = false,
  sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw",
}: MenuCardImageProps) {
  const hasRealImage = Boolean(imageUrl && imageUrl.trim().length > 0);
  const isCloudinary = Boolean(hasRealImage && imageUrl!.includes("res.cloudinary.com"));

  return (
    <div
      className={`relative w-full aspect-[4/3] min-h-[180px] md:min-h-[220px] rounded-[12px] overflow-hidden mb-3.5 ${
        bgVariant === "yellow" ? "bg-[#FFEB3B] text-[#111111]" : "bg-[#ED1C24] text-white"
      }`}
    >
      {badgeText && (
        <div
          className={`absolute top-3 start-3 px-2.5 py-1 rounded-full text-[11px] font-bold z-10 ${
            badgeVariant === "yellow"
              ? "bg-[#FFEB3B] text-[#111111]"
              : "bg-[#ED1C24] text-white"
          }`}
        >
          {badgeText}
        </div>
      )}

      {hasRealImage ? (
        isCloudinary ? (
          <picture className="block w-full h-full">
            <source
              type="image/avif"
              srcSet={[400, 800, 1200]
                .map((w) => `${cloudinaryTransformed(imageUrl!, "avif", w)} ${w}w`)
                .join(", ")}
              sizes={sizes}
            />
            <source
              type="image/webp"
              srcSet={[400, 800, 1200]
                .map((w) => `${cloudinaryTransformed(imageUrl!, "webp", w)} ${w}w`)
                .join(", ")}
              sizes={sizes}
            />
            {/* Native img inside <picture> required for Cloudinary AVIF/WebP srcset switching */}
            <img
              src={cloudinaryTransformed(imageUrl!, "auto", 800)}
              alt={altText}
              width={800}
              height={600}
              loading={priority ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : "auto"}
              decoding="async"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </picture>
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={imageUrl!}
            alt={altText}
            width={800}
            height={600}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        )
      ) : (
        <div className="w-full h-full flex items-center justify-center p-5 text-center">
          <span className="text-xl sm:text-2xl font-extrabold leading-snug tracking-tight">
            {placeholderName}
          </span>
        </div>
      )}
    </div>
  );
}
