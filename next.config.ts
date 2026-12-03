import type { NextConfig } from "next";

/**
 * Paths that are served at the root WITHOUT a locale prefix.
 * These are rewritten internally (beforeFiles) to /en/... so the [lang] layout handles them,
 * while the browser URL stays unchanged — preserving QR codes, bookmarks, and indexed URLs.
 */
const EN_PATHS_WITHOUT_PREFIX = [
  "/menu",
  "/cart",
  "/payment",
  "/login",
  "/signup",
  "/how-it-works",
  "/sustainability",
  "/partnerships",
  "/founders",
  "/terms",
  "/plans",
];

const nextConfig: NextConfig = {
  experimental: {
    globalNotFound: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
    ],
  },
  async redirects() {
    return [
      {
        source: "/admin/login",
        destination: "/en/login?next=/admin",
        permanent: false,
      },
      {
        source: "/subscription",
        destination: "/plans",
        permanent: false,
      },
    ];
  },
  async rewrites() {
    const rules: { source: string; destination: string }[] = [];

    // Top-level static paths -> /en equivalent
    for (const path of EN_PATHS_WITHOUT_PREFIX) {
      rules.push({ source: path, destination: `/en${path}` });
      // Also handle sub-paths (e.g. /partnerships/apply)
      rules.push({ source: `${path}/:path*`, destination: `/en${path}/:path*` });
    }

    // Dynamic product slug: /products/[slug] -> /en/products/[slug]
    rules.push({ source: "/products/:slug", destination: "/en/products/:slug" });

    // Founders detail: /founders/[id] -> /en/founders/[id]
    rules.push({ source: "/founders/:id", destination: "/en/founders/:id" });

    return {
      beforeFiles: rules,
    };
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
