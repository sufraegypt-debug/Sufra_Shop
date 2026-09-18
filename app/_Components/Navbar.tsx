import React from 'react';
import Link from 'next/link';
 import Image from 'next/image';
import logo from '@/public/sufra-noback-red 2@2x 1.svg'
export default function Navbar() {
  return (
    <header className="w-full bg-white ">
      <nav className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        
        {/* Left Side: Logo & Navigation Links */}
        <div className="flex items-center space-x-12">
          {/* Logo Placeholder */}
          <Link href="/" className="flex items-center">
            <Image height={60} src={logo} alt="Sufra Logo" ></Image>
          </Link>

          {/* Nav Links */}
          <div className="hidden md:flex items-center space-x-8">
            <Link 
              href="/menu" 
              className="text-[#333333] hover:text-black text-[15px] font-medium transition-colors"
            >
              View Menu
            </Link>
            <Link 
              href="/how-it-works" 
              className="text-[#333333] hover:text-black text-[15px] font-medium transition-colors"
            >
              How it works
            </Link>
          </div>
        </div>

        {/* Right Side: Cart, Login, and CTA Button */}
        <div className="flex items-center space-x-6">
          {/* Cart Icon Button */}
          <Link 
            href="/cart" 
            aria-label="Shopping Cart" 
            className="text-[#333333] hover:text-black transition-colors p-1"
          >
            <svg 
              xmlns="http://www.w3.org/2000/svg" 
              width="20" 
              height="20" 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="currentColor" 
              strokeWidth="2" 
              strokeLinecap="round" 
              strokeLinejoin="round"
            >
              <circle cx="8" cy="21" r="1"/>
              <circle cx="19" cy="21" r="1"/>
              <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>
            </svg>
          </Link>

          {/* Login Link */}
          <Link 
            href="/login" 
            className="text-[#333333] hover:text-black text-[15px] font-medium transition-colors"
          >
            Login
          </Link>

          {/* CTA Button */}
          <Link 
            href="/choose-meal-kit" 
            className="hidden md:inline-flex items-center justify-center border border-[#E52829] text-[#E52829] hover:bg-[#E52829] hover:text-white transition-all rounded-full px-6 py-2.5 text-[15px] font-medium"
          >
            Choose meal kit
          </Link>
        </div>

      </nav>
    </header>
  );
}