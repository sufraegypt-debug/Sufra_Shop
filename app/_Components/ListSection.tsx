'use client';

import React, { useState } from 'react';

export default function NewsletterSection() {
  const [email, setEmail] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Handle subscription logic here
    console.log('Subscribed with:', email);
  };

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-16 text-center font-sans">
      <div className="flex flex-col items-center justify-center max-w-2xl mx-auto">
        
        {/* Main Heading */}
        <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#EC1C24] tracking-tight mb-3">
          Not hungry yet?
        </h2>

        {/* Subtitle Description */}
        <p className="text-gray-600 font-normal text-xs sm:text-sm md:text-base leading-relaxed mb-8 max-w-md">
          Get special offers, meals, and news when you subscribe to our newsletter.
        </p>

        {/* Form Input Container */}
        <form 
          onSubmit={handleSubmit}
          className="w-full max-w-md bg-white border border-gray-200 rounded-2xl p-1.5 pl-4 flex items-center justify-between shadow-sm focus-within:border-gray-400 transition-all duration-200"
        >
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            required
            className="w-full bg-transparent text-gray-800 placeholder-gray-400 text-sm focus:outline-none pr-2"
          />

          <button
            type="submit"
            className="bg-[#FFEB3B] hover:bg-[#f3df32] active:scale-95 text-black font-extrabold text-xs sm:text-sm px-6 py-2.5 rounded-xl transition-all duration-200 shadow-sm shrink-0"
          >
            Join
          </button>
        </form>

      </div>
    </section>
  );
}