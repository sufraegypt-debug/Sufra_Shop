"use client";

import React, { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n.shared";

export interface ComingSoonDictionary {
  title?: string;
  body?: string;
  button?: string;
  closeAriaLabel?: string;
}

interface ComingSoonModalProps {
  isOpen: boolean;
  onClose: () => void;
  locale?: Locale;
  dict?: ComingSoonDictionary;
  /** When true (e.g. from checkout routes), both X and CTA navigate to locale home. */
  redirectHomeOnClose?: boolean;
}

export default function ComingSoonModal({
  isOpen,
  onClose,
  locale = "en",
  dict,
  redirectHomeOnClose = false,
}: ComingSoonModalProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const isRtl = locale === "ar";
  const homeHref = isRtl ? "/ar" : "/en";

  const title =
    dict?.title ?? (isRtl ? "لسه مفتحناش" : "We're not open yet");
  const body =
    dict?.body ??
    (isRtl
      ? "سفرة بتجهز نفسها. الطلبات هتفتح قريب جداً، استنونا."
      : "Sufra is almost ready. Ordering opens very soon.");
  const buttonText =
    dict?.button ?? (isRtl ? "رجوع للرئيسية" : "Back to home");
  const closeAriaLabel =
    dict?.closeAriaLabel ?? (isRtl ? "إغلاق" : "Close modal");

  const handleDismiss = React.useCallback(() => {
    onClose();
    if (redirectHomeOnClose) {
      router.push(homeHref);
    }
  }, [homeHref, onClose, redirectHomeOnClose, router]);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Focus the close button on open
    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleDismiss();
        return;
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, handleDismiss]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom))]"
      onClick={handleDismiss}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="coming-soon-title"
        aria-describedby="coming-soon-body"
        dir={isRtl ? "rtl" : "ltr"}
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-md bg-[#FFEB3B] text-black rounded-2xl sm:rounded-3xl p-7 sm:p-10 shadow-2xl text-center ${
          isRtl ? "font-cairo" : "font-poppins"
        }`}
      >
        <button
          ref={closeBtnRef}
          type="button"
          onClick={handleDismiss}
          aria-label={closeAriaLabel}
          className="absolute top-4 end-4 w-9 h-9 rounded-full bg-[#EC1C24] hover:bg-[#d0161d] text-white flex items-center justify-center shadow-sm transition-transform hover:scale-105 active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-black/30"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="w-4 h-4 stroke-[2.5]"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <h2
          id="coming-soon-title"
          className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight mt-2 mb-3"
        >
          {title}
        </h2>

        <p
          id="coming-soon-body"
          className="text-sm sm:text-base font-medium text-black/85 leading-relaxed mb-7 max-w-xs mx-auto"
        >
          {body}
        </p>

        <button
          type="button"
          onClick={handleDismiss}
          className="w-full bg-[#EC1C24] hover:bg-[#d0161d] text-white font-bold text-base sm:text-lg py-3.5 px-6 rounded-full transition-all duration-200 hover:scale-[1.01] active:scale-[0.98] shadow-sm cursor-pointer focus:outline-none focus:ring-2 focus:ring-black/30"
        >
          {buttonText}
        </button>
      </div>
    </div>
  );
}
