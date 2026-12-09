export type SufraAnalyticsEvent =
  | { name: "menu_viewed"; params: { locale: string; count: number } }
  | { name: "product_viewed"; params: { locale: string; slug: string; price?: number } }
  | { name: "add_to_cart"; params: { locale: string; productId: string; productName?: string } }
  | { name: "cart_viewed"; params: { locale: string; itemCount: number; total?: number } }
  | { name: "checkout_started"; params: { locale: string; total?: number; enabled: boolean } }
  | {
      name: "order_completed";
      params: { orderNumber?: string; paymentMethod: "COD" | "CARD" | "E_WALLET" | "WALLET" };
    }
  | { name: "language_switched"; params: { from: string; to: string; path: string } }
  | { name: "contact_clicked"; params: { channel: "email"; destination: string } }
  | { name: "partnership_submitted"; params: { partnershipTypeKey: string } };

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (command: string, eventName: string, params?: Record<string, unknown>) => void;
  }
}

export function trackEvent(event: SufraAnalyticsEvent): void {
  if (typeof window === "undefined") return;

  try {
    const payload = { event: event.name, ...event.params };
    if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push(payload);
    }
    if (typeof window.gtag === "function") {
      window.gtag("event", event.name, event.params as Record<string, unknown>);
    }
    window.dispatchEvent(new CustomEvent("sufra:analytics", { detail: payload }));
  } catch {
    // Non-blocking telemetry
  }
}
