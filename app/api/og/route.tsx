import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const runtime = "nodejs";

let poppinsFontPromise: Promise<Buffer> | null = null;
let arabicFontPromise: Promise<Buffer> | null = null;
let logoDataUrlPromise: Promise<string> | null = null;

function getPoppinsFont() {
  if (!poppinsFontPromise) {
    poppinsFontPromise = readFile(join(process.cwd(), "lib/seo/fonts/Poppins-Bold.ttf"));
  }
  return poppinsFontPromise;
}

function getArabicFont() {
  if (!arabicFontPromise) {
    arabicFontPromise = readFile(join(process.cwd(), "lib/seo/fonts/Almarai-Bold.ttf"));
  }
  return arabicFontPromise;
}

function getLogoDataUrl() {
  if (!logoDataUrlPromise) {
    logoDataUrlPromise = readFile(join(process.cwd(), "public/icon-512.png")).then(
      (buf) => `data:image/png;base64,${buf.toString("base64")}`
    );
  }
  return logoDataUrlPromise;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const lang = searchParams.get("lang") === "ar" ? "ar" : "en";
    const isAr = lang === "ar";

    const rawTitle = (searchParams.get("title") || "").trim();
    const title =
      rawTitle.slice(0, 90) ||
      (isAr
        ? "سفرة | بوكسات وجبات جاهزة للطبخ في مصر"
        : "Sufra | Ready-to-Cook Meal Kits in Egypt");

    const subtitle =
      (searchParams.get("subtitle") || "").trim().slice(0, 120) ||
      (isAr
        ? "مكونات طازجة مقاسة بالجرام ووصفات مصرية أصيلة توصل لباب بيتك"
        : "Fresh pre-measured ingredients and authentic Egyptian recipes delivered to your door.");

    const [poppinsFont, arabicFont, logoDataUrl] = await Promise.all([
      getPoppinsFont(),
      getArabicFont(),
      getLogoDataUrl(),
    ]);

    return new ImageResponse(
      (
        <div
          style={{
            width: "1200px",
            height: "630px",
            backgroundColor: "#ED1C24",
            display: "flex",
            padding: "44px",
            fontFamily: isAr ? "Almarai, Poppins" : "Poppins, Almarai",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "100%",
              backgroundColor: "#FFFFFF",
              borderRadius: "32px",
              padding: "48px 56px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            {/* Header row: raster PNG logo + badge */}
            <div
              style={{
                display: "flex",
                flexDirection: isAr ? "row-reverse" : "row",
                alignItems: "center",
                justifyContent: "space-between",
                width: "100%",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: isAr ? "row-reverse" : "row",
                  alignItems: "center",
                  gap: "16px",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logoDataUrl}
                  alt="Sufra"
                  width={68}
                  height={68}
                  style={{ borderRadius: "16px" }}
                />
                <div
                  style={{
                    fontSize: "34px",
                    fontWeight: 700,
                    color: "#ED1C24",
                  }}
                >
                  {isAr ? "سفرة · Sufra" : "Sufra"}
                </div>
              </div>

              <div
                style={{
                  backgroundColor: "#FFEB3B",
                  color: "#111111",
                  fontSize: "20px",
                  fontWeight: 700,
                  padding: "10px 24px",
                  borderRadius: "999px",
                }}
              >
                {isAr ? "بوكسات طبخ مصرية" : "Egyptian Meal Kits"}
              </div>
            </div>

            {/* Center copy */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: isAr ? "flex-end" : "flex-start",
                textAlign: isAr ? "right" : "left",
                gap: "18px",
              }}
            >
              <div
                style={{
                  fontSize: title.length > 48 ? "44px" : "54px",
                  fontWeight: 700,
                  color: "#111111",
                  lineHeight: 1.2,
                  maxWidth: "980px",
                }}
              >
                {title}
              </div>
              {isAr ? (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "row-reverse",
                    flexWrap: "wrap",
                    justifyContent: "flex-start",
                    fontSize: "24px",
                    color: "#4B5563",
                    lineHeight: 1.45,
                    maxWidth: "920px",
                    columnGap: "7px",
                    rowGap: "4px",
                  }}
                >
                  {subtitle
                    .split(/\s+/)
                    .filter(Boolean)
                    .map((word, idx) => (
                      <span key={idx}>{word}</span>
                    ))}
                </div>
              ) : (
                <div
                  style={{
                    fontSize: "24px",
                    color: "#4B5563",
                    lineHeight: 1.45,
                    maxWidth: "920px",
                  }}
                >
                  {subtitle}
                </div>
              )}
            </div>

            {/* Footer bar */}
            <div
              style={{
                display: "flex",
                flexDirection: isAr ? "row-reverse" : "row",
                alignItems: "center",
                justifyContent: "space-between",
                borderTop: "2px solid #F3F4F6",
                paddingTop: "20px",
                width: "100%",
              }}
            >
              <div style={{ fontSize: "22px", fontWeight: 700, color: "#ED1C24" }}>
                sufra.site
              </div>
              <div style={{ fontSize: "20px", color: "#6B7280" }}>
                {isAr ? "الإسكندرية · مصر" : "Alexandria, Egypt"}
              </div>
            </div>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        fonts: [
          {
            name: "Poppins",
            data: poppinsFont,
            style: "normal",
            weight: 700,
          },
          {
            name: "Almarai",
            data: arabicFont,
            style: "normal",
            weight: 700,
          },
        ],
        headers: {
          "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
        },
      }
    );
  } catch (err) {
    console.error("Failed to generate OG image:", err);
    return new Response("Failed to generate image", { status: 500 });
  }
}
