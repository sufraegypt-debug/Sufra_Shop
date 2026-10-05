import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import logo from "@/public/SufraLogoWhite.svg"
import cash from "@/public/Cash.svg"
import instapay from "@/public/Instapay.svg"
import master from "@/public/Master.svg"
import visa from "@/public/Visa.svg"
import facebookIcon from "@/public/akar-icons_facebook-fill.svg";
import instagramIcon from "@/public/skill-icons_instagram.svg";
import linkedinIcon from "@/public/devicon_linkedin.svg";
import InstallPWAButton from "./InstallPWAButton";


export default function Footer() {
  return (
    <footer className="w-full bg-[#EC1C24] text-white pt-14 pb-8 px-6 md:px-16">
      <div className="max-w-7xl mx-auto">
        {/* Top Grid Section */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 items-start mb-16">

          {/* Column 1: Logo & Nav Links */}
          <div className="flex flex-col space-y-6">
            {/* Logo Placeholder */}
            <Link href="/" className="inline-block">
              <Image src={logo} alt="Sufra Logo" ></Image>
            </Link>

            <ul className="space-y-3 text-[17px] font-normal pt-2">
              <li>
                <Link href="/" className="hover:opacity-80 transition-opacity">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/menu" className="hover:opacity-80 transition-opacity">
                  View Menu
                </Link>
              </li>
              <li>
                <Link href="/cart" className="hover:opacity-80 transition-opacity">
                  Cart
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="hover:opacity-80 transition-opacity">
                  How It Works
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Our Company */}
          <div className="flex flex-col pt-3">
            <h3 className="text-[20px] font-bold mb-5 tracking-wide">
              Our Company
            </h3>
            <ul className="space-y-3.5 text-[17px] font-normal">
              <li>
                <Link href="/partnerships" className="hover:opacity-80 transition-opacity">
                  All Partnerships
                </Link>
              </li>
              <li>
                <Link href="/founders" className="hover:opacity-80 transition-opacity">
                  Founders
                </Link>
              </li>
              <li>
                <Link href="/careers" className="hover:opacity-80 transition-opacity">
                  Working at Sufra
                </Link>
              </li>
              <li>
                <Link href="/sustainability" className="hover:opacity-80 transition-opacity">
                  Sustainability
                </Link>

              </li>
              <li>
                <Link href="/terms" className="hover:opacity-80 transition-opacity">
                  Terms & Conditions
                </Link>
              </li>
              <li className="pt-2">
                <InstallPWAButton />
              </li>
            </ul>
          </div>

          {/* Column 3: Payment Methods */}
          <div className="flex flex-col pt-3">
            <h3 className="text-[20px] font-bold mb-5 tracking-wide">
              Payment Methods
            </h3>

            <div className="grid grid-cols-2 gap-2 max-w-35">
              {/* Mastercard */}
              <Image src={master} alt='MasterCard' />

              {/* Visa */}
              <Image src={visa} alt='Visa' />


              {/* InstaPay */}
              <Image src={instapay} alt='instapay' />


              {/* Valu */}
              <Image src={cash} alt="Cash" />

            </div>
          </div>

          {/* Column 4: Follow Us */}
          <div className="flex flex-col pt-3">
            <h3 className="text-[20px] font-bold mb-5 tracking-wide">
              Follow Us
            </h3>
            {/* Social media icons container */}
            <div className="flex space-x-3">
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

        </div>

        {/* Bottom Copyright */}
        <div className="text-center pt-4 border-t border-red-500/30 text-[13px] font-light tracking-wide text-white/90">
          &copy; All Rights Reserved - Sufra 2026
        </div>

      </div>
    </footer>
  );
}