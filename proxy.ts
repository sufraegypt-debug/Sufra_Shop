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

const KNOWN_BARE_ROUTES = new Set([
  "menu",
  "cart",
  "payment",
  "login",
  "signup",
  "how-it-works",
  "sustainability",
  "partnerships",
  "founders",
  "terms",
  "plans",
  "products",
  "faq",
  "contact",
  "category",
  "delivery",
  "guides",
  "subscription",
  "about",
]);

// Product slugs that changed after launch -> current slug, so old links keep resolving
const LEGACY_PRODUCT_SLUGS: Record<string, string> = {
  bechamel: "bachamel-ready-to-cook",
};

function getPreferredLocale(req: NextRequest): "en" | "ar" {
  const cookieLocale = req.cookies.get("NEXT_LOCALE")?.value;
  if (cookieLocale === "ar" || cookieLocale === "en") {
    return cookieLocale;
  }

  const acceptLanguage = req.headers.get("accept-language") || "";
  const primary = acceptLanguage.split(",")[0]?.trim().toLowerCase() || "";
  if (primary.startsWith("en")) {
    return "en";
  }
  return "ar";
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
  const isWww = hostHeader === "www.sufra.site";

  const redirect308 = (targetPath: string) => {
    const dest = isWww
      ? new URL(`https://sufra.site${targetPath}${search}`)
      : new URL(`${targetPath}${search}`, req.url);
    return NextResponse.redirect(dest, 308);
  };

  // API CORS & rate limiting (preserve exact path case on API routes)
  if (pathname.startsWith("/api")) {
    if (isWww) {
      return redirect308(pathname);
    }
    return handleApiRequest(req, pathname);
  }

  // Strip trailing slashes & normalize uppercase path segments in a single pass
  const noTrailing = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
  const lower = noTrailing.toLowerCase();

  // Legacy /admin/login -> unified localized login
  if (lower === "/admin/login") {
    const preferred = getPreferredLocale(req);
    const reason = req.nextUrl.searchParams.get("reason");
    const target = isWww
      ? new URL(`https://sufra.site/${preferred}/login`)
      : new URL(`/${preferred}/login`, req.url);
    target.searchParams.set("next", "/admin");
    if (reason) target.searchParams.set("reason", reason);
    return NextResponse.redirect(target, 307);
  }

  // Admin portal stays outside [lang]
  if (lower === "/admin" || lower.startsWith("/admin/")) {
    if (isWww || pathname !== lower) {
      return redirect308(lower);
    }
    return NextResponse.next();
  }

  // Bare root "/" -> permanent 308 to default locale /ar (matches x-default)
  if (lower === "/") {
    return redirect308("/ar");
  }

  const segments = lower.split("/");
  const firstSegment = segments[1] || "";
  const restLower = segments.length > 2 ? `/${segments.slice(2).join("/")}` : "";

  // Legacy /subscription -> /ar/plans in one hop
  if (firstSegment === "subscription") {
    return redirect308("/ar/plans");
  }

  // Legacy product slugs -> current slug, keeping the requested locale in one 308 hop
  const localePrefix = firstSegment === "en" || firstSegment === "ar" ? firstSegment : "";
  const productPath = localePrefix ? segments.slice(2) : segments.slice(1);
  if (productPath[0] === "products" && productPath.length === 2) {
    const canonicalSlug = LEGACY_PRODUCT_SLUGS[productPath[1]];
    if (canonicalSlug) {
      return redirect308(`/${localePrefix || "ar"}/products/${canonicalSlug}`);
    }
  }

  // Known bare root routes without locale prefix -> /ar/... with 308
  if (KNOWN_BARE_ROUTES.has(firstSegment)) {
    return redirect308(`/ar${lower}`);
  }

  // Normalize region-tagged or foreign locale segments -> canonical /en or /ar
  if (firstSegment !== "en" && firstSegment !== "ar") {
    if (/^en(-[a-z0-9]+)?$/i.test(firstSegment)) {
      return redirect308(`/en${restLower}`);
    }

    if (/^ar(-[a-z0-9]+)?$/i.test(firstSegment)) {
      return redirect308(`/ar${restLower}`);
    }

    if (
      /^[a-z]{2}-[a-z]{2,4}$/i.test(firstSegment) ||
      /^(fr|de|es|it|pt|ru|tr|zh|ja|ko)$/i.test(firstSegment)
    ) {
      return redirect308(`/en${restLower}`);
    }
  } else if (pathname !== lower || isWww) {
    // Strip trailing slash and lowercase any /EN, /en/Menu, /en/menu/ variants in one 308 hop
    return redirect308(lower);
  }

  if (isWww) {
    return redirect308(pathname);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|llms.txt|sw.js|manifest.json|.*\\..*).*)",
  ],
};
