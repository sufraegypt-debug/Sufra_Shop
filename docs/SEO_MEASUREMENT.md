# Sufra SEO & Search Performance Measurement Plan

## 1. Analytics Implementation (`lib/analytics/trackEvent.ts`)
Sufra uses a typed, zero-dependency event dispatcher (`trackEvent`) that pushes events into `window.dataLayer`, `window.gtag` (when loaded), and browser CustomEvents (`sufra:analytics`).

Tracked funnel & engagement events:
1. `menu_viewed` — fired once per `/[lang]/menu` load with active box count
2. `product_viewed` — fired once per `/[lang]/products/[slug]` load with slug and EGP price
3. `add_to_cart` — fired once when `/api/v1/cart/items` succeeds from Home, Menu, or Product Detail
4. `cart_viewed` — fired once after `/[lang]/cart` finishes loading cart items
5. `checkout_started` — fired once when user triggers checkout / Coming Soon from cart
6. `order_completed` — fired once upon confirmed order creation (COD, Sufra Wallet, E-Wallet proof)
7. `language_switched` — fired once on AR <-> EN toggle in Navbar
8. `contact_clicked` — fired on `mailto:` support / partnership email clicks
9. `partnership_submitted` — fired once when `/api/v1/partnership-requests` returns success

### Recommended Analytics Provider
No external analytics SDK is bundled yet in `package.json`. Recommended lightweight setup:
- **Google Analytics 4 + Google Tag Manager** (consumes `window.dataLayer` automatically with zero extra component rewrites), OR
- **Vercel Web Analytics + Speed Insights** (`@vercel/analytics` + `@vercel/speed-insights`) for privacy-friendly Core Web Vitals & conversion funnels on Vercel.

## 2. Weekly Google Search Console Checks
Run these 4 checks every week once `https://sufra.site` sitemap is submitted:
1. **Indexing -> Pages & Sitemaps**:
   - Verify all EN/AR sitemap URLs (`https://sufra.site/sitemap.xml`) are indexed without unexpected `Duplicate without user-selected canonical` or `Redirect error`.
   - Confirm `/cart`, `/login`, `/signup`, `/payment`, `/admin` remain unindexed.
2. **Performance -> Search Results**:
   - Segment queries by Country (`Egypt`), Page (`/en/` vs `/ar/`), and non-branded queries (`meal kits Egypt`, `بوكسات طبخ مصر`, `حواوشي`, `meal kit delivery Alexandria`).
   - Check average CTR per page against title/description clarity.
3. **Experience -> Core Web Vitals**:
   - Monitor mobile LCP (`<= 2.5s`), INP (`<= 200ms`), and CLS (`<= 0.1`) across `/[lang]/menu`, `/[lang]/products/[slug]`, and `/[lang]`.
4. **Enhancements -> Structured Data**:
   - Confirm valid `Product` / `Merchant listings`, `FAQPage`, `BreadcrumbList`, and `Recipe` (only on complete dishes) with zero missing required field errors.

## 3. Owner Pre-Publish Verification (`[TODO]` Items)
- Disable Cloudflare Managed `robots.txt` override (`Cloudflare Dashboard -> Security -> Bots`).
- Align `"starting at 125 EGP / 125 LE"` promotional copy vs live menu box prices (`e.g. Hawawshi 90 EGP`) and update verified per-person guide pricing in `app/[lang]/guides/ready-meals-vs-cooking/page.tsx`.
- Publish verified Alexandria district coverage, EGP delivery fee, cutoff window, legal NAP address/hours, and verified Egypt support phone/WhatsApp where marked `TODO`.
