import React from "react";
import Navbar from "../_Components/Navbar";
import Footer from "../_Components/Footer";
import Link from "next/link";

export const metadata = {
  title: "Terms & Conditions — Sufra",
  description: "Terms and conditions of service for Sufra meal kit subscriptions and online ordering.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">


      <main className="flex-grow max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12">
        {/* Page Header */}
        <div className="mb-10 text-center sm:text-left">
          <h1 id="terms-title" className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
            Terms & Conditions
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Last updated: October 1, 2026
          </p>
        </div>



        {/* Content Body */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 sm:p-10 space-y-8 text-gray-700 leading-relaxed text-sm sm:text-base">

          <section id="use-of-platform">
            <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">
              1. Use of the Platform
            </h2>
            <p>
              Welcome to Sufra. By accessing or using our mobile application, website, and services, you agree to comply with and be bound by these terms. Sufra provides authentic ready-to-cook meal kits and subscription services designed for personal household consumption.
            </p>
          </section>

          <section id="orders-and-payment">
            <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">
              2. Orders and Payment
            </h2>
            <p className="mb-2">
              All prices displayed on the platform are in Egyptian Pounds (EGP). Sufra accepts Cash on Delivery (COD), credit/debit card payments processed via Paymob, and Sufra Wallet balance.
            </p>
            <p>
              Orders are confirmed once successfully processed through our checkout or automated subscription cycle. Sufra reserves the right to cancel orders in cases of stock unavailability or technical anomalies.
            </p>
          </section>

          <section id="cancellations-and-refunds">
            <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">
              3. Cancellations and Refunds
            </h2>
            <p>
              Due to the perishable nature of fresh ingredients, order cancellations for standard orders must be requested prior to order preparation. Refunds for defective or damaged ingredients will be credited to the user's Sufra Wallet or original payment method upon review.
            </p>
          </section>

          <section id="subscription-terms">
            <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">
              4. Subscription Terms
            </h2>
            <p className="mb-2">
              Sufra Wallet subscription plans offer recurring meal kit deliveries on a weekly, biweekly, or monthly schedule. Customers may pause, resume, modify meal selections, or cancel their active subscription plan at any time through their account dashboard prior to the weekly cutoff date.
            </p>
            <p>
              Each customer account is limited to one active subscription plan at any given time.
            </p>
          </section>

          <section id="limitation-of-liability">
            <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">
              5. Limitation of Liability
            </h2>
            <p>
              Sufra strives to ensure accuracy in ingredient categorization, allergy warnings, and food safety standards. However, users are responsible for checking ingredient labels and dietary tags to avoid personal food allergens or intolerances.
            </p>
          </section>

          <section id="governing-law">
            <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">
              6. Governing Law
            </h2>
            <p>
              These Terms & Conditions shall be governed by and construed in accordance with the laws of the Arab Republic of Egypt. Any legal proceedings arising under these terms shall be subject to the exclusive jurisdiction of the Egyptian courts.
            </p>
          </section>

        </div>

        <div className="mt-8 text-center text-xs text-gray-500">
          Have questions about our terms? Contact our support team at{" "}
          <Link href="sufra.egypt@gmail.com" className="text-[#EC1C24] font-medium underline">
            sufra.egypt@gmail.com
          </Link>
        </div>
      </main>


    </div>
  );
}
