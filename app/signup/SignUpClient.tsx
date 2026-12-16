"use client";

import React, { Suspense, useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

type Locale = "en" | "ar";

interface SignUpClientProps {
  locale?: Locale;
  dict?: Record<string, string>;
}

interface GoogleCredentialResponse {
  credential?: string;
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

  const t = {
    title: dict?.title ?? (isRtl ? "اعمل حسابك" : "Create Your Account"),
    subtitle: dict?.subtitle ?? (isRtl ? "انضم لسفرة وابدأ الطبخ" : "Join Sufra to order fresh Egyptian meal kits"),
    verifyTitle: dict?.verifyTitle ?? (isRtl ? "تأكيد الإيميل" : "Verify Email"),
    verifySubtitle: dict?.verifySubtitle ?? (isRtl ? "ادخل الكود المكون من 6 أرقام اللي اتبعت لـ" : "Enter the 6-digit code sent to"),
    fullNamePlaceholder: dict?.fullNamePlaceholder ?? (isRtl ? "الاسم بالكامل *" : "Full Name *"),
    emailPlaceholder: dict?.emailPlaceholder ?? (isRtl ? "الإيميل *" : "Email Address *"),
    phonePlaceholder: dict?.phonePlaceholder ?? (isRtl ? "رقم التليفون (اختياري)" : "Phone Number (Optional)"),
    passwordPlaceholder: dict?.passwordPlaceholder ?? (isRtl ? "كلمة السر (6 حروف على الأقل) *" : "Password (min. 6 characters) *"),
    confirmPasswordPlaceholder: dict?.confirmPasswordPlaceholder ?? (isRtl ? "تأكيد كلمة السر *" : "Confirm Password *"),
    createAccount: dict?.createAccount ?? (isRtl ? "اعمل حساب" : "Sign Up"),
    loading: dict?.loading ?? (isRtl ? "بنعمل الحساب..." : "Creating Account..."),
    google: dict?.google ?? (isRtl ? "اعمل حساب بجوجل" : "Sign up with Google"),
    haveAccount: dict?.haveAccount ?? (isRtl ? "عندك حساب بالفعل؟" : "Already have an account?"),
    signIn: dict?.signIn ?? (isRtl ? "سجّل دخولك" : "Log in"),
    verifyCode: dict?.verifyCode ?? (isRtl ? "كود التأكيد (6 أرقام)" : "6-Digit Verification Code"),
    verifying: dict?.verifying ?? (isRtl ? "بنتأكد من الكود..." : "Verifying Code..."),
    verifyActivate: dict?.verifyActivate ?? (isRtl ? "تأكيد وتفعيل الحساب" : "Verify & Activate Account"),
    backToSignUp: dict?.backToSignUp ?? (isRtl ? "رجوع لإنشاء الحساب" : "Back to Sign Up"),
    resend: dict?.resend ?? (isRtl ? "ابعت كود تاني" : "Resend Code"),
    resendIn: dict?.resendIn ?? (isRtl ? "ابعت تاني بعد" : "Resend code in"),
    success: dict?.success ?? (isRtl ? "اتعمل الحساب بنجاح! بعتنالك كود تأكيد من 6 أرقام على" : "Account created successfully! We sent a 6-digit verification code to"),
    verifiedSuccess: dict?.verifiedSuccess ?? (isRtl ? "اتأكد إيميلك بنجاح! أهلاً بيك في سفرة." : "Email verified successfully! Welcome to Sufra."),
    verificationSent: dict?.verificationSent ?? (isRtl ? "بعتنالك كود تأكيد جديد على إيميلك." : "A new 6-digit verification code has been sent to your email."),
    missingFields: dict?.missingFields ?? (isRtl ? "من فضلك املأ كل الخانات المطلوبة." : "Please fill in all required fields."),
    passwordMismatch: dict?.passwordMismatch ?? (isRtl ? "كلمتا السر مش متطابقتين. راجعهم وحاول تاني." : "Passwords do not match. Please check and try again."),
    passwordTooShort: dict?.passwordTooShort ?? (isRtl ? "كلمة السر لازم تكون 6 حروف على الأقل." : "Password must be at least 6 characters long."),
    emailExists: dict?.emailExists ?? (isRtl ? "الإيميل ده مسجّل بالفعل. سجّل دخولك بداله." : "An account with this email address already exists. Please log in instead."),
    createFailed: dict?.createFailed ?? (isRtl ? "مقدرناش نعمل الحساب." : "Failed to create account."),
    codeLengthErr: dict?.codeLengthErr ?? (isRtl ? "من فضلك ادخل الكود كامل (6 أرقام)." : "Please enter the complete 6-digit code."),
    codeInvalidErr: dict?.codeInvalidErr ?? (isRtl ? "كود التأكيد غلط أو انتهت صلاحيته." : "Invalid or expired verification code."),
    networkError: dict?.networkError ?? (isRtl ? "خطأ في الشبكة. حاول تاني." : "Network error. Please try again."),
  };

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
  const [gsiReady, setGsiReady] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);

  // Cooldown countdown timer effect
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const interval = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [cooldownSeconds]);

  // Auth Success Helper
  const handleAuthSuccess = useCallback(
    (
      token: string,
      user: { fullName?: string; email?: string; role?: string },
      isGoogle: boolean = false,
      verificationEmailSent: boolean = true
    ) => {
      if (typeof window !== "undefined") {
        localStorage.setItem("sufra_token", token);
        window.dispatchEvent(new CustomEvent("sufra_auth_change", { detail: user }));
        window.dispatchEvent(new CustomEvent("sufra_cart_change"));
      }

      const postAuthTarget = nextParam && !nextParam.startsWith("/admin") ? nextParam : prefix;

      if (isGoogle) {
        setSuccessMessage(`${isRtl ? "منور سفرة" : "Welcome to Sufra,"} ${user.fullName || user.email}!`);
        window.setTimeout(() => {
          router.push(postAuthTarget);
          router.refresh();
        }, 400);
      } else {
        setStep("VERIFY_CODE");
        if (verificationEmailSent) {
          setSuccessMessage(`${t.success} ${user.email}.`);
        } else {
          setErrorMessage(
            isRtl
              ? "اتعمل الحساب بنجاح، لكن تعذر إرسال كود التأكيد على الإيميل دلوقتي. جرّب تضغط ابعت كود تاني."
              : "Account created, but we could not deliver the verification email right now. Please try Resend Code."
          );
        }
      }
    },
    [isRtl, nextParam, prefix, router, t.success]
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
          setErrorMessage(data.message || t.createFailed);
        } else {
          handleAuthSuccess(data.token, data.data, true);
        }
      } catch {
        setErrorMessage(t.networkError);
      } finally {
        setLoading(false);
      }
    },
    [handleAuthSuccess, t.createFailed, t.networkError]
  );

  // Load Google Identity Services SDK and render visible GSI button
  useEffect(() => {
    const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!googleClientId || step !== "FORM") return;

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
  }, [locale, sendGoogleTokenToBackend, step]);

  // 1. Submit Registration Form
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!fullName || !email || !password || !confirmPassword) {
      setErrorMessage(t.missingFields);
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage(t.passwordMismatch);
      return;
    }

    if (password.length < 6) {
      setErrorMessage(t.passwordTooShort);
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
          locale,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        if (data.error === "EMAIL_EXISTS") {
          setErrorMessage(t.emailExists);
        } else {
          setErrorMessage(data.message || t.createFailed);
        }
      } else {
        handleAuthSuccess(data.token, data.data, false, data.verificationEmailSent !== false);
      }
    } catch {
      setErrorMessage(t.networkError);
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
      setErrorMessage(t.codeLengthErr);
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
        setErrorMessage(data.message || t.codeInvalidErr);
      } else {
        setSuccessMessage(t.verifiedSuccess);
        const postAuthTarget = nextParam && !nextParam.startsWith("/admin") ? nextParam : prefix;
        window.setTimeout(() => {
          router.push(postAuthTarget);
          router.refresh();
        }, 1000);
      }
    } catch {
      setErrorMessage(t.networkError);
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
        body: JSON.stringify({ email, locale }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        if (data.error === "COOLDOWN_ACTIVE") {
          const secs = data.remainingSeconds || 60;
          setCooldownSeconds(secs);
          setErrorMessage(data.message || `${t.resendIn} ${secs}s`);
        } else if (data.error === "EMAIL_DELIVERY_FAILED") {
          setErrorMessage(
            isRtl
              ? "تعذر إرسال إيميل التأكيد حالياً. حاول تاني بعد شوية."
              : "Could not deliver the verification email right now. Please try again shortly."
          );
        } else {
          setErrorMessage(data.message || t.networkError);
        }
      } else {
        setCooldownSeconds(60);
        setSuccessMessage(t.verificationSent);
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
      {/* Outer Red Card Container (Identical to Login) */}
      <div className="w-full bg-[#EC1C24] rounded-[28px] p-6 sm:p-10 md:p-12 flex flex-col md:flex-row items-center justify-between min-h-[460px] md:min-h-[500px] shadow-sm relative overflow-hidden">
        {/* Left Side: Chef Illustration */}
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

        {/* Right Side: Sign Up White Box */}
        <div className="w-full md:w-[420px] bg-white rounded-2xl p-6 sm:p-8 shadow-md flex flex-col justify-center z-10">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#111111] mb-1">
            {step === "FORM" ? t.title : t.verifyTitle}
          </h2>
          <p className="text-xs text-gray-500 mb-4">
            {step === "FORM" ? t.subtitle : `${t.verifySubtitle} ${email}`}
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
                <div>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t.fullNamePlaceholder}
                    disabled={loading}
                    className="w-full px-4 py-2.5 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-xs sm:text-sm font-medium text-gray-800 placeholder-gray-400 transition-colors"
                    required
                  />
                </div>

                <div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.emailPlaceholder}
                    disabled={loading}
                    className="w-full px-4 py-2.5 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-xs sm:text-sm font-medium text-gray-800 placeholder-gray-400 transition-colors"
                    required
                  />
                </div>

                <div>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t.phonePlaceholder}
                    disabled={loading}
                    className="w-full px-4 py-2.5 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-xs sm:text-sm font-medium text-gray-800 placeholder-gray-400 transition-colors"
                  />
                </div>

                <div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.passwordPlaceholder}
                    disabled={loading}
                    className="w-full px-4 py-2.5 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-xs sm:text-sm font-medium text-gray-800 placeholder-gray-400 transition-colors"
                    required
                  />
                </div>

                <div>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t.confirmPasswordPlaceholder}
                    disabled={loading}
                    className="w-full px-4 py-2.5 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-xs sm:text-sm font-medium text-gray-800 placeholder-gray-400 transition-colors"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#FFEF43] hover:bg-[#f3df32] active:scale-[0.99] text-black font-bold text-sm py-3 rounded-full transition-all duration-200 shadow-xs cursor-pointer text-center mt-2"
                >
                  {loading ? t.loading : t.createAccount}
                </button>
              </form>

              {/* Social / Google Sign-Up */}
              {googleConfigured && (
                <div className="pt-3 border-t border-gray-100 mt-4 flex flex-col items-center">
                  <div ref={googleBtnRef} className="w-full flex justify-center min-h-[42px]" />
                  {!gsiReady && (
                    <div className="w-full bg-white border border-gray-200 text-gray-500 font-semibold text-xs sm:text-sm py-2.5 px-4 rounded-full flex items-center justify-center gap-2.5">
                      <Image src="/login/google.svg" alt="Google" width={18} height={18} />
                      <span>{t.google}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Toggle to Login */}
              <div className="text-center pt-3">
                <span className="text-xs text-gray-500">{t.haveAccount} </span>
                <Link
                  href={`${prefix}/login${nextParam ? `?next=${encodeURIComponent(nextParam)}` : ""}`}
                  className="text-xs font-bold text-[#EC1C24] hover:underline"
                >
                  {t.signIn}
                </Link>
              </div>
            </>
          )}

          {/* STEP 2: 6-DIGIT EMAIL VERIFICATION CODE SCREEN */}
          {step === "VERIFY_CODE" && (
            <form onSubmit={handleConfirmCode} className="w-full space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1.5 text-center">
                  {t.verifyCode}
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
                {loading ? t.verifying : t.verifyActivate}
              </button>

              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => setStep("FORM")}
                  className="text-gray-500 hover:text-gray-800 hover:underline cursor-pointer"
                >
                  {t.backToSignUp}
                </button>

                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={loading || cooldownSeconds > 0}
                  className="text-[#EC1C24] font-semibold hover:underline disabled:opacity-50 cursor-pointer"
                >
                  {cooldownSeconds > 0 ? `${t.resendIn} ${cooldownSeconds}s` : t.resend}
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
