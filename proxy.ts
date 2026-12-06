import { NextResponse, NextRequest } from "next/server";

// Simple in-memory rate limiting map (IP -> timestamps in ms)
const rateLimitMap = new Map<string, number[]>();

const WINDOW_MS = 60 * 1000; // 1 minute window
const AUTH_LIMIT = 10;       // Max 10 attempts per minute for auth endpoints
const API_LIMIT = 100;       // Max 100 requests per minute for general API endpoints

const ALLOWED_ORIGINS = [
  "https://sufra.site",
  "https://www.sufra.site",
  "http://localhost:3000",
];

function getPreferredLocale(req: NextRequest): "en" | "ar" {
  const cookieLocale = req.cookies.get("NEXT_LOCALE")?.value;
  if (cookieLocale === "ar" || cookieLocale === "en") {
    return cookieLocale;
  }

  const acceptLanguage = req.headers.get("accept-language") || "";
  const primary = acceptLanguage.split(",")[0]?.trim().toLowerCase() || "";
  if (primary.startsWith("ar")) {
    return "ar";
  }
  return "en";
}

function handleApiRequest(req: NextRequest, pathname: string): NextResponse {
  const origin = req.headers.get("origin") || "";
  const isAllowedOrigin = ALLOWED_ORIGINS.includes(origin);

  // Handle OPTIONS preflight requests
  if (req.method === "OPTIONS") {
    const response = new NextResponse(null, { status: 204 });
    if (isAllowedOrigin) {
      response.headers.set("Access-Control-Allow-Origin", origin);
      response.headers.set("Access-Control-Allow-Credentials", "true");
      response.headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
      response.headers.set(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization, X-Requested-With, x-admin-password, x-session-id"
      );
    }
    return response;
  }

  if (!pathname.startsWith("/api/v1")) {
    const res = NextResponse.next();
    if (isAllowedOrigin) {
      res.headers.set("Access-Control-Allow-Origin", origin);
      res.headers.set("Access-Control-Allow-Credentials", "true");
    }
    return res;
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip") ||
    "127.0.0.1";

  const now = Date.now();
  const isAuthRoute = pathname.startsWith("/api/v1/auth");
  const isEmailSendRoute =
    pathname.startsWith("/api/v1/admin/emails/send") ||
    pathname.startsWith("/api/v1/admin/emails/test");
  const isPricingRoute = pathname.startsWith("/api/v1/pricing");

  let bucket = "api";
  let limit = API_LIMIT;
  if (isAuthRoute) {
    bucket = "auth";
    limit = AUTH_LIMIT;
  } else if (isEmailSendRoute) {
    bucket = "email";
    limit = 10;
  } else if (isPricingRoute) {
    bucket = "pricing";
    limit = 60;
  }

  const key = `${bucket}:${ip}`;

  const timestamps = rateLimitMap.get(key) || [];
  const validTimestamps = timestamps.filter((ts) => now - ts < WINDOW_MS);

  if (validTimestamps.length >= limit) {
    return NextResponse.json(
      {
        success: false,
        error: "RATE_LIMIT_EXCEEDED",
        message: isAuthRoute
          ? "Too many authentication attempts. Please wait 1 minute before trying again."
          : "Too many requests. Please slow down and try again.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": "60",
          "Content-Type": "application/json",
        },
      }
    );
  }

  validTimestamps.push(now);
  rateLimitMap.set(key, validTimestamps);

  const response = NextResponse.next();
  if (isAllowedOrigin) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Access-Control-Allow-Credentials", "true");
  }
  return response;
}

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hostHeader = req.headers.get("host")?.toLowerCase() || "";

  // Canonicalize www.sufra.site -> sufra.site so cookies and Google OAuth stay on one host
  if (hostHeader === "www.sufra.site") {
    return NextResponse.redirect(new URL(`https://sufra.site${pathname}${search}`), 308);
  }

  // API CORS & rate limiting
  if (pathname.startsWith("/api")) {
    return handleApiRequest(req, pathname);
  }

  // Legacy /admin/login -> unified normal login
  if (pathname === "/admin/login") {
    const preferred = getPreferredLocale(req);
    const reason = req.nextUrl.searchParams.get("reason");
    const target = new URL(`/${preferred}/login`, req.url);
    target.searchParams.set("next", "/admin");
    if (reason) target.searchParams.set("reason", reason);
    return NextResponse.redirect(target);
  }

  // Admin portal stays outside [lang]
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return NextResponse.next();
  }

  // Root / -> preferred locale (/en or /ar)
  if (pathname === "/") {
    const preferred = getPreferredLocale(req);
    return NextResponse.redirect(new URL(`/${preferred}${search}`, req.url));
  }

  // Normalize case-insensitive, region-tagged, or unsupported locale first segments
  const segments = pathname.split("/");
  const firstSegment = segments[1] || "";

  if (firstSegment !== "en" && firstSegment !== "ar") {
    const restPath = segments.length > 2 ? `/${segments.slice(2).join("/")}` : "";

    if (/^en(-[a-z0-9]+)?$/i.test(firstSegment)) {
      return NextResponse.redirect(new URL(`/en${restPath}${search}`, req.url));
    }

    if (/^ar(-[a-z0-9]+)?$/i.test(firstSegment)) {
      return NextResponse.redirect(new URL(`/ar${restPath}${search}`, req.url));
    }

    if (
      /^[a-z]{2}-[a-z]{2,4}$/i.test(firstSegment) ||
      /^(fr|de|es|it|pt|ru|tr|zh|ja|ko)$/i.test(firstSegment)
    ) {
      return NextResponse.redirect(new URL(`/en${restPath}${search}`, req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|sw.js|manifest.json|.*\\..*).*)",
  ],
};
