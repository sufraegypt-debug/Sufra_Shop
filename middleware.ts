import { NextResponse, NextRequest } from "next/server";

// Simple in-memory rate limiting map
// IP -> Array of timestamps (ms)
const rateLimitMap = new Map<string, number[]>();

const WINDOW_MS = 60 * 1000; // 1 minute window
const AUTH_LIMIT = 10;       // Max 10 attempts per minute for auth endpoints
const API_LIMIT = 100;       // Max 100 requests per minute for general API endpoints


export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const origin = req.headers.get("origin") || "";
  const allowedOrigins = ["https://sufra.site", "https://www.sufra.site", "http://localhost:3000"];
  const isAllowedOrigin = allowedOrigins.includes(origin);

  // Handle OPTIONS preflight requests
  if (req.method === "OPTIONS") {
    const response = new NextResponse(null, { status: 204 });
    if (isAllowedOrigin) {
      response.headers.set("Access-Control-Allow-Origin", origin);
      response.headers.set("Access-Control-Allow-Credentials", "true");
      response.headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
      response.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, x-admin-password, x-session-id");
    }
    return response;
  }

  // Only apply rate limiting to /api/v1/*
  if (!pathname.startsWith("/api/v1")) {
    const res = NextResponse.next();
    if (isAllowedOrigin) {
      res.headers.set("Access-Control-Allow-Origin", origin);
      res.headers.set("Access-Control-Allow-Credentials", "true");
    }
    return res;
  }

  // Get client IP address
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip") ||
    "127.0.0.1";

  const now = Date.now();
  const isAuthRoute = pathname.startsWith("/api/v1/auth");
  const limit = isAuthRoute ? AUTH_LIMIT : API_LIMIT;
  const key = `${isAuthRoute ? "auth:" : "api:"}${ip}`;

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
  const response = NextResponse.next();
  if (isAllowedOrigin) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Access-Control-Allow-Credentials", "true");
  }
  return response;
}

export const config = {
  matcher: ["/api/v1/:path*"],
};
