"use client";

import React, { Suspense, useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

type Locale = "en" | "ar";

interface SignUpClientProps {
  locale?: Locale;
  dict?: Record<string, string>;
}

function getSafeNextPath(nextParam: string | null): string | null {
  if (!nextParam) return null;
  if (!nextParam.startsWith("/") || nextParam.startsWith("//") || nextParam.startsWith("/\\")) {
    return null;
  }
  return nextParam;
}

function SignUpFormInner({ locale = "en", dict }: SignUpClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isRtl = locale === "ar";
  const prefix = isRtl ? "/ar" : "/en";
  const nextParam = getSafeNextPath(searchParams.get("next"));

  // Wizard Step: "FORM" -> "VERIFY_CODE"
  const [step, setStep] = useState<"FORM" | "VERIFY_CODE">("FORM");

  // Registration Form States
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Verification Code State
  const [code, setCode] = useState("");
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  // Status & Alert States
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Load Google Identity Services SDK dynamically
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    document.body.appendChild(script);

    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);

  // Cooldown countdown timer effect
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const interval = setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldownSeconds]);

  // Auth Success Helper
  const handleAuthSuccess = (token: string, user: any, isGoogle: boolean = false) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("sufra_token", token);
      window.dispatchEvent(new CustomEvent("sufra_auth_change", { detail: user }));
      window.dispatchEvent(new CustomEvent("sufra_cart_change"));
    }

    const postAuthTarget = nextParam && !nextParam.startsWith("/admin") ? nextParam : prefix;

    if (isGoogle) {
      setSuccessMessage(`${isRtl ? "منور سفرة" : "Welcome to Sufra,"} ${user.fullName || user.email}!`);
      setTimeout(() => {
        router.push(postAuthTarget);
      }, 400);
    } else {
      // Transition to Email Verification Code Screen
      setStep("VERIFY_CODE");
      setSuccessMessage(
        `Account created successfully! We sent a 6-digit verification code to ${user.email}.`
      );
    }
  };

  // 1. Submit Registration Form
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!fullName || !email || !password || !confirmPassword) {
      setErrorMessage("Please fill in all required fields.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match. Please check and try again.");
      return;
    }

    if (password.length < 6) {
      setErrorMessage("Password must be at least 6 characters long.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          phone: phone.trim() || undefined,
          password,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        if (data.error === "EMAIL_EXISTS") {
          setErrorMessage(
            "An account with this email address already exists. Please log in instead."
          );
        } else {
          setErrorMessage(data.message || "Failed to create account.");
        }
      } else {
        handleAuthSuccess(data.token, data.user, false);
      }

    } finally {
      setLoading(false);
    }
  };

  // 2. Submit Verification Code
  const handleConfirmCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!code || code.trim().length !== 6) {
      setErrorMessage("Please enter the complete 6-digit code.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/v1/auth/verify-email/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          code: code.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMessage(data.message || "Invalid or expired verification code.");
      } else {
        setSuccessMessage("Email verified successfully! Welcome to Sufra.");
        const postAuthTarget = nextParam && !nextParam.startsWith("/admin") ? nextParam : prefix;
        setTimeout(() => {
          router.push(postAuthTarget);
        }, 1000);
      }
    } catch (err: any) {
      setErrorMessage("Network error verifying code.");
    } finally {
      setLoading(false);
    }
  };

  // 3. Resend Verification Code
  const handleResendCode = async () => {
    if (cooldownSeconds > 0) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      const res = await fetch("/api/v1/auth/verify-email/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        if (data.error === "COOLDOWN_ACTIVE") {
          const secs = data.remainingSeconds || 60;
          setCooldownSeconds(secs);
          setErrorMessage(`Please wait ${secs} seconds before requesting a new code.`);
        } else {
          setErrorMessage(data.message || "Failed to resend verification code.");
        }
      } else {
        setCooldownSeconds(60);
        setSuccessMessage("A new 6-digit verification code has been sent to your email.");
      }
    } catch (err) {
      setErrorMessage("Error requesting verification code.");
    } finally {
      setLoading(false);
    }
  };

  // 4. Google Sign-Up Handler
  const handleGoogleSignUp = () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

    if (!googleClientId) {
      setErrorMessage("Google Sign-In is not configured in this environment.");
      return;
    }

    if (typeof window !== "undefined" && (window as any).google?.accounts?.id) {
      (window as any).google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response: any) => {
          if (response.credential) {
            await sendGoogleTokenToBackend(response.credential);
          }
        },
      });

      const container = document.getElementById("google-hidden-signup-btn");
      if (container) {
        (window as any).google.accounts.id.renderButton(container, {
          theme: "outline",
          size: "large",
        });
        const btn = container.querySelector("div[role=button]") as HTMLElement | null;
        if (btn) {
          btn.click();
          return;
        }
      }

      (window as any).google.accounts.id.prompt();
    } else {
      setErrorMessage("Google Identity Services script is loading. Please try again.");
    }
  };

  const sendGoogleTokenToBackend = async (idToken: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMessage(data.message || "Google registration failed.");
      } else {
        // Google auth pre-verifies email -> bypass verification code step
        handleAuthSuccess(data.token, data.data, true);
      }
    } catch (err: any) {
      setErrorMessage("Failed to authenticate with Google. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 my-6 md:my-10 font-sans flex items-center justify-center">
      {/* Outer Red Card Container (Identical to Login) */}
      <div className="w-full bg-[#EC1C24] rounded-[28px] p-6 sm:p-10 md:p-12 flex flex-col md:flex-row items-center justify-between min-h-[460px] md:min-h-[500px] shadow-sm relative overflow-hidden">
        {/* Left Side: Chef Illustration */}
        <div className="w-full md:w-1/2 flex items-center justify-center mb-8 md:mb-0 relative">
          <div className="relative w-72 sm:w-96 md:w-[420px] h-64 sm:h-80 md:h-[380px]">
            <Image
              src="/login/Person.svg"
              alt="Chef Illustration"
              fill
              priority
              className="object-contain object-center scale-105 md:scale-110"
            />
          </div>
        </div>

        {/* Right Side: Sign Up White Box */}
        <div className="w-full md:w-[420px] bg-white rounded-2xl p-6 sm:p-8 shadow-md flex flex-col justify-center z-10">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#111111] mb-1">
            {step === "FORM" ? "Create Your Account" : "Verify Email"}
          </h2>
          <p className="text-xs text-gray-500 mb-4">
            {step === "FORM"
              ? "Join Sufra to order fresh Egyptian meal kits"
              : `Enter the 6-digit code sent to ${email}`}
          </p>

          {/* Alert Messages */}
          {errorMessage && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold leading-relaxed">
              {errorMessage}
            </div>
          )}
          {successMessage && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold leading-relaxed">
              {successMessage}
            </div>
          )}

          {/* STEP 1: REGISTRATION FORM */}
          {step === "FORM" && (
            <>
              <form onSubmit={handleRegister} className="w-full space-y-3">
                {/* Full Name Input */}
                <div>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Full Name *"
                    disabled={loading}
                    className="w-full px-4 py-2.5 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-xs sm:text-sm font-medium text-gray-800 placeholder-gray-400 transition-colors"
                    required
                  />
                </div>

                {/* Email Input */}
                <div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email Address *"
                    disabled={loading}
                    className="w-full px-4 py-2.5 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-xs sm:text-sm font-medium text-gray-800 placeholder-gray-400 transition-colors"
                    required
                  />
                </div>

                {/* Phone Input (Optional) */}
                <div>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone Number (Optional)"
                    disabled={loading}
                    className="w-full px-4 py-2.5 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-xs sm:text-sm font-medium text-gray-800 placeholder-gray-400 transition-colors"
                  />
                </div>

                {/* Password Input */}
                <div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (min. 6 characters) *"
                    disabled={loading}
                    className="w-full px-4 py-2.5 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-xs sm:text-sm font-medium text-gray-800 placeholder-gray-400 transition-colors"
                    required
                  />
                </div>

                {/* Confirm Password Input */}
                <div>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm Password *"
                    disabled={loading}
                    className="w-full px-4 py-2.5 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-xs sm:text-sm font-medium text-gray-800 placeholder-gray-400 transition-colors"
                    required
                  />
                </div>

                {/* Submit Sign Up Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#FFEF43] hover:bg-[#f3df32] active:scale-[0.99] text-black font-bold text-sm py-3 rounded-full transition-all duration-200 shadow-xs cursor-pointer text-center mt-2"
                >
                  {loading ? "Creating Account..." : "Sign Up"}
                </button>
              </form>

              {/* Social / Google Sign-Up */}
              <div className="pt-3 border-t border-gray-100 mt-4 space-y-2">
                <button
                  type="button"
                  onClick={handleGoogleSignUp}
                  disabled={loading}
                  className="w-full bg-white border border-gray-200 hover:bg-gray-50 active:scale-[0.99] text-gray-700 font-semibold text-xs sm:text-sm py-2.5 px-4 rounded-full flex items-center justify-center space-x-2.5 transition-all cursor-pointer shadow-2xs"
                >
                  <Image src="/login/google.svg" alt="Google" width={18} height={18} />
                  <span>Sign up with Google</span>
                </button>
                <div id="google-hidden-signup-btn" className="hidden"></div>
              </div>

              {/* Toggle to Login */}
              <div className="text-center pt-3">
                <span className="text-xs text-gray-500">{isRtl ? "عندك حساب فعلا?" : "Already have an account?"} </span>
                <Link
                  href={`${prefix}/login${nextParam ? `?next=${encodeURIComponent(nextParam)}` : ""}`}
                  className="text-xs font-bold text-[#EC1C24] hover:underline"
                >
                  {isRtl ? "سجّل دخول" : "Log in"}
                </Link>
              </div>
            </>
          )}

          {/* STEP 2: 6-DIGIT EMAIL VERIFICATION CODE SCREEN */}
          {step === "VERIFY_CODE" && (
            <form onSubmit={handleConfirmCode} className="w-full space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1.5 text-center">
                  6-Digit Verification Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="• • • • • •"
                  disabled={loading}
                  autoFocus
                  className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:outline-none focus:border-[#EC1C24] text-center font-mono text-2xl font-bold tracking-[8px] text-gray-900 transition-colors"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading || code.trim().length !== 6}
                className="w-full bg-[#EC1C24] hover:bg-[#d0161d] active:scale-[0.99] text-white font-bold text-sm py-3 rounded-full transition-all duration-200 shadow-xs cursor-pointer text-center disabled:opacity-50"
              >
                {loading ? "Verifying Code..." : "Verify & Activate Account"}
              </button>

              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => setStep("FORM")}
                  className="text-gray-500 hover:text-gray-800 hover:underline"
                >
                  ← Back to Sign Up
                </button>

                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={loading || cooldownSeconds > 0}
                  className="text-[#EC1C24] font-semibold hover:underline disabled:opacity-50 cursor-pointer"
                >
                  {cooldownSeconds > 0 ? `Resend code in ${cooldownSeconds}s` : "Resend Code"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}

export default function SignUpClient(props: SignUpClientProps) {
  return (
    <Suspense
      fallback={
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 my-12 flex items-center justify-center min-h-[420px]">
          <div className="w-10 h-10 border-4 border-[#EC1C24] border-t-transparent rounded-full animate-spin" />
        </main>
      }
    >
      <SignUpFormInner {...props} />
    </Suspense>
  );
}
