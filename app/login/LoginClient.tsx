"use client";

import React, { Suspense, useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { isAdminRole } from "@/lib/admin/roles";

type Locale = "en" | "ar";

interface LoginClientProps {
  locale?: Locale;
  dict?: Record<string, string>;
}

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: { theme?: string; size?: string; width?: number; text?: string; shape?: string; locale?: string }
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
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

  const t = {
    emailPlaceholder: dict?.emailPlaceholder ?? (isRtl ? "الإيميل" : "Email"),
    passwordPlaceholder: dict?.passwordPlaceholder ?? (isRtl ? "كلمة السر" : "Password"),
    forgotPassword: dict?.forgotPassword ?? (isRtl ? "نسيت كلمة السر؟" : "Forgot your password?"),
    signIn: dict?.signIn ?? (isRtl ? "تسجيل الدخول" : "Login"),
    loading: dict?.loading ?? (isRtl ? "بنسجّل دخولك..." : "Signing in..."),
    google: dict?.google ?? (isRtl ? "تابع بجوجل" : "Continue With Google"),
    phoneCta: dict?.phoneCta ?? (isRtl ? "تابع برقم التليفون" : "Continue With Phone"),
    phonePlaceholder: dict?.phonePlaceholder ?? (isRtl ? "ادخل رقم التليفون (+20...)" : "Enter Phone Number (+20...)"),
    noAccount: dict?.noAccount ?? (isRtl ? "معندكش حساب؟" : "Don't have an account?"),
    signUp: dict?.signUp ?? (isRtl ? "اعمل حساب" : "Sign up"),
    error: dict?.error ?? (isRtl ? "الإيميل أو كلمة السر غلط." : "Invalid email or password."),
    missingFields: dict?.missingFields ?? (isRtl ? "من فضلك ادخل الإيميل وكلمة السر." : "Please enter both email and password."),
    networkError: dict?.networkError ?? (isRtl ? "خطأ في الشبكة. تأكد من الاتصال وحاول تاني." : "Network error. Please check your connection and try again."),
    googleUnverified: dict?.googleUnverified ?? (isRtl ? "مقدرناش نسجّل الدخول: إيميل جوجل مش متأكد." : "Cannot login: The Google account email is unverified."),
    googleFailed: dict?.googleFailed ?? (isRtl ? "فشل تسجيل الدخول بجوجل." : "Google authentication failed."),
    googleNotConfigured: dict?.googleNotConfigured ?? (isRtl ? "تسجيل الدخول بجوجل غير مفعّل في البيئة دي." : "Google Sign-In is not configured in this environment."),
    inactivityNotice: dict?.inactivityNotice ?? (isRtl ? "انتهت جلستك بعد 30 دقيقة من عدم النشاط. من فضلك سجّل دخولك تاني." : "Your session expired after 30 minutes of inactivity. Please sign in again."),
    resetTitle: dict?.resetTitle ?? (isRtl ? "استرجاع كلمة السر" : "Reset your password"),
    resetSubtitle: dict?.resetSubtitle ?? (isRtl ? "ادخل إيميلك وهنبعتلك كود من 6 أرقام." : "Enter your email to receive a 6-digit reset code."),
    resetEmailBtn: dict?.resetEmailBtn ?? (isRtl ? "ابعت كود الاسترجاع" : "Send reset code"),
    resetSending: dict?.resetSending ?? (isRtl ? "بنبعت الكود..." : "Sending code..."),
    resetCodePlaceholder: dict?.resetCodePlaceholder ?? (isRtl ? "كود من 6 أرقام" : "6-digit code"),
    resetNewPasswordPlaceholder: dict?.resetNewPasswordPlaceholder ?? (isRtl ? "كلمة سر جديدة (6 حروف على الأقل)" : "New password (min. 6 chars)"),
    resetConfirmBtn: dict?.resetConfirmBtn ?? (isRtl ? "غيّر كلمة السر" : "Reset password"),
    resetBackBtn: dict?.resetBackBtn ?? (isRtl ? "رجوع لتسجيل الدخول" : "Back to login"),
    resetSentMsg: dict?.resetSentMsg ?? (isRtl ? "لو عندك حساب بالإيميل ده، بعتنالك كود الاسترجاع." : "If an account exists with that email, a reset code has been sent."),
    resetSuccessMsg: dict?.resetSuccessMsg ?? (isRtl ? "اتغيّرت كلمة السر بنجاح! تقدر تسجل دخولك دلوقتي." : "Password reset! You can now log in with your new password."),
  };

  // Mode: "LOGIN" | "RESET_REQUEST" | "RESET_CONFIRM"
  const [mode, setMode] = useState<"LOGIN" | "RESET_REQUEST" | "RESET_CONFIRM">("LOGIN");

  // Form states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [needsTotp, setNeedsTotp] = useState(false);
  const [phone, setPhone] = useState("");
  const [showPhoneInput, setShowPhoneInput] = useState(false);

  // Password reset states
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // Status & Error states
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [gsiReady, setGsiReady] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);

  // Store auth token helper & role-aware redirect
  const handleAuthSuccess = useCallback(
    (token: string, user: { fullName?: string; email?: string; role?: string }) => {
      if (typeof window !== "undefined") {
        localStorage.setItem("sufra_token", token);
        window.dispatchEvent(new CustomEvent("sufra_auth_change", { detail: user }));
        window.dispatchEvent(new CustomEvent("sufra_cart_change"));
      }
      setSuccessMessage(`${isRtl ? "أهلاً " : "Welcome back, "} ${user.fullName || user.email}!`);

      const isAdmin = isAdminRole(user.role);
      let targetPath = prefix;
      if (isAdmin) {
        targetPath = nextParam && nextParam.startsWith("/admin") ? nextParam : "/admin";
      } else if (nextParam && !nextParam.startsWith("/admin")) {
        targetPath = nextParam;
      }

      window.setTimeout(() => {
        router.push(targetPath);
        router.refresh();
      }, 300);
    },
    [isRtl, nextParam, prefix, router]
  );

  const sendGoogleTokenToBackend = useCallback(
    async (idToken: string) => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const res = await fetch("/api/v1/auth/google", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        });

        const data = await res.json();

        if (!res.ok || !data.success) {
          if (data.error === "UNVERIFIED_EMAIL_REJECTED") {
            setErrorMessage(t.googleUnverified);
          } else {
            setErrorMessage(data.message || t.googleFailed);
          }
        } else {
          handleAuthSuccess(data.token, data.data);
        }
      } catch {
        setErrorMessage(t.googleFailed);
      } finally {
        setLoading(false);
      }
    },
    [handleAuthSuccess, t.googleFailed, t.googleUnverified]
  );

  // Load Google Identity Services SDK and render visible GSI button (iOS Safari compatible)
  useEffect(() => {
    const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!googleClientId) return;

    const initGoogleButton = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response: GoogleCredentialResponse) => {
          if (response.credential) {
            await sendGoogleTokenToBackend(response.credential);
          }
        },
      });
      googleBtnRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: "outline",
        size: "large",
        shape: "pill",
        width: Math.min(googleBtnRef.current.offsetWidth || 340, 400),
        locale,
      });
      setGsiReady(true);
    };

    if (window.google?.accounts?.id) {
      initGoogleButton();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existingScript) {
      existingScript.addEventListener("load", initGoogleButton);
      return () => existingScript.removeEventListener("load", initGoogleButton);
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.addEventListener("load", initGoogleButton);
    document.body.appendChild(script);

    return () => {
      script.removeEventListener("load", initGoogleButton);
    };
  }, [locale, mode, sendGoogleTokenToBackend]);

  // Standard Email/Password Login
  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email || !password) {
      setErrorMessage(t.missingFields);
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          ...(needsTotp && totpCode.trim() ? { totpCode: totpCode.trim() } : {}),
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        if (data.error === "TOTP_REQUIRED") {
          setNeedsTotp(true);
          setErrorMessage(
            isRtl
              ? "أدخل رمز التحقق الثنائي المكوّن من 6 أرقام."
              : "Enter your 6-digit two-factor authentication code."
          );
        } else {
          setErrorMessage(data.message || t.error);
        }
      } else {
        handleAuthSuccess(data.token, data.data);
      }
    } catch {
      setErrorMessage(t.networkError);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    if (!email.trim()) {
      setErrorMessage(t.missingFields);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/password-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), locale }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (data.error === "EMAIL_DELIVERY_FAILED") {
          setErrorMessage(
            isRtl
              ? "تعذر إرسال كود الاسترجاع حالياً. حاول تاني بعد شوية."
              : "Could not deliver the reset code email right now. Please try again shortly."
          );
        } else {
          setErrorMessage(data.message || t.networkError);
        }
      } else {
        setSuccessMessage(t.resetSentMsg);
        setMode("RESET_CONFIRM");
      }
    } catch {
      setErrorMessage(t.networkError);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/password-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          code: resetCode.trim(),
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data.message || t.error);
      } else {
        setSuccessMessage(t.resetSuccessMsg);
        setResetCode("");
        setNewPassword("");
        setPassword("");
        setMode("LOGIN");
      }
    } catch {
      setErrorMessage(t.networkError);
    } finally {
      setLoading(false);
    }
  };

  const googleConfigured = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 my-6 md:my-10 flex items-center justify-center">
      {/* Outer Red Card Container */}
      <div className="w-full bg-[#EC1C24] rounded-[28px] p-6 sm:p-10 md:p-12 flex flex-col md:flex-row items-center justify-between min-h-[460px] md:min-h-[500px] shadow-sm relative overflow-hidden">

        {/* Left Side: Chef / Cooking Character Illustration */}
        <div className="w-full md:w-1/2 flex items-center justify-center mb-8 md:mb-0 relative">
          <div className="relative w-72 sm:w-96 md:w-[420px] h-64 sm:h-80 md:h-[380px]">
            <Image
              src="/login/Person.svg"
              alt={isRtl ? "رسم توضيحي لشيف سفرة" : "Chef Illustration"}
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
              {t.inactivityNotice}
            </div>
          )}

          {/* Error & Success Alert Badges */}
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

          {mode === "LOGIN" && (
            <>
              <form onSubmit={handleEmailLogin} className="w-full">
                {/* Email Input */}
                <div className="mb-3.5">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.emailPlaceholder}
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
                    placeholder={t.passwordPlaceholder}
                    disabled={loading}
                    className="w-full px-4 py-3 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-sm font-medium text-gray-800 placeholder-gray-400 transition-colors"
                    required
                  />
                </div>

                {/* Optional Two-Factor Code when required for Owner/Manager */}
                {needsTotp && (
                  <div className="mb-3 mt-3">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                      placeholder={isRtl ? "رمز التحقق الثنائي (6 أرقام)" : "6-digit 2FA Code"}
                      disabled={loading}
                      className="w-full px-4 py-3 rounded-full border border-[#EC1C24] focus:outline-none text-sm font-medium text-gray-800 placeholder-gray-400"
                      required
                    />
                  </div>
                )}

                {/* Forgot Password Link */}
                <div className="text-start mb-5">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage(null);
                      setSuccessMessage(null);
                      setMode("RESET_REQUEST");
                    }}
                    className="text-[11px] text-[#EC1C24] font-medium hover:underline cursor-pointer"
                  >
                    {t.forgotPassword}
                  </button>
                </div>

                {/* Main Login Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#FFEB3B] hover:bg-[#f3df32] active:scale-[0.99] text-black font-bold text-base py-3 rounded-full transition-all duration-200 shadow-xs mb-4 cursor-pointer text-center"
                >
                  {loading ? t.loading : t.signIn}
                </button>
              </form>

              {/* Social / Alternative Login Buttons */}
              <div className="space-y-2.5 pt-1">
                {googleConfigured ? (
                  <div className="w-full flex flex-col items-center">
                    <div ref={googleBtnRef} className="w-full flex justify-center min-h-[42px]" />
                    {!gsiReady && (
                      <div className="w-full bg-white border border-gray-200 text-gray-500 font-semibold text-xs sm:text-sm py-2.5 px-4 rounded-full flex items-center justify-center gap-2.5">
                        <Image src="/login/google.svg" alt="Google" width={18} height={18} />
                        <span>{t.google}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setErrorMessage(t.googleNotConfigured)}
                    className="w-full bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 font-semibold text-xs sm:text-sm py-2.5 px-4 rounded-full flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-2xs"
                  >
                    <Image src="/login/google.svg" alt="Google" width={18} height={18} />
                    <span>{t.google}</span>
                  </button>
                )}

                {/* Phone Login Button */}
                {showPhoneInput ? (
                  <div className="pt-2">
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={t.phonePlaceholder}
                      className="w-full px-4 py-2.5 rounded-full border border-gray-200 text-xs font-medium text-gray-800 focus:outline-none focus:border-[#EC1C24]"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowPhoneInput(true)}
                    disabled={loading}
                    className="w-full bg-white border border-gray-200 hover:bg-gray-50 active:scale-[0.99] text-gray-700 font-semibold text-xs sm:text-sm py-2.5 px-4 rounded-full flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-2xs"
                  >
                    <Image src="/login/phone.svg" alt="Phone" width={18} height={18} />
                    <span>{t.phoneCta}</span>
                  </button>
                )}

                {/* Toggle to Sign Up */}
                <div className="text-center pt-3 border-t border-gray-100">
                  <span className="text-xs text-gray-500">{t.noAccount} </span>
                  <Link
                    href={`${prefix}/signup${nextParam ? `?next=${encodeURIComponent(nextParam)}` : ""}`}
                    className="text-xs font-bold text-[#EC1C24] hover:underline"
                  >
                    {t.signUp}
                  </Link>
                </div>
              </div>
            </>
          )}

          {mode === "RESET_REQUEST" && (
            <form onSubmit={handleRequestReset} className="w-full space-y-4">
              <div>
                <h2 className="text-lg font-extrabold text-gray-900">{t.resetTitle}</h2>
                <p className="text-xs text-gray-500 mt-1">{t.resetSubtitle}</p>
              </div>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.emailPlaceholder}
                disabled={loading}
                className="w-full px-4 py-3 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-sm font-medium text-gray-800 placeholder-gray-400"
                required
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#FFEF43] hover:bg-[#f3df32] text-black font-bold text-sm py-3 rounded-full transition-all cursor-pointer"
              >
                {loading ? t.resetSending : t.resetEmailBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setSuccessMessage(null);
                  setMode("LOGIN");
                }}
                className="w-full text-xs font-semibold text-gray-600 hover:text-[#EC1C24] cursor-pointer"
              >
                {t.resetBackBtn}
              </button>
            </form>
          )}

          {mode === "RESET_CONFIRM" && (
            <form onSubmit={handleConfirmReset} className="w-full space-y-3.5">
              <div>
                <h2 className="text-lg font-extrabold text-gray-900">{t.resetTitle}</h2>
                <p className="text-xs text-gray-500 mt-1">{email}</p>
              </div>
              <input
                type="text"
                maxLength={6}
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ""))}
                placeholder={t.resetCodePlaceholder}
                disabled={loading}
                className="w-full px-4 py-3 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-sm font-medium text-gray-800 placeholder-gray-400 input-ltr"
                required
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t.resetNewPasswordPlaceholder}
                disabled={loading}
                className="w-full px-4 py-3 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-sm font-medium text-gray-800 placeholder-gray-400"
                required
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#EC1C24] hover:bg-[#d0161d] text-white font-bold text-sm py-3 rounded-full transition-all cursor-pointer"
              >
                {loading ? t.loading : t.resetConfirmBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setSuccessMessage(null);
                  setMode("LOGIN");
                }}
                className="w-full text-xs font-semibold text-gray-600 hover:text-[#EC1C24] cursor-pointer"
              >
                {t.resetBackBtn}
              </button>
            </form>
          )}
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
