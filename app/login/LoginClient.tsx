"use client";

import React, { Suspense, useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

type Locale = "en" | "ar";

interface LoginClientProps {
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

function LoginFormInner({ locale = "en", dict }: LoginClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isRtl = locale === "ar";
  const prefix = isRtl ? "/ar" : "/en";
  const nextParam = getSafeNextPath(searchParams.get("next"));
  const reasonParam = searchParams.get("reason");

  // Form states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [showPhoneInput, setShowPhoneInput] = useState(false);

  // Status & Error states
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

  // Store auth token helper & role-aware redirect
  const handleAuthSuccess = (token: string, user: { fullName?: string; email?: string; role?: string }) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("sufra_token", token);
      window.dispatchEvent(new CustomEvent("sufra_auth_change", { detail: user }));
      window.dispatchEvent(new CustomEvent("sufra_cart_change"));
    }
    setSuccessMessage(`${isRtl ? "أهلاً " : "Welcome back, "} ${user.fullName || user.email}!`);

    const isAdmin = user.role === "ADMIN";
    let targetPath = prefix;
    if (isAdmin) {
      targetPath = nextParam && nextParam.startsWith("/admin") ? nextParam : "/admin";
    } else if (nextParam && !nextParam.startsWith("/admin")) {
      targetPath = nextParam;
    }

    setTimeout(() => {
      router.push(targetPath);
      router.refresh();
    }, 300);
  };

  // Standard Email/Password Login
  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email || !password) {
      setErrorMessage(isRtl ? "من فضلك ادخل الإيميل وكلمة السر." : "Please enter both email and password.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMessage(data.message || "Invalid email or password.");
      } else {
        handleAuthSuccess(data.token, data.data);
      }
    } catch (err: any) {
      setErrorMessage("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  // Google Sign-In Handler
  const handleGoogleSignIn = () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

    if (!googleClientId) {
      setErrorMessage("Google Sign-In is not configured in this environment.");
      return;
    }

    // Check if Google GIS script is loaded
    if (typeof window !== "undefined" && (window as any).google?.accounts?.id) {
      (window as any).google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response: any) => {
          if (response.credential) {
            await sendGoogleTokenToBackend(response.credential);
          }
        },
      });

      // Render button in hidden element and click the inner button to trigger Google popup
      const container = document.getElementById("google-hidden-btn");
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
      setErrorMessage("Google Identity Services script is loading. Please try again in a moment.");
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
        if (data.error === "UNVERIFIED_EMAIL_REJECTED") {
          setErrorMessage("Cannot login: The Google account email is unverified.");
        } else {
          setErrorMessage(data.message || "Google authentication failed.");
        }
      } else {
        handleAuthSuccess(data.token, data.data);
      }
    } catch (err: any) {
      setErrorMessage("Failed to authenticate with Google. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 my-6 md:my-10 font-sans flex items-center justify-center">
      {/* Outer Red Card Container */}
      <div className="w-full bg-[#EC1C24] rounded-[28px] p-6 sm:p-10 md:p-12 flex flex-col md:flex-row items-center justify-between min-h-[460px] md:min-h-[500px] shadow-sm relative overflow-hidden">

        {/* Left Side: Chef / Cooking Character Illustration */}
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

        {/* Right Side: Login Form White Box */}
        <div className="w-full md:w-[420px] bg-white rounded-2xl p-6 sm:p-8 shadow-md flex flex-col justify-center z-10">

          {/* Inactivity Notice */}
          {reasonParam === "inactivity" && !errorMessage && (
            <div className="mb-4 p-3 rounded-lg bg-[#FEF9C3] border border-[#FFEB3B] text-black text-xs font-semibold leading-relaxed">
              {isRtl
                ? "انتهت جلستك بعد 30 دقيقة من عدم النشاط. من فضلك سجّل دخولك تاني."
                : "Your session expired after 30 minutes of inactivity. Please sign in again."}
            </div>
          )}

          {/* Error & Success Alert Badges */}
          {errorMessage && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold leading-relaxed">
              {errorMessage}
            </div>
          )}
          {successMessage && (
            <div className="mb-4 p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-xs font-semibold leading-relaxed">
              {successMessage}
            </div>
          )}

          <form onSubmit={handleEmailLogin} className="w-full">
            {/* Email Input */}
            <div className="mb-3.5">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                disabled={loading}
                className="w-full px-4 py-3 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-sm font-medium text-gray-800 placeholder-gray-400 transition-colors"
                required
              />
            </div>

            {/* Password Input */}
            <div className="mb-1">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                disabled={loading}
                className="w-full px-4 py-3 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-sm font-medium text-gray-800 placeholder-gray-400 transition-colors"
                required
              />
            </div>

            {/* Forgot Password Link */}
            <div className="text-left mb-5">
              <button
                type="button"
                onClick={() => setErrorMessage("Password reset feature will be sent to your email.")}
                className="text-[11px] text-[#EC1C24] font-medium hover:underline cursor-pointer"
              >
                Forgot your password?
              </button>
            </div>

            {/* Main Login Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#FFEF43] hover:bg-[#f3df32] active:scale-[0.99] text-black font-bold text-base py-3 rounded-full transition-all duration-200 shadow-xs mb-4 cursor-pointer text-center"
            >
              {loading ? "Signing in..." : "Login"}
            </button>
          </form>

          {/* Social / Alternative Login Buttons */}
          <div className="space-y-2.5 pt-1">
            {/* Google Login Button */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full bg-white border border-gray-200 hover:bg-gray-50 active:scale-[0.99] text-gray-700 font-semibold text-xs sm:text-sm py-2.5 px-4 rounded-full flex items-center justify-center space-x-2.5 transition-all cursor-pointer shadow-2xs"
            >
              <Image src="/login/google.svg" alt="Google" width={18} height={18} />
              <span>Continue With Google</span>
            </button>

            {/* Hidden container for GIS button if needed */}
            <div id="google-hidden-btn" className="hidden"></div>

            {/* Phone Login Button */}
            {showPhoneInput ? (
              <div className="pt-2">
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Enter Phone Number (+20...)"
                  className="w-full px-4 py-2.5 rounded-full border border-gray-200 text-xs font-medium text-gray-800 focus:outline-none focus:border-[#EC1C24]"
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowPhoneInput(true)}
                disabled={loading}
                className="w-full bg-white border border-gray-200 hover:bg-gray-50 active:scale-[0.99] text-gray-700 font-semibold text-xs sm:text-sm py-2.5 px-4 rounded-full flex items-center justify-center space-x-2.5 transition-all cursor-pointer shadow-2xs"
              >
                <Image src="/login/phone.svg" alt="Phone" width={18} height={18} />
                <span>Continue With Phone</span>
              </button>
            )}
            {/* Toggle to Sign Up */}
            <div className="text-center pt-3 border-t border-gray-100">
              <span className="text-xs text-gray-500">Don't have an account? </span>
              <Link
                href={`${prefix}/signup${nextParam ? `?next=${encodeURIComponent(nextParam)}` : ""}`}
                className="text-xs font-bold text-[#EC1C24] hover:underline"
              >
                {isRtl ? "إنشئ حساب" : "Sign up"}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LoginClient(props: LoginClientProps) {
  return (
    <Suspense
      fallback={
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 my-12 flex items-center justify-center min-h-[420px]">
          <div className="w-10 h-10 border-4 border-[#EC1C24] border-t-transparent rounded-full animate-spin" />
        </main>
      }
    >
      <LoginFormInner {...props} />
    </Suspense>
  );
}
