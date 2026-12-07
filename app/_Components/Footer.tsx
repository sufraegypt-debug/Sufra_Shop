import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import logo from "@/public/SufraLogoWhite.svg";
import cash from "@/public/Cash.svg";
import instapay from "@/public/Instapay.svg";
import master from "@/public/Master.svg";
import visa from "@/public/Visa.svg";
import facebookIcon from "@/public/akar-icons_facebook-fill.svg";
import instagramIcon from "@/public/skill-icons_instagram.svg";
import linkedinIcon from "@/public/devicon_linkedin.svg";
import InstallPWAButton from "./InstallPWAButton";
import TrackedEmailLink from "./TrackedEmailLink";
import type { Locale } from "@/lib/i18n.shared";

interface FooterProps {
  locale?: Locale;
  dict?: Record<string, string>;
}

export default function Footer({ locale = "en", dict }: FooterProps) {
  const isRtl = locale === "ar";

  const t = {
    home:              dict?.home              ?? (isRtl ? "الرئيسية"           : "Home"),
    viewMenu:          dict?.viewMenu          ?? (isRtl ? "المنيو"              : "View Menu"),
    cart:              dict?.cart              ?? (isRtl ? "السلة"               : "Cart"),
    howItWorks:        dict?.howItWorks        ?? (isRtl ? "إزاي بتشتغل"         : "How It Works"),
    plansWallet:       dict?.plansWallet       ?? (isRtl ? "الخطط والمحفظة"       : "Plans & Wallet"),
    ourCompany:        dict?.ourCompany        ?? (isRtl ? "شركتنا"              : "Our Company"),
    allPartnerships:   dict?.allPartnerships   ?? (isRtl ? "كل الشراكات"         : "All Partnerships"),
    founders:          dict?.founders          ?? (isRtl ? "المؤسسين"            : "Founders"),
    sustainability:    dict?.sustainability    ?? (isRtl ? "الاستدامة"           : "Sustainability"),
    termsConditions:   dict?.termsConditions   ?? (isRtl ? "الشروط والأحكام"     : "Terms & Conditions"),
    contactUs:         dict?.contactUs         ?? (isRtl ? "تواصل معانا"         : "Contact Us"),
    generalEmailLabel: dict?.generalEmailLabel ?? (isRtl ? "استفسارات عامة"     : "General"),
    supportEmailLabel: dict?.supportEmailLabel ?? (isRtl ? "الطلبات والمساعدة"   : "Orders & Help"),
    paymentMethods:    dict?.paymentMethods    ?? (isRtl ? "طرق الدفع"           : "Payment Methods"),
    followUs:          dict?.followUs          ?? (isRtl ? "تابعنا"              : "Follow Us"),
    copyright:         dict?.copyright         ?? (isRtl ? "© جميع الحقوق محفوظة - سفرة 2026" : "© All Rights Reserved - Sufra 2026"),
  };

  // Locale-aware hrefs
  const prefix = isRtl ? "/ar" : "/en";

  return (
    <footer className="w-full bg-[#EC1C24] text-white pt-14 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 ps-[max(1rem,env(safe-area-inset-left))] pe-[max(1rem,env(safe-area-inset-right))]">
        {/* Top Grid Section */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 items-start mb-14">

          {/* Column 1: Logo & Nav Links */}
          <div className="flex flex-col space-y-6">
            {/* Logo — never mirrored */}
            <Link href={`${prefix}`} className="inline-block">
              <Image src={logo} alt="Sufra Logo" />
            </Link>

            <ul className="space-y-3 text-[17px] font-normal pt-2">
              <li>
                <Link href={`${prefix}`} className="hover:opacity-80 transition-opacity">
                  {t.home}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/menu`} className="hover:opacity-80 transition-opacity">
                  {t.viewMenu}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/plans`} className="hover:opacity-80 transition-opacity">
                  {t.plansWallet}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/cart`} className="hover:opacity-80 transition-opacity">
                  {t.cart}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/how-it-works`} className="hover:opacity-80 transition-opacity">
                  {t.howItWorks}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Our Company */}
          <div className="flex flex-col pt-3">
            <h3 className="text-[20px] font-bold mb-5 tracking-wide">
              {t.ourCompany}
            </h3>
            <ul className="space-y-3.5 text-[17px] font-normal">
              <li>
                <Link href={`${prefix}/partnerships`} className="hover:opacity-80 transition-opacity">
                  {t.allPartnerships}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/founders`} className="hover:opacity-80 transition-opacity">
                  {t.founders}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/sustainability`} className="hover:opacity-80 transition-opacity">
                  {t.sustainability}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/terms`} className="hover:opacity-80 transition-opacity">
                  {t.termsConditions}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/about`} className="hover:opacity-80 transition-opacity">
                  {isRtl ? "عن سفرة" : "About Sufra"}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/faq`} className="hover:opacity-80 transition-opacity">
                  {isRtl ? "الأسئلة الشائعة" : "FAQ"}
                </Link>
              </li>
              <li>
                <Link href={`${prefix}/contact`} className="hover:opacity-80 transition-opacity">
                  {t.contactUs}
                </Link>
              </li>
              <li className="pt-2">
                <InstallPWAButton locale={locale} />
              </li>
            </ul>
          </div>

          {/* Column 3: Payment Methods — logos not mirrored */}
          <div className="flex flex-col pt-3">
            <h3 className="text-[20px] font-bold mb-5 tracking-wide">
              {t.paymentMethods}
            </h3>
            <div className="grid grid-cols-2 gap-2 max-w-35">
              <Image src={master} alt="MasterCard" />
              <Image src={visa} alt="Visa" />
              <Image src={instapay} alt="InstaPay" />
              <Image src={cash} alt="Cash" />
            </div>
          </div>

          {/* Column 4: Follow Us & Contact */}
          <div className="flex flex-col pt-3 space-y-6">
            <div>
              <h3 className="text-[20px] font-bold mb-5 tracking-wide">
                {t.followUs}
              </h3>
              <div className="flex gap-3">
                <a
                  href="https://www.facebook.com/profile.php?id=61578422709216"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="w-10 h-10 bg-white rounded-xl flex items-center justify-center hover:opacity-90 transition-opacity"
                >
                  <Image src={facebookIcon} alt="Facebook" width={22} height={22} className="object-contain" />
                </a>
                <a
                  href="https://www.instagram.com/sufra_egy?igsh=MWFvMTViYW9tbW9haQ=="
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="w-10 h-10 bg-white rounded-xl flex items-center justify-center hover:opacity-90 transition-opacity"
                >
                  <Image src={instagramIcon} alt="Instagram" width={22} height={22} className="object-contain" />
                </a>
                <a
                  href="https://www.linkedin.com/company/sufra-egypt/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn"
                  className="w-10 h-10 bg-white rounded-xl flex items-center justify-center hover:opacity-90 transition-opacity"
                >
                  <Image src={linkedinIcon} alt="LinkedIn" width={22} height={22} className="object-contain" />
                </a>
              </div>
            </div>

            <div>
              <h4 className="text-[16px] font-bold mb-2.5 tracking-wide">
                {t.contactUs}
              </h4>
              <ul className="space-y-2 text-sm text-white/95">
                <li>
                  <span className="opacity-80">{t.generalEmailLabel}: </span>
                  <TrackedEmailLink email="hello@sufra.site" className="underline hover:opacity-80 font-medium" />
                </li>
                <li>
                  <span className="opacity-80">{t.supportEmailLabel}: </span>
                  <TrackedEmailLink email="support@sufra.site" className="underline hover:opacity-80 font-medium" />
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Copyright */}
        <div className="text-center pt-4 border-t border-red-500/30 text-[13px] font-light tracking-wide text-white/90">
          {t.copyright}
        </div>
      </div>
    </footer>
  );
}
