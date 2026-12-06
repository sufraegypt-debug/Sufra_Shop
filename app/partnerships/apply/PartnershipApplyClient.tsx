"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { trackEvent } from "@/lib/analytics/trackEvent";

interface PartnershipType {
  id: string;
  key: string;
  name: string;
  description: string;
}

const FALLBACK_TYPES: PartnershipType[] = [
  {
    id: "1",
    key: "EMPLOYEE_PERKS",
    name: "Employee Perks (B2B)",
    description: "Provide premium custom meal kits to your corporate team directly or as employee perks.",
  },
  {
    id: "2",
    key: "STUDENT_HOUSING_UNIVERSITIES",
    name: "Student Housing & Universities",
    description: "Supply high-quality ready-to-cook meal kits directly to student housing and campuses.",
  },
  {
    id: "3",
    key: "HOSPITALITY_HOTELS",
    name: "Hospitality & Hotels",
    description: "Offer authentic Egyptian meal kits to hotel guests and serviced apartment residents.",
  },
  {
    id: "4",
    key: "RETAIL_SUPERMARKETS",
    name: "Retail & Supermarkets",
    description: "Stock Sufra meal kit boxes on supermarket shelves and retail distribution chains.",
  },
];

export default function PartnershipApplyClient() {
  const pathname = usePathname() || "/en/partnerships/apply";
  const prefix = pathname.startsWith("/ar") ? "/ar" : "/en";
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [types, setTypes] = useState<PartnershipType[]>(FALLBACK_TYPES);

  // Form State
  const [formData, setFormData] = useState({
    organizationName: "",
    industry: "",
    organizationSize: "",
    organizationWebsite: "",
    contactName: "",
    jobTitle: "",
    email: "",
    phone: "",
    partnershipTypeKey: "EMPLOYEE_PERKS",
    message: "",
  });

  // UI state
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Load Partnership Types from API
  useEffect(() => {
    async function loadTypes() {
      try {
        const res = await fetch("/api/v1/partnership-types");
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          setTypes(json.data);
          setFormData((prev) => ({
            ...prev,
            partnershipTypeKey: json.data[0].key,
          }));
        }
      } catch (err) {
        console.error("Failed to load partnership types:", err);
      }
    }
    loadTypes();
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  // Step 1 Validation
  const validateStep1 = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.organizationName.trim()) {
      newErrors.organizationName = "Company / Organization name is required";
    }
    if (!formData.industry) {
      newErrors.industry = "Please select an industry";
    }
    if (!formData.organizationSize) {
      newErrors.organizationSize = "Please select company size";
    }
    if (formData.organizationWebsite.trim() && !/^https?:\/\/.+/i.test(formData.organizationWebsite.trim()) && !/^www\..+/i.test(formData.organizationWebsite.trim())) {
      newErrors.organizationWebsite = "Please enter a valid website URL (e.g. www.acme.com)";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Step 2 Validation
  const validateStep2 = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.contactName.trim()) {
      newErrors.contactName = "Full name is required";
    }
    if (!formData.jobTitle.trim()) {
      newErrors.jobTitle = "Job title is required";
    }
    if (!formData.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = "Please enter a valid email address";
    }
    if (!formData.phone.trim() || formData.phone.trim().length < 6) {
      newErrors.phone = "Please enter a valid phone number";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle Next Buttons
  const handleNextStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateStep1()) {
      setStep(2);
      window.scrollTo({ top: 120, behavior: "smooth" });
    }
  };

  const handleNextStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateStep2()) {
      setStep(3);
      window.scrollTo({ top: 120, behavior: "smooth" });
    }
  };

  // Handle Final Submission to Backend API
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    if (isSubmitting) return;

    if (!validateStep1()) {
      setStep(1);
      return;
    }
    if (!validateStep2()) {
      setStep(2);
      return;
    }

    try {
      setIsSubmitting(true);

      let formattedWebsite = formData.organizationWebsite.trim();
      if (formattedWebsite && !/^https?:\/\//i.test(formattedWebsite)) {
        formattedWebsite = `https://${formattedWebsite}`;
      }

      const res = await fetch("/api/v1/partnership-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partnershipTypeKey: formData.partnershipTypeKey,
          organizationName: formData.organizationName.trim(),
          industry: formData.industry,
          organizationSize: formData.organizationSize,
          organizationWebsite: formattedWebsite || null,
          contactName: formData.contactName.trim(),
          jobTitle: formData.jobTitle.trim(),
          email: formData.email.trim(),
          phone: formData.phone.trim(),
          message: formData.message.trim() || null,
        }),
      });

      const json = await res.json();

      if (res.ok && json.success) {
        trackEvent({
          name: "partnership_submitted",
          params: { partnershipTypeKey: formData.partnershipTypeKey },
        });
        setIsSubmitted(true);
        window.scrollTo({ top: 120, behavior: "smooth" });
      } else {
        setApiError(json.message || "Failed to submit partnership request. Please try again.");
      }
    } catch (err: any) {
      console.error("Submission error:", err);
      setApiError("Network error. Please check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex-1 w-full pb-20">
      {/* 2. TOP HERO SECTION */}
      <section className="w-full bg-[#ED1C24] rounded-b-[36px] sm:rounded-b-[48px] pt-10 pb-28 px-6 relative overflow-hidden">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8 text-white">
          <div className="max-w-xl text-left">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight leading-tight mb-4">
              Partnering up with Sufra
            </h1>
            <p className="text-sm sm:text-base text-white/95 font-medium leading-relaxed">
              Thank you for your interest in entering into a partnership with Sufra. Complete the fields below to submit your inquiry. Our team will reach out shortly!
            </p>
          </div>

          <div className="relative w-64 sm:w-72 md:w-80 h-36 flex items-center justify-center">
            <Image
              src="/partnerships/اكلتك علي مزاجك.svg"
              alt="اكلتك علي مزاجك"
              width={300}
              height={160}
              priority
            />
          </div>
        </div>
      </section>

      {/* 3. FORM CARD OVERLAPPING THE HERO */}
      <div className="relative -mt-20 sm:-mt-24 z-20 max-w-2xl mx-auto px-4">
        <div className="bg-white border border-gray-200/90 rounded-3xl p-6 sm:p-10 shadow-lg">
          <h2 className="text-2xl sm:text-3xl font-semibold text-[#ED1C24] mb-8 text-left">
            Partnership Application
          </h2>

          {isSubmitted ? (
            <div className="text-center py-10 px-4">
              <div className="w-16 h-16 bg-red-100 text-[#ED1C24] rounded-full flex items-center justify-center mx-auto mb-5 shadow-xs">
                <svg className="w-8 h-8 stroke-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-2">Application Submitted!</h3>
              <p className="text-sm text-gray-600 font-medium max-w-md mx-auto mb-8 leading-relaxed">
                Thank you for your interest in partnering with Sufra. Our partnership team will review your application and reach out shortly.
              </p>
              <Link
                href={`${prefix}/partnerships`}
                className="inline-block bg-[#ED1C24] text-white font-semibold text-sm px-8 py-3 rounded-full hover:bg-[#d0161d] transition-colors"
              >
                Return to Partnerships
              </Link>
            </div>
          ) : (
            <>
              {/* 3-STEP WIZARD INDICATOR */}
              <div className="flex items-center justify-between mb-8 pb-4 border-b border-gray-100">
                <div className="flex items-center space-x-2">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                      step === 1 ? "bg-[#ED1C24] text-white" : step > 1 ? "bg-gray-800 text-white" : "bg-gray-200 text-gray-500"
                    }`}
                  >
                    {step > 1 ? "✓" : "1"}
                  </div>
                  <div className="text-left">
                    <span className={`text-xs font-bold block leading-tight ${step >= 1 ? "text-[#ED1C24]" : "text-gray-400"}`}>
                      Company Information
                    </span>
                  </div>
                </div>

                <div className="h-[2px] bg-gray-200 flex-1 mx-3" />

                <div className="flex items-center space-x-2">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                      step === 2 ? "bg-[#ED1C24] text-white" : step > 2 ? "bg-gray-800 text-white" : "bg-gray-200 text-gray-500"
                    }`}
                  >
                    {step > 2 ? "✓" : "2"}
                  </div>
                  <div className="text-left">
                    <span className={`text-xs font-bold block leading-tight ${step >= 2 ? "text-[#ED1C24]" : "text-gray-400"}`}>
                      Primary Contact
                    </span>
                  </div>
                </div>

                <div className="h-[2px] bg-gray-200 flex-1 mx-3" />

                <div className="flex items-center space-x-2">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                      step === 3 ? "bg-[#ED1C24] text-white" : "bg-gray-200 text-gray-500"
                    }`}
                  >
                    3
                  </div>
                  <div className="text-left">
                    <span className={`text-xs font-bold block leading-tight ${step === 3 ? "text-[#ED1C24]" : "text-gray-400"}`}>
                      Partnership Type
                    </span>
                  </div>
                </div>
              </div>

              {apiError && (
                <div className="mb-6 p-3 rounded-xl bg-red-50 border border-[#ED1C24] text-[#ED1C24] text-xs font-bold text-center">
                  {apiError}
                </div>
              )}

              {/* STEP 1 */}
              {step === 1 && (
                <form onSubmit={handleNextStep1} className="space-y-5 text-left">
                  <h3 className="text-lg font-bold text-gray-900 mb-4">1. Company Information</h3>

                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1.5">
                      Company / Organization Name <span className="text-[#ED1C24]">*</span>
                    </label>
                    <input
                      type="text"
                      name="organizationName"
                      value={formData.organizationName}
                      onChange={handleChange}
                      placeholder="e.g. Acme Corporation"
                      className={`w-full bg-white border ${
                        errors.organizationName ? "border-red-500" : "border-gray-200"
                      } rounded-xl px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#ED1C24] transition-colors`}
                    />
                    {errors.organizationName && (
                      <p className="text-[11px] text-red-500 font-semibold mt-1">{errors.organizationName}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1.5">
                      Industry <span className="text-[#ED1C24]">*</span>
                    </label>
                    <div className="relative">
                      <select
                        name="industry"
                        value={formData.industry}
                        onChange={handleChange}
                        className={`w-full appearance-none bg-white border ${
                          errors.industry ? "border-red-500" : "border-gray-200"
                        } rounded-xl px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-[#ED1C24] cursor-pointer transition-colors`}
                      >
                        <option value="">Select industry...</option>
                        <option value="Corporate & Enterprise">Corporate & Enterprise</option>
                        <option value="Technology">Technology</option>
                        <option value="Retail & Supermarket">Retail & Supermarket</option>
                        <option value="Education & University">Education & University</option>
                        <option value="Hospitality & Tourism">Hospitality & Tourism</option>
                        <option value="Real Estate & Compounds">Real Estate & Compounds</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    {errors.industry && (
                      <p className="text-[11px] text-red-500 font-semibold mt-1">{errors.industry}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1.5">
                      Company Size <span className="text-[#ED1C24]">*</span>
                    </label>
                    <div className="relative">
                      <select
                        name="organizationSize"
                        value={formData.organizationSize}
                        onChange={handleChange}
                        className={`w-full appearance-none bg-white border ${
                          errors.organizationSize ? "border-red-500" : "border-gray-200"
                        } rounded-xl px-4 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-[#ED1C24] cursor-pointer transition-colors`}
                      >
                        <option value="">Select scale...</option>
                        <option value="1 - 10 employees">1 - 10 employees</option>
                        <option value="11 - 50 employees">11 - 50 employees</option>
                        <option value="51 - 200 employees">51 - 200 employees</option>
                        <option value="201 - 500 employees">201 - 500 employees</option>
                        <option value="500+ employees">500+ employees</option>
                      </select>
                    </div>
                    {errors.organizationSize && (
                      <p className="text-[11px] text-red-500 font-semibold mt-1">{errors.organizationSize}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1.5">
                      Company Website
                    </label>
                    <input
                      type="text"
                      name="organizationWebsite"
                      value={formData.organizationWebsite}
                      onChange={handleChange}
                      placeholder="e.g. www.acme.com"
                      className={`w-full bg-white border ${
                        errors.organizationWebsite ? "border-red-500" : "border-gray-200"
                      } rounded-xl px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#ED1C24] transition-colors`}
                    />
                    {errors.organizationWebsite && (
                      <p className="text-[11px] text-red-500 font-semibold mt-1">{errors.organizationWebsite}</p>
                    )}
                  </div>

                  <div className="flex justify-end pt-6">
                    <button
                      type="submit"
                      className="bg-[#FFEF43] hover:bg-[#ffe710] text-black font-extrabold text-sm px-8 py-2.5 rounded-full shadow-xs transition-transform active:scale-95 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 2 */}
              {step === 2 && (
                <form onSubmit={handleNextStep2} className="space-y-5 text-left">
                  <h3 className="text-lg font-bold text-gray-900 mb-4">2. Primary Contact</h3>

                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1.5">
                      Full Name <span className="text-[#ED1C24]">*</span>
                    </label>
                    <input
                      type="text"
                      name="contactName"
                      value={formData.contactName}
                      onChange={handleChange}
                      placeholder="e.g. Sarah Jenkins"
                      className={`w-full bg-white border ${
                        errors.contactName ? "border-red-500" : "border-gray-200"
                      } rounded-xl px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#ED1C24] transition-colors`}
                    />
                    {errors.contactName && (
                      <p className="text-[11px] text-red-500 font-semibold mt-1">{errors.contactName}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1.5">
                      Job Title <span className="text-[#ED1C24]">*</span>
                    </label>
                    <input
                      type="text"
                      name="jobTitle"
                      value={formData.jobTitle}
                      onChange={handleChange}
                      placeholder="e.g. Partnership Manager"
                      className={`w-full bg-white border ${
                        errors.jobTitle ? "border-red-500" : "border-gray-200"
                      } rounded-xl px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#ED1C24] transition-colors`}
                    />
                    {errors.jobTitle && (
                      <p className="text-[11px] text-red-500 font-semibold mt-1">{errors.jobTitle}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1.5">
                      Email Address <span className="text-[#ED1C24]">*</span>
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="sarah@acme.com"
                      className={`w-full bg-white border ${
                        errors.email ? "border-red-500" : "border-gray-200"
                      } rounded-xl px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#ED1C24] transition-colors`}
                    />
                    {errors.email && (
                      <p className="text-[11px] text-red-500 font-semibold mt-1">{errors.email}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1.5">
                      Phone Number <span className="text-[#ED1C24]">*</span>
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="+20 100 123 4567"
                      className={`w-full bg-white border ${
                        errors.phone ? "border-red-500" : "border-gray-200"
                      } rounded-xl px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#ED1C24] transition-colors`}
                    />
                    {errors.phone && (
                      <p className="text-[11px] text-red-500 font-semibold mt-1">{errors.phone}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-6">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 font-bold text-sm px-7 py-2.5 rounded-full transition-colors cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      className="bg-[#FFEF43] hover:bg-[#ffe710] text-black font-extrabold text-sm px-8 py-2.5 rounded-full shadow-xs transition-transform active:scale-95 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 3 */}
              {step === 3 && (
                <form onSubmit={handleSubmit} className="space-y-6 text-left">
                  <h3 className="text-lg font-bold text-gray-900 mb-4">3. Select Partnership Type</h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {types.map((type) => {
                      const isSelected = formData.partnershipTypeKey === type.key;
                      return (
                        <div
                          key={type.id}
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              partnershipTypeKey: type.key,
                            }))
                          }
                          className={`p-4 rounded-2xl border cursor-pointer transition-all duration-200 flex flex-col justify-between ${
                            isSelected
                              ? "bg-[#ED1C24] text-white border-[#ED1C24] shadow-md"
                              : "bg-white text-gray-900 border-gray-200 hover:border-gray-300"
                          }`}
                        >
                          <div className="flex items-start space-x-3 mb-2">
                            <div
                              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                isSelected ? "bg-white/20 text-white" : "bg-gray-100 text-gray-700"
                              }`}
                            >
                              <svg className="w-4 h-4 fill-current" viewBox="0 0 20 20">
                                <path d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a1 1 0 110 2h-3a1 1 0 01-1-1v-2a1 1 0 00-1-1H9a1 1 0 00-1 1v2a1 1 0 01-1 1H4a1 1 0 110-2V4z" />
                              </svg>
                            </div>
                            <div>
                              <h4 className="font-extrabold text-sm leading-snug">{type.name}</h4>
                            </div>
                          </div>
                          <p
                            className={`text-xs font-normal leading-relaxed ${
                              isSelected ? "text-white/90" : "text-gray-500"
                            }`}
                          >
                            {type.description}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-2">
                    <label className="block text-xs font-bold text-gray-800 mb-1.5">
                      Tell us about your partnership goals
                    </label>
                    <textarea
                      name="message"
                      value={formData.message}
                      onChange={handleChange}
                      rows={4}
                      placeholder="Share what you hope to achieve with Sufra, potential starting dates, and any special requests."
                      className="w-full bg-white border border-gray-200 rounded-xl p-3.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#ED1C24] transition-colors"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-6">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      disabled={isSubmitting}
                      className="border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 font-bold text-sm px-7 py-2.5 rounded-full transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Back
                    </button>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="bg-[#FFEF43] hover:bg-[#ffe710] text-black font-extrabold text-sm px-8 py-2.5 rounded-full shadow-xs transition-transform active:scale-95 cursor-pointer disabled:opacity-60 flex items-center space-x-2"
                    >
                      {isSubmitting ? (
                        <>
                          <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <span>Submit Application</span>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
