import { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/metadata";

/**
 * Robots rules for Sufra (https://sufra.site).
 *
 * Policy choice: AI answer-engine and search bots (GPTBot, OAI-SearchBot, ChatGPT-User,
 * PerplexityBot, Perplexity-User, ClaudeBot, Claude-User, Google-Extended) are explicitly
 * allowed so Sufra's menu, prices, and FAQ can appear in AI citations.
 *
 * IMPORTANT (Cloudflare): Disable Cloudflare's automatic "AI Crawl Control / Managed robots.txt"
 * override in Cloudflare Dashboard -> Security -> Bots so this file reaches crawlers unmodified.
 */
const PRIVATE_DISALLOW = [
  "/admin",
  "/admin/",
  "/api",
  "/api/",
  "/cart",
  "/en/cart",
  "/ar/cart",
  "/login",
  "/en/login",
  "/ar/login",
  "/signup",
  "/en/signup",
  "/ar/signup",
  "/payment",
  "/en/payment",
  "/ar/payment",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: PRIVATE_DISALLOW,
      },
      {
        userAgent: [
          "Googlebot",
          "Bingbot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "GPTBot",
          "PerplexityBot",
          "Perplexity-User",
          "ClaudeBot",
          "Claude-User",
          "Google-Extended",
        ],
        allow: "/",
        disallow: PRIVATE_DISALLOW,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
