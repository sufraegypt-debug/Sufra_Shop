export interface BilingualFAQ {
  id: number;
  questionEn: string;
  answerEn: string;
  questionAr: string;
  answerAr: string;
}

export const SUFRA_FAQS: BilingualFAQ[] = [
  {
    id: 1,
    questionEn: "What is a Sufra meal kit, and are the meals ready to cook or ready to eat?",
    answerEn:
      "Sufra delivers ready-to-cook meal kits, not precooked takeaway. Each insulated box contains fresh, pre-measured ingredients and step-by-step recipe instructions so you cook an authentic Egyptian dish at home in 20–35 minutes.",
    questionAr: "إيه هو بوكس وجبة سفرة؟ وهل الأكل جاهز على التسخين ولا للطبخ؟",
    answerAr:
      "سفرة بتقدملك بوكسات طبخ جاهزة للتحضير في البيت مش أكل مطبوخ مسبقاً. كل بوكس معزول بيوصل بمكونات طازجة مقاسة بالجرام مع خطوات وصفة واضحة عشان تطبخ وجبة مصرية أصلية في ٢٠–٣٥ دقيقة.",
  },
  {
    id: 2,
    questionEn: "Are all Sufra meats and poultry 100% halal?",
    answerEn:
      "Yes. All beef, chicken, and meat products in Sufra meal kits are 100% halal sourced from vetted Egyptian suppliers under cold-chain food safety handling.",
    questionAr: "هل كل اللحوم والفراخ في بوكسات سفرة حلال ١٠٠٪؟",
    answerAr:
      "أيوة، جميع اللحوم والدواجن في بوكسات سفرة حلال ١٠٠٪ ومختارة من موردين مصريين معتمدين مع حفظ سلسلة التبريد حتى باب البيت.",
  },
  {
    id: 3,
    questionEn: "How long do ingredients stay fresh after delivery?",
    answerEn:
      "Every box is packed in insulated packaging with chilled ice packs to maintain temperature for up to 48 hours in transit. Refrigerate fresh proteins and produce upon arrival; produce generally keeps 3–5 days refrigerated.",
    questionAr: "المكونات بتفضل طازجة لأمتى بعد التوصيل؟",
    answerAr:
      "كل بوكس بيتغلف في عبوة معزولة حرارياً مع أكياس تبريد للحفاظ على البرودة حتى ٤٨ ساعة أثناء الشحن. يُنصح بحفظ المكونات في الثلاجة فور الاستلام (الخضروات بتفضل طازجة غالباً ٣–٥ أيام).",
  },
  {
    id: 4,
    questionEn: "How long does it take to cook a Sufra box?",
    answerEn:
      "Most Sufra meal kits take 20 to 35 minutes from unboxing to serving because ingredients are already portioned and washed/prepped for you.",
    questionAr: "الطبخ ببوكس سفرة بياخد وقت قد إيه؟",
    answerAr:
      "معظم وجبات سفرة بتاخد من ٢٠ إلى ٣٥ دقيقة من أول فتح البوكس لحد التقديم لأن كل المكونات بتوصلك مقاسة وجاهزة على التحضير.",
  },
  {
    id: 5,
    questionEn: "Can I order a single meal kit without a weekly subscription?",
    answerEn:
      "Yes. You can order any meal kit on the menu as a one-time purchase with no commitment. Weekly Plans and Sufra Wallet are also available for recurring household orders.",
    questionAr: "هل أقدر أطلب بوكس واحد من غير اشتراك أسبوعي؟",
    answerAr:
      "أيوة، تقدر تطلب أي وجبة من المنيو كطلب فردي بدون التزام باشتراك. كما تتوفر خطط أسبوعية ومحفظة سفرة للطلبات المتكررة.",
  },
  {
    id: 6,
    questionEn: "Can I customize ingredient quantities inside my box?",
    answerEn:
      "Yes. On every dish page, interactive ingredient sliders let you increase or reduce ingredient quantities—such as extra beef, cheese, or pasta—with live pricing calculated in EGP.",
    questionAr: "ينفع أعدّل كميات المكونات جوه البوكس؟",
    answerAr:
      "أيوة، في صفحة كل وجبة هتلاقي مؤشرات تعديل لكل مكون (زيادة أو تقليل اللحمة أو الجبنة أو المكرونة) والسعر بيتحدث فوراً بالجنيه المصري.",
  },
  {
    id: 7,
    questionEn: "Where does Sufra currently deliver in Egypt?",
    answerEn:
      "Sufra is currently running its pilot delivery service in Alexandria, Egypt. Coverage of additional districts and governorates is expanding progressively. [TODO: add confirmed Alexandria district list and delivery fee/cutoff hours].",
    questionAr: "سفرة بتوصّل فين حالياً في مصر؟",
    answerAr:
      "سفرة تعمل حالياً في مرحلة التشغيل التجريبي في محافظة الإسكندرية، وسيتم الإعلان عن باقي المناطق والمحافظات تباعاً. [TODO: إضافة قائمة أحياء الإسكندرية ومواعيد وقيمة التوصيل المؤكدة].",
  },
  {
    id: 8,
    questionEn: "What payment methods does Sufra accept?",
    answerEn:
      "Sufra accepts Cash on Delivery (COD), Visa and MasterCard debit/credit cards, InstaPay / e-wallet transfer, and Sufra Wallet balance.",
    questionAr: "إيه طرق الدفع المتاحة في سفرة؟",
    answerAr:
      "بنقبل الدفع عند الاستلام (كاش)، البطاقات البنكية (فيزا وماستركارد)، إنستا باي / التحويل الإلكتروني، ورصيد محفظة سفرة.",
  },
  {
    id: 9,
    questionEn: "What happens if an ingredient arrives damaged or a delivery is delayed?",
    answerEn:
      "Email support@sufra.site with your order number and a photo within delivery day. Eligible defective or missing items are replaced or credited to your Sufra Wallet or original payment method.",
    questionAr: "لو مكون وصل تالف أو التوصيل اتأخر أعمل إيه؟",
    answerAr:
      "تواصل فوراً مع support@sufra.site برقم الطلب وصورة في نفس يوم الاستلام، وهيتم تعويضك برصيد في محفظة سفرة أو استرداد/استبدال المكون وفقاً للشروط والأحكام.",
  },
  {
    id: 10,
    questionEn: "What makes Sufra different from ordering cooked restaurant food?",
    answerEn:
      "With cooked delivery, food arrives steamed in plastic and you have zero control over oil, salt, or cooking freshness. With Sufra, fresh pre-measured ingredients arrive chilled so you cook a hot, homemade meal in 20–35 minutes and stay in full control of what goes in your pan.",
    questionAr: "إيه الفرق بين بوكس سفرة والأكل الجاهز الدليفري؟",
    answerAr:
      "الأكل الجاهز بيوصل مطبوخ وممكن يبرد أو ميبقاش بالنظافة والجودة اللي تحبها. مع سفرة بتطبخ بنفسك بمكونات طازجة ومقاسة في البيت خلال ٢٠–٣٥ دقيقة وبتتحكم في الزيت والملح والتسوية على مزاجك.",
  },
];

export function getLocalizedFaqs(locale: "en" | "ar") {
  const isAr = locale === "ar";
  return SUFRA_FAQS.map((f) => ({
    id: f.id,
    question: isAr ? f.questionAr : f.questionEn,
    answer: isAr ? f.answerAr : f.answerEn,
  }));
}
