/**
 * Arabic localization fallback catalog for products and categories
 * when database records do not yet carry dedicated Arabic columns.
 */

export interface ProductArabicCopy {
  nameAr: string;
  shortDescriptionAr: string;
  descriptionAr: string;
  stepsAr?: string[];
}

export const PRODUCT_ARABIC_BY_SLUG: Record<string, ProductArabicCopy> = {
  hawawshi: {
    nameAr: "حواوشي",
    shortDescriptionAr:
      "بوكس حواوشي مصري أصيل باللحم المتبل والعيش البلدي الطازج جاهز للتسوية في البيت.",
    descriptionAr:
      "بوكس متكامل لتحضير الحواوشي المصري الأصيل في مطبخك بسهولة: لحم بقري مفروم طازج، خلطة توابل سفرة الخاصة، خضروات مقطعة، وعيش بلدي طازج.",
    stepsAr: [
      "افتح البوكس وجهّز المكونات الطازجة وصينية الفرن أو الجريل.",
      "اخلط اللحم المفروم مع التوابل والخضار المجهّز واحشي العيش البلدي.",
      "ادهن العيش خفيف وسوّيه في الفرن أو على الجريل لحد ما يتحمص واللحم يستوي.",
    ],
  },
  "bachamel-ready-to-cook": {
    nameAr: "مكرونة بشاميل",
    shortDescriptionAr:
      "حضّر مكرونة بالبشاميل المصرية الأصلية في مطبخك في ٣٥ دقيقة بمكونات طازجة ومقاسة.",
    descriptionAr:
      "بوكس وجبة متكامل لتحضير المكرونة بالبشاميل الكلاسيكية: لحم مفروم طازج، مكرونة قلم، صلصة بشاميل كريمي جاهزة، وخلطة توابل سفرة الأصلية.",
    stepsAr: [
      "اسلق المكرونة القلم وجهّز صينية الفرن.",
      "شوّح اللحم المفروم مع خلطة التوابل المصرية.",
      "رص المكرونة واللحم مع صلصة البشاميل واخبزها في الفرن لحد ما تاخد لون ذهبي.",
    ],
  },
};

export const CATEGORY_ARABIC_BY_SLUG: Record<string, string> = {
  "meal-kits": "بوكسات الوجبات",
  pasta: "مكرونة وبشاميل",
};

export function getProductArabicCopy(
  slug: string,
  fallbackName: string,
  fallbackShort?: string | null,
  fallbackDesc?: string | null
): ProductArabicCopy {
  const entry = PRODUCT_ARABIC_BY_SLUG[slug];
  if (entry) return entry;
  return {
    nameAr: fallbackName,
    shortDescriptionAr: fallbackShort || fallbackDesc || "بوكس وجبة مصرية أصيلة.",
    descriptionAr: fallbackDesc || fallbackShort || "بوكس وجبة مصرية أصيلة.",
  };
}

export function getCategoryArabicName(slug: string, fallbackName: string): string {
  return CATEGORY_ARABIC_BY_SLUG[slug] || fallbackName;
}
