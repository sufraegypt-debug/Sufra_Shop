export const ADMIN_TOKENS = {
  colors: {
    brandRed: "#ED1C24",
    brandRedHover: "#D3161D",
    brandRedTint: "rgba(237, 28, 36, 0.08)",
    brandRedBorder: "rgba(237, 28, 36, 0.25)",
    brandYellow: "#FFEB3B", // Copied directly from storefront CSS/CTAs — single yellow across the product
    brandYellowTint: "rgba(255, 235, 59, 0.32)",
    surface: "#FFFFFF",
    pageBg: "#FAFAFA",
    textPrimary: "#111111",
    textSecondary: "#6B6B6B",
    border: "#E8E8E8",
    trackMuted: "#EEEEEE",
    neutralTint: "#F4F4F4",
  },
  typography: {
    latinFont: "var(--font-poppins), 'Poppins', sans-serif",
    arabicFont: "var(--font-almarai), 'Almarai', sans-serif",
  },
  radii: {
    card: "14px",
    button: "10px",
    chip: "9999px",
    input: "10px",
  },
} as const;

export type AdminTone = "active" | "inactive" | "lowStock" | "failed" | "neutral";

/**
 * Status chip class mappings adhering strictly to red/yellow/neutral tokens.
 * Never green anywhere in the admin UI.
 */
export const STATUS_CHIP_CLASSES: Record<AdminTone, string> = {
  active: "bg-[#ED1C24]/10 text-[#ED1C24] border border-[#ED1C24]/25",
  inactive: "bg-[#F4F4F4] text-[#6B6B6B] border border-[#E8E8E8]",
  lowStock: "bg-[#FFEB3B]/40 text-[#111111] border border-[#FFEB3B]",
  failed: "bg-white text-[#ED1C24] border border-[#ED1C24]",
  neutral: "bg-[#F4F4F4] text-[#111111] border border-[#E8E8E8]",
};
