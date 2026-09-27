import { NextResponse, NextRequest } from "next/server";

// Simple in-memory rate limiting map
// IP -> Array of timestamps (ms)
const rateLimitMap = new Map<string, number[]>();

const WINDOW_MS = 60 * 1000; // 1 minute window
const AUTH_LIMIT = 10;       // Max 10 attempts per minute for auth endpoints
const API_LIMIT = 100;       // Max 100 requests per minute for general API endpoints

// Clean up stale entries every 5 minutes to prevent memory leak
setInterval(() => {
  const now = Date.now();
  for (const [ip, timestamps] of rateLimitMap.entries()) {
    const validTimestamps = timestamps.filter((ts) => now - ts < WINDOW_MS);
    if (validTimestamps.length === 0) {
      rateLimitMap.delete(ip);
    } else {
      rateLimitMap.set(ip, validTimestamps);
    }
  }
}, 5 * 60 * 1000);

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Only apply rate limiting to /api/v1/*
  if (!pathname.startsWith("/api/v1")) {
    return NextResponse.next();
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
  rateLimitMap.set(key, validTimestamps);

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/v1/:path*"],
};
