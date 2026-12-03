import React from "react";
import Image from "next/image";
import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import { getDictionary, type Locale } from "@/lib/i18n";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  return constructMetadata({
    title: isAr ? "الاستدامة | سفرة" : "Sustainability & Earth-Friendly Choices",
    description: isAr
      ? "اعرف إزاي سفرة بتشتغل من أجل البيئة: تغليف صديق للبيئة وأفكار لإعادة تدوير الكراتين."
      : "Discover Sufra's commitment to eco-friendly packaging, cardboard recycling ideas, seedling planters, and sustainable community partnerships in Egypt.",
    slug: isAr ? "/ar/sustainability" : "/sustainability",
    locale: lang as Locale,
  });
}

export default async function LocaleSustainabilityPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();
  const locale = lang as Locale;
  const dict = await getDictionary(locale);
  const isAr = locale === "ar";

  return (
    <main className="min-h-screen bg-white text-gray-900 pb-12">
      {/* 1. HERO SECTION */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-8">
        <div className="bg-[#ED1C24] rounded-b-[36px] sm:rounded-b-[48px] relative overflow-hidden flex flex-col md:flex-row items-stretch justify-between min-h-[380px] sm:min-h-[440px] md:min-h-[480px]">
          <div className="w-full md:w-1/2 p-8 sm:p-12 lg:p-16 flex flex-col justify-center text-white z-10">
            <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold leading-[1.1] tracking-tight mb-6">
              {isAr ? "خيارات صديقة للبيئة" : <>Earth-friendly<br />choices</>}
            </h1>
            <p className="text-white/95 text-base sm:text-lg font-medium leading-relaxed max-w-md">
              {isAr
                ? "بنشتغل مع موردينا عشان نلاقي طرق جديدة لتقليل التغليف مع الحفاظ على طزاجة أكلك."
                : "We work closely with suppliers to find new ways to reduce packaging while ensuring your food stays fresh during transit."}
            </p>
          </div>
          <div className="w-full md:w-1/2 relative min-h-[280px] md:min-h-full">
            <Image
              src="/sus/kids.svg"
              alt={isAr ? "خيارات صديقة للبيئة - استدامة سفرة" : "Earth-friendly choices - Sufra Sustainability"}
              fill
              priority
              className="object-cover object-center"
            />
          </div>
        </div>
      </section>

      {/* 2. RECYCLING IDEAS SECTION */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
        <h2 className="text-3xl sm:text-4xl lg:text-[40px] font-extrabold text-[#ED1C24] tracking-tight mb-12 sm:mb-16">
          {isAr ? "أفكار إعادة التدوير" : "Recycling Ideas"}
        </h2>
        <div className="space-y-16 sm:space-y-24">
          <div className="flex flex-col md:flex-row items-center md:items-start gap-8 sm:gap-12 lg:gap-16">
            <div className="w-full md:w-auto flex justify-center shrink-0">
              <div className="relative w-[260px] h-[260px] sm:w-[290px] sm:h-[290px] rounded-[28px] sm:rounded-[32px] bg-[#FFEF43] overflow-visible flex items-center justify-center">
                <Image src="/sus/desk and cable organizer.svg" alt={isAr ? "منظم مكتب وكابلات" : "Desk & Cable Organizer"} fill priority className="object-contain scale-120 sm:scale-125 -translate-y-3 -translate-x-2 drop-shadow-md" />
              </div>
            </div>
            <div className="w-full md:flex-1 flex flex-col justify-center pt-2">
              <h3 className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight mb-4">
                {isAr ? "منظم مكتب وكابلات" : "Desk & Cable Organizer"}
              </h3>
              <p className="text-gray-700 text-base sm:text-lg font-normal leading-relaxed max-w-lg">
                {isAr
                  ? "خلي مكتبك مرتب من غير ما تشتري تخزين إضافي. حوّل كرتونة سفرة لمنظم أنيق لمستلزمات شغلك اليومية."
                  : "Keep your desk clean and organized without buying extra storage. Turn your durable Sufra box into a sleek, sturdy organizer for your everyday work essentials."}
              </p>
            </div>
          </div>

          <div className="flex flex-col md:flex-row items-center md:items-start gap-8 sm:gap-12 lg:gap-16">
            <div className="w-full md:w-auto flex justify-center shrink-0">
              <div className="relative w-[260px] h-[260px] sm:w-[290px] sm:h-[290px] rounded-[28px] sm:rounded-[32px] bg-[#ED1C24] overflow-visible flex items-center justify-center">
                <Image src="/sus/mini seeding planter.svg" alt={isAr ? "وعاء نباتات صغير" : "Mini Seedling Planter"} fill className="object-contain scale-120 sm:scale-125 -translate-y-3 -translate-x-2 drop-shadow-md" />
              </div>
            </div>
            <div className="w-full md:flex-1 flex flex-col justify-center pt-2">
              <h3 className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight mb-4">
                {isAr ? "وعاء نباتات صغير" : "Mini Seedling Planter"}
              </h3>
              <div className="text-gray-700 text-sm sm:text-base font-normal leading-relaxed max-w-lg space-y-2">
                {isAr ? (
                  <>
                    <p><strong className="font-semibold text-gray-900">العزل:</strong> غلّف الكرتونة من الداخل بطبقة بلاستيك لحمايتها من الرطوبة.</p>
                    <p><strong className="font-semibold text-gray-900">الصرف:</strong> اعمل ثقوب صغيرة في قاع الكرتونة للتصريف.</p>
                    <p><strong className="font-semibold text-gray-900">التربة:</strong> املي الكرتونة بتربة زراعية.</p>
                    <p><strong className="font-semibold text-gray-900">الزراعة:</strong> ازرع بذور عشبك المفضل زي الريحان أو النعناع.</p>
                    <p><strong className="font-semibold text-gray-900">الشمس:</strong> حط وعاء سفرة قرب شباك مشمس واستمتع بأعشابك الطازجة!</p>
                  </>
                ) : (
                  <>
                    <p><strong className="font-semibold text-gray-900">Waterproofing:</strong> Line the inside of the box with a plastic sheet or liner to protect the cardboard from moisture.</p>
                    <p><strong className="font-semibold text-gray-900">Drainage:</strong> Poke a few small drainage holes through the bottom of the liner and box.</p>
                    <p><strong className="font-semibold text-gray-900">Soil Preparation:</strong> Fill the box with a layer of potting soil or peat moss.</p>
                    <p><strong className="font-semibold text-gray-900">Planting:</strong> Add seeds or small saplings of your favorite herbs and lightly water them.</p>
                    <p><strong className="font-semibold text-gray-900">Sunlight:</strong> Place your Sufra planter near a sunlit window and enjoy fresh, homegrown herbs!</p>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. COMMUNITY RECYCLING CTA */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
        <div className="bg-[#FEF9C3] rounded-3xl p-8 sm:p-12 lg:p-14 flex flex-col md:flex-row items-center justify-between gap-8 relative overflow-visible shadow-xs">
          <div className="w-full md:w-1/2 flex flex-col justify-center z-10">
            <h2 className="text-3xl sm:text-4xl lg:text-[40px] font-extrabold text-[#ED1C24] leading-tight tracking-tight mb-4">
              {isAr ? <>عندك فكرة تدوير؟<br />شاركها واكسب</> : <>Got a Recycling Idea?<br />Share It And Win</>}
            </h2>
            <p className="text-[#ED1C24] text-base sm:text-lg font-medium leading-relaxed max-w-md">
              {isAr
                ? <>صوّر مشروعك من كرتونة سفرة وتاج بيها <span className="font-bold underline">@sufra.eg</span> على إنستجرام! أحلى فكرة كل شهر بتاخد بوكس وجبة لـ٤ أشخاص + خصم ٢٠٪ على أول طلب جديد.</>
                : <>Snap a photo of your Sufra box project and tag us <span className="font-bold underline">@sufra.eg</span> on Instagram! The most creative idea each month wins a free meal box for 4 + a 20% discount on their next meal box.</>}
            </p>
          </div>
          <div className="w-full md:w-1/2 flex justify-center md:justify-end z-10">
            <div className="relative w-full max-w-[380px] sm:max-w-[420px] aspect-[4/3] flex items-center justify-center">
              <Image src="/sus/post perview.svg" alt={isAr ? "معاينة منشور إنستجرام" : "Instagram Post Preview - Sufra Recycling Winner"} width={440} height={340} className="object-contain drop-shadow-xl" />
            </div>
          </div>
        </div>
      </section>

      {/* 4. OUR PARTNERS SECTION */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-black text-center tracking-tight mb-10 sm:mb-14">
          {isAr ? "شركاؤنا" : "Our Partners"}
        </h2>
        <div className="flex flex-wrap items-center justify-center gap-8 sm:gap-14 md:gap-20">
          <div className="relative h-12 sm:h-16 w-36 sm:w-48 flex items-center justify-center">
            <Image src="/sus/ai-cam.svg" alt="AICAM Partner Logo" width={180} height={60} className="object-contain max-h-full max-w-full" />
          </div>
          <div className="relative h-12 sm:h-16 w-28 sm:w-36 flex items-center justify-center">
            <Image src="/sus/nuvom-01 2.svg" alt="Nuvom Partner Logo" width={140} height={60} className="object-contain max-h-full max-w-full" />
          </div>
          <div className="relative h-12 sm:h-16 w-36 sm:w-48 flex items-center justify-center">
            <Image src="/sus/white artshift logo 1.svg" alt="Abou El Gheit Foundation Partner Logo" width={180} height={60} className="object-contain max-h-full max-w-full" />
          </div>
        </div>
      </section>
    </main>
  );
}
