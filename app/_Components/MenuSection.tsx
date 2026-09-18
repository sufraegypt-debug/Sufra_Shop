import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import image from '@/public/ChatGPT Image Sep 16, 2026, 05_46_11 PM-Photoroom 2.svg'
// Sample data structure matching the reference design
const menuItems = [
  {
    id: 1,
    title: 'Bachamel',
    description: 'Lorem ipsum dolor sit amet.',
    price: '125 EGP',
    originalPrice: '212',
    discount: '20%',
    bgVariant: 'yellow', // Yellow card background
    badgeBg: 'red',      // Red discount badge
  },
  {
    id: 2,
    title: 'Bachamel',
    description: 'Lorem ipsum dolor sit amet.',
    price: '125 EGP',
    originalPrice: '212',
    discount: '20%',
    bgVariant: 'red',    // Red card background
    badgeBg: 'yellow',   // Yellow discount badge
  },
  {
    id: 3,
    title: 'Bachamel',
    description: 'Lorem ipsum dolor sit amet.',
    price: '125 EGP',
    originalPrice: '212',
    discount: '20%',
    bgVariant: 'yellow',
    badgeBg: 'red',
  },
  {
    id: 4,
    title: 'Bachamel',
    description: 'Lorem ipsum dolor sit amet.',
    price: '125 EGP',
    originalPrice: '212',
    discount: '20%',
    bgVariant: 'red',
    badgeBg: 'yellow',
  },
];

export default function MenuSection() {
  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-10 font-sans">
      {/* Header Row */}
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#333333] tracking-tight">
          Our Menu
        </h2>
        <Link
          href="/menu"
          className="bg-[#EC1C24] hover:bg-[#d0161d] text-white text-xs sm:text-sm font-semibold px-5 py-2.5 rounded-lg transition-colors duration-200"
        >
          View All
        </Link>
      </div>

      {/* Menu Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {menuItems.map((item) => (
          <div
            key={item.id}
            className="bg-white border border-gray-200 rounded-2xl p-3 flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow duration-200"
          >
            {/* Food Image Wrapper with Alternating Red/Yellow Background */}
            <div
              className={`relative w-full h-44 rounded-xl flex items-center justify-center overflow-hidden mb-4 ${
                item.bgVariant === 'yellow' ? 'bg-[#FFEB3B]' : 'bg-[#EC1C24]'
              }`}
            >
              {/* Discount Badge */}
              <div
                className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-black z-10 ${
                  item.badgeBg === 'yellow'
                    ? 'bg-[#FFEB3B] text-black'
                    : 'bg-[#EC1C24] text-white'
                }`}
              >
                {item.discount}
              </div>

              {/* Food Mockup (Pure CSS Bake/Pasta Shape) */}
              <div className="relative w-36 h-28 flex items-center justify-center transform hover:scale-105 transition-transform duration-300">
                <Image src={image} alt={item.title}/>
                
              </div>
            </div>

            {/* Card Content */}
            <div className="px-1 flex-1 flex flex-col justify-between">
              <div>
                <h3 className="text-2xl font-bold text-gray-900 leading-tight mb-1">
                  {item.title}
                </h3>
                <p className="text-s text-gray-500 font-medium mb-4 line-clamp-2">
                  {item.description}
                </p>
              </div>

              {/* Price & Add to Cart Row */}
              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center space-x-1.5">
                  <span className="text-sm font-extrabold text-gray-900">
                    {item.price}
                  </span>
                  <span className="text-xs font-bold text-[#EC1C24] line-through">
                    {item.originalPrice}
                  </span>
                </div>

                {/* Add Button */}
                <button
                  aria-label="Add to cart"
                  className="w-7 h-7 rounded-lg bg-[#EC1C24] text-white flex items-center justify-center hover:bg-[#d0161d] active:scale-95 transition-all shadow-sm"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4 stroke-3"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}