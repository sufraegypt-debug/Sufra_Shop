'use client';

import React, { useState } from 'react';

export default function NewsletterSection() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!email || !email.includes('@')) {
      setMsg({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }

    try {
      setLoading(true);
      const res = await fetch('/api/v1/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        setMsg({ type: 'success', text: 'Thank you for subscribing to Sufra newsletter!' });
        setEmail('');
      } else {
        setMsg({ type: 'error', text: json.message || 'Subscription failed. Please try again.' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: 'Network error. Please try again later.' });
    } finally {
      setLoading(false);
    }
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

        {/* Feedback Alert */}
        {msg && (
          <div
            className={`mb-4 px-4 py-2.5 rounded-xl text-xs font-bold ${
              msg.type === 'success'
                ? 'bg-green-50 text-green-700 border border-green-200'
                : 'bg-red-50 text-[#EC1C24] border border-red-200'
            }`}
          >
            {msg.text}
          </div>
        )}

        {/* Form Input Container */}
        <form 
          onSubmit={handleSubmit}
          className="w-full max-w-md bg-white border border-gray-200 rounded-2xl p-1.5 pl-4 flex items-center justify-between shadow-xs focus-within:border-gray-400 transition-all duration-200"
        >
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            disabled={loading}
            required
            className="w-full bg-transparent text-gray-800 placeholder-gray-400 text-sm focus:outline-none pr-2"
          />

          <button
            type="submit"
            disabled={loading}
            className="bg-[#FFEB3B] hover:bg-[#f3df32] active:scale-95 text-black font-extrabold text-xs sm:text-sm px-6 py-2.5 rounded-xl transition-all duration-200 shadow-xs shrink-0 disabled:opacity-50"
          >
            {loading ? 'Joining...' : 'Join'}
          </button>
        </form>

      </div>
    </section>
  );
}