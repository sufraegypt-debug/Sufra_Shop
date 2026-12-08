export interface SeoCategoryConfig {
  slug: string;
  titleEn: string;
  titleAr: string;
  h1En: string;
  h1Ar: string;
  metaDescEn: string;
  metaDescAr: string;
  introEn: string;
  introAr: string;
  keywords: string[];
  prepTimeRange: string;
  noIndex?: boolean;
}

export const SEO_CATEGORIES: Record<string, SeoCategoryConfig> = {
  hawawshi: {
    slug: "hawawshi",
    titleEn: "Hawawshi Meal Kits in Egypt | Sufra",
    titleAr: "بوكس حواوشي جاهز للطبخ في مصر | سفرة",
    h1En: "Ready-to-Cook Egyptian Hawawshi Meal Kits",
    h1Ar: "بوكسات الحواوشي الجاهزة للطبخ في البيت",
    metaDescEn:
      "Cook authentic Egyptian Hawawshi at home in under 30 minutes with Sufra pre-measured beef, baladi spices, and fresh bread delivered chilled.",
    metaDescAr:
      "اطبخ الحواوشي المصري الأصيل في البيت في أقل من ٣٠ دقيقة مع لحمة وتوابل وعيش بلدي مقاسة بالجرام من سفرة.",
    introEn:
      "Every Sufra Hawawshi box arrives chilled with halal seasoned beef, balanced baladi spices, fresh produce, and flatbread ready to bake crispy at home without messy prep.",
    introAr:
      "كل بوكس حواوشي من سفرة بيوصلك مبرد باللحمة المفرومة الحلال والتوابل والعيش البلدي الطازج بمقادير مظبوطة عشان تسويه في الفرن أو الطاسة في البيت بسهولة.",
    keywords: ["hawawshi", "حواوشي"],
    prepTimeRange: "20–30 min",
  },
  "bechamel-and-pasta": {
    slug: "bechamel-and-pasta",
    titleEn: "Bechamel & Egyptian Pasta Meal Kits | Sufra",
    titleAr: "بوكسات مكرونة بشاميل وباستا جاهزة للطبخ | سفرة",
    h1En: "Bechamel & Egyptian Pasta Meal Kits",
    h1Ar: "بوكسات البشاميل والمكرونة الجاهزة للطبخ",
    metaDescEn:
      "Bake homemade Egyptian pasta bechamel and rich pasta trays with Sufra pre-portioned minced meat, sauce ingredients, and cheese.",
    metaDescAr:
      "جهّز صينية مكرونة بشاميل بيتية أو باستا طازجة مع مكونات سفرة المقاسة من لحمة وصوص بشاميل ومكرونة.",
    introEn:
      "Skip measuring flour, milk, spices, and minced beef separately. Sufra Bechamel & Pasta kits give you exact portions for oven-baked comfort dishes at home.",
    introAr:
      "وفّر وقت وزن المكونات وتجهيز الصلصة واللحمة المفرومة. بوكسات البشاميل والمكرونة من سفرة بتوصلك بمقادير متوازنة لنتيجة بيتية مظبوطة.",
    keywords: ["bechamel", "bachamel", "pasta", "بشاميل", "مكرونة"],
    prepTimeRange: "30–35 min",
  },
  chicken: {
    slug: "chicken",
    titleEn: "Chicken Ready-to-Cook Meal Kits in Egypt | Sufra",
    titleAr: "بوكسات وجبات فراخ جاهزة للطبخ | سفرة",
    h1En: "Halal Chicken Meal Kits for Home Cooking",
    h1Ar: "بوكسات وجبات الفراخ الجاهزة للطبخ",
    metaDescEn:
      "Explore Sufra halal chicken meal kits with fresh marinated cuts, sauces, and sides ready to cook at home in 20–35 minutes.",
    metaDescAr:
      "اطبخ وجبات فراخ بيتية متبلة وطازجة في ٢٠–٣٥ دقيقة مع بوكسات سفرة المبردة والمقاسة بالجرام.",
    introEn:
      "Sufra chicken meal kits feature 100% halal poultry paired with fresh sauces, herbs, and sides sealed separately inside insulated packaging.",
    introAr:
      "تضم وجبات الفراخ من سفرة دواجن حلال ١٠٠٪ مقطعة ومغلفة مبردة مع الصوصات والتوابل والأطباق الجانبية جاهزة على الطاسة أو الفرن.",
    keywords: ["chicken", "shish", "pane", "فراخ", "دجاج"],
    prepTimeRange: "20–30 min",
    noIndex: true,
  },
  beef: {
    slug: "beef",
    titleEn: "Beef Ready-to-Cook Meal Kits in Egypt | Sufra",
    titleAr: "بوكسات وجبات لحوم جاهزة للطبخ | سفرة",
    h1En: "Halal Beef Meal Kits for Home Cooking",
    h1Ar: "بوكسات وجبات اللحوم الجاهزة للطبخ",
    metaDescEn:
      "Order Sufra halal beef meal kits including Egyptian Hawawshi and beef classics with custom ingredient sliders and chilled delivery.",
    metaDescAr:
      "اكتشف بوكسات اللحوم الحلال من سفرة زي الحواوشي وأطباق اللحم المفروم والشرائح مع إمكانية تعديل الكميات.",
    introEn:
      "From Egyptian street-classic Hawawshi to baked beef casseroles, Sufra beef kits let you adjust meat and cheese sliders to fit your household appetite.",
    introAr:
      "من الحواوشي المصري لطواجن اللحمة في الفرن، بوكسات اللحوم من سفرة بتديك تحكم كامل في كمية البروتين والإضافات قبل الطلب.",
    keywords: ["beef", "meat", "hawawshi", "لحم", "لحمة", "حواوشي"],
    prepTimeRange: "20–35 min",
  },
};

export const SEO_CATEGORY_SLUGS = Object.keys(SEO_CATEGORIES);
