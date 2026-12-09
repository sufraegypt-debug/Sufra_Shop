# Sufra iOS Safari & Hydration Audit

**Date:** December 3, 2026  
**Branch:** `feat/v4-sufra-upgrade` (off `Develop`)  
**Testing Scope:** Static & runtime Next.js build verification in local environment. Physical iPhone (iOS Safari / Chrome on iOS) testing is **pending owner device verification** (no physical iOS device available in this build environment).

---

## 1. Confirmed Root Causes & Fixes

### 1.1 Google Sign-In One Tap suppressed on iOS Safari
- **Files:** `app/login/LoginClient.tsx`, `app/signup/SignUpClient.tsx`
- **Before:** Both components rendered the Google Identity Services button inside a hidden `div` (`className="hidden"`), attempted a programmatic `.click()`, and fell back to `google.accounts.id.prompt()` (One Tap). iOS Safari suppresses One Tap and blocks programmatic clicks on third-party credential iframes, preventing Google login on iPhone.
- **After:** Replaced the hidden button + `prompt()` fallback with a visible official Google Identity Services button rendered directly into the form card via `google.accounts.id.renderButton(...)`. Tapping it directly triggers Google's OAuth popup/flow on iOS Safari.

### 1.2 Web Push permission auto-requested on load & unguarded `Notification` global
- **Files:** `app/_Components/WebPushManager.tsx`, `public/sw.js`
- **Before:** `WebPushManager` called `Notification.requestPermission()` automatically inside `useEffect` on page load and referenced `Notification.permission` directly in JSX. In Safari on iOS, `Notification` does not exist in normal browser tabs (only in installed Home Screen PWAs), and Safari ignores/blocks permission prompts not triggered by a user gesture. Additionally, `/sw.js` was registered automatically on load.
- **After:**
  - Guarded all `Notification` accesses with `typeof Notification !== "undefined"`.
  - Removed automatic `Notification.requestPermission()` on page load.
  - Service worker `/sw.js` is now registered only after an explicit user tap on the "Enable notifications" button (or when permission is already `"granted"`).
  - Hid the notification opt-in button on iOS Safari tabs (`isIOS && !isStandalone`).
  - Documented `public/sw.js` as push-only with zero `fetch` interception or page caching so Safari never serves cached 404s or stale HTML.

### 1.3 React Hydration Error #418 & Nested `<html>` Tags
- **Files:** `app/layout.tsx` (removed), `app/[lang]/layout.tsx`, `app/admin/layout.tsx`, `app/admin/AdminShell.tsx`, `app/global-not-found.tsx`
- **Before:** Both `app/layout.tsx` and `app/[lang]/layout.tsx` rendered `<html>` and `<body>` tags (with `suppressHydrationWarning` masking the mismatch in `app/layout.tsx`), causing React hydration error #418 on customer pages. In addition, `app/admin/*` relied on `app/layout.tsx` which did not import `globals.css` or `Poppins`.
- **After:**
  - Removed `app/layout.tsx` so `app/[lang]/layout.tsx` is the sole root layout for all customer routes (`/en/*`, `/ar/*`, and rewritten bare paths via `next.config.ts` `beforeFiles` rewrites).
  - Extracted `app/admin/AdminShell.tsx` and made `app/admin/layout.tsx` an independent root layout importing `globals.css` and `Poppins`.
  - Added `app/global-not-found.tsx` (with `experimental.globalNotFound: true`) and `app/[lang]/not-found.tsx` / `app/[lang]/error.tsx`.
  - Removed unneeded `export const dynamic = "force-dynamic"` from `app/[lang]/layout.tsx` and static pages.

### 1.4 iPhone Notch / Safe-Area Insets & Viewport Overflow
- **Files:** `app/[lang]/layout.tsx`, `app/admin/layout.tsx`, `app/_Components/Navbar.tsx`, `app/_Components/Footer.tsx`, `app/globals.css`
- **Before:** No `viewportFit: "cover"` export and no `env(safe-area-inset-*)` padding on fixed header (`h-20`), body (`pt-20`), or footer. `globals.css` set `overflow-x: hidden` on both `html` and `body`, which can interfere with `position: sticky` and Safari scrolling.
- **After:**
  - Exported `viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffffff" }` in root layouts.
  - Added `pt-[env(safe-area-inset-top)]` and horizontal safe-area padding on `Navbar` header, `pt-[calc(5rem+env(safe-area-inset-top))]` on `body`, and `pb-[calc(2rem+env(safe-area-inset-bottom))]` on `Footer`.
  - Changed `body` overflow to `overflow-x: clip` and used `min-h-dvh` to avoid clipping under the dynamic iOS Safari toolbar.

### 1.5 Permissions-Policy & Cookie Host Split (`www` vs apex)
- **Files:** `next.config.ts`, `proxy.ts`
- **Before:** `Permissions-Policy: camera=(), microphone=(), geolocation=()` blocked browser geolocation; `www.sufra.site` and `sufra.site` could split `sufra_token` cookies and Google OAuth origins.
- **After:**
  - Dropped `geolocation=()` from `Permissions-Policy`.
  - Added canonical 308 redirect in `proxy.ts` from `www.sufra.site` to `https://sufra.site` so auth cookies (`sufra_token`), guest cart cookies (`sufra_cart_session`), and Google OAuth stay on one host.

### 1.6 Confirmed 404 Routes & Locale Handling
- **Files:** `proxy.ts`, `next.config.ts`, `app/favicon.ico`, `public/apple-touch-icon.png`, `app/[lang]/plans/page.tsx`, `app/[lang]/subscription/page.tsx`, `app/_Components/Footer.tsx`
- **Before:** `/en/plans`, `/ar/plans`, `/subscription`, `/en/careers`, `/favicon.ico`, `/apple-touch-icon.png`, and case/region locale variants (`/EN`, `/AR`, `/en-US`, `/ar-EG`, `/fr`) returned 404.
- **After:**
  - Migrated `middleware.ts` to Next.js 16 `proxy.ts` handling `/` (`NEXT_LOCALE` cookie -> `Accept-Language` `ar*` -> `/en` fallback), `/admin/login` -> normal login, and case-insensitive / region-suffixed / unsupported locale redirects.
  - Added `app/favicon.ico` and `public/apple-touch-icon.png`.
  - Built `/[lang]/plans` (and `/plans` rewrite), redirected `/subscription` and `/[lang]/subscription` to `/plans`, and removed the broken `/careers` footer link.

---

## 2. Real iPhone Verification Checklist (Required from Owner)
Because a physical iPhone was not available in this build environment, please verify on a real iPhone (iOS Safari + Chrome on iOS) on the Vercel preview deployment:
1. Record device model, iOS version, and exact failing URL/screenshot if any 404 persists (check whether any 404 is Sufra's red 404 page or a grey Safari/Cloudflare page, on both Wi-Fi and cellular, and in Private Browsing).
2. Clear Safari Website Data (`Settings -> Safari -> Advanced -> Website Data`) and test hard refresh on: `/`, `/en`, `/ar`, `/en/menu`, `/ar/menu`, `/en/login`, `/ar/login`, `/en/cart`, `/en/plans`, `/ar/plans`, `/en/products/hawawshi`.
3. Test "Continue with Google" button tap on `/en/login` and `/ar/login` in iOS Safari.
4. Test 390x844 viewport for horizontal overflow, fixed header under keyboard focus on login/search inputs, and safe-area spacing under the notch and home indicator.
