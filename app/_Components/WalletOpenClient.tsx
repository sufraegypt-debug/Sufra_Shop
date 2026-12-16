"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import { Check, Clock, AlertCircle, RefreshCw } from "lucide-react";
import IdCardCamera from "@/app/_Components/IdCardCamera";
import { parseEgyptianNationalId } from "@/lib/modules/wallet/walletService";
import type { Locale } from "@/lib/i18n.shared";

interface WalletOpenClientProps {
  locale: Locale;
  dict: Record<string, string>;
}

type FlowStep = "FRONT" | "BACK" | "DETAILS" | "VERIFYING" | "RESULT";

interface FormErrors {
  fullName?: string;
  phone?: string;
  nationalId?: string;
  governorate?: string;
  area?: string;
  street?: string;
  consent?: string;
}

const EGYPTIAN_MOBILE_RE = /^01[0125][0-9]{8}$/;

export default function WalletOpenClient({ locale, dict }: WalletOpenClientProps) {
  const router = useRouter();
  const isRtl = locale === "ar";
  const prefix = isRtl ? "/ar" : "/en";
  const shouldReduceMotion = useReducedMotion();

  const [checkingAccess, setCheckingAccess] = useState(true);
  const [step, setStep] = useState<FlowStep>("FRONT");

  // Two captured ID sides kept strictly in memory until form submission
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [frontPreviewUrl, setFrontPreviewUrl] = useState<string | null>(null);
  const [backFile, setBackFile] = useState<File | null>(null);
  const [backPreviewUrl, setBackPreviewUrl] = useState<string | null>(null);

  // Form details
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [governorate, setGovernorate] = useState("");
  const [area, setArea] = useState("");
  const [street, setStreet] = useState("");
  const [consent, setConsent] = useState(false);

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [networkRetryAvailable, setNetworkRetryAvailable] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resultStatus, setResultStatus] = useState<"APPROVED" | "PENDING" | null>(null);

  const t = {
    stepLabel: dict?.stepLabel ?? "Step",
    stepOf: dict?.stepOf ?? "of",
    frontTitle: dict?.frontTitle ?? "Photograph the front of your card",
    frontBody: dict?.frontBody ?? "",
    backTitle: dict?.backTitle ?? "Photograph the back of your card",
    backBody: dict?.backBody ?? "",
    frontLabel: dict?.frontLabel ?? "Front of the card",
    backLabel: dict?.backLabel ?? "Back of the card",
    frameHint: dict?.frameHint ?? "Place the card inside the frame",
    privacyNote: dict?.privacyNote ?? "",
    openCamera: dict?.openCamera ?? "Open the camera",
    capture: dict?.capture ?? "Take the photo",
    retake: dict?.retake ?? "Retake",
    next: dict?.next ?? "Next",
    change: dict?.change ?? "Change",
    cameraDeniedTitle: dict?.cameraDeniedTitle ?? "We cannot reach the camera",
    cameraDeniedBody: dict?.cameraDeniedBody ?? "",
    useDeviceCamera: dict?.useDeviceCamera ?? "Use the phone camera",
    detailsTitle: dict?.detailsTitle ?? "Your details",
    detailsBody: dict?.detailsBody ?? "",
    fullName: dict?.fullName ?? "Full name",
    phone: dict?.phone ?? "Mobile number",
    nationalId: dict?.nationalId ?? "National ID number",
    nationalIdHint: dict?.nationalIdHint ?? "",
    dateOfBirth: dict?.dateOfBirth ?? "Date of birth",
    governorate: dict?.governorate ?? "Governorate",
    area: dict?.area ?? "Area",
    street: dict?.street ?? "Street",
    consent: dict?.consent ?? "",
    required: dict?.required ?? "This field is required",
    invalidPhone: dict?.invalidPhone ?? "Enter a valid Egyptian mobile number.",
    invalidNationalId: dict?.invalidNationalId ?? "The ID number must be 14 correct digits.",
    invalidImage: dict?.invalidImage ?? "That photo is not clear enough. Please take it again.",
    submit: dict?.submit ?? "Submit request",
    sending: dict?.sending ?? "Sending...",
    verifyingTitle: dict?.verifyingTitle ?? "Checking your details",
    verifyingBody: dict?.verifyingBody ?? "Give us a moment.",
    acceptedTitle: dict?.acceptedTitle ?? "Your request was accepted",
    acceptedBody: dict?.acceptedBody ?? "",
    goToWallet: dict?.goToWallet ?? "Go to the wallet",
    pendingTitle: dict?.pendingTitle ?? "We have your request",
    pendingBody: dict?.pendingBody ?? "",
    errorGeneric: dict?.errorGeneric ?? "Something went wrong. Try again.",
  };

  // Redirect signed-out visitors to login, and redirect customers with existing/pending wallet back to /wallet
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [authRes, walletRes] = await Promise.all([
          fetch("/api/v1/auth/me", { cache: "no-store" }),
          fetch("/api/v1/wallet", { cache: "no-store" }),
        ]);
        if (!active) return;

        if (authRes.status === 401 || authRes.status === 403 || authRes.status === 404) {
          router.replace(
            `${prefix}/login?next=${encodeURIComponent(`${prefix}/wallet/open`)}`
          );
          return;
        }
        const authJson = await authRes.json().catch(() => null);
        if (authRes.ok && (!authJson?.success || !authJson?.data)) {
          router.replace(
            `${prefix}/login?next=${encodeURIComponent(`${prefix}/wallet/open`)}`
          );
          return;
        }

        if (walletRes.ok) {
          const wJson = await walletRes.json().catch(() => null);
          if (
            wJson?.data?.hasWallet ||
            wJson?.data?.application?.status === "PENDING"
          ) {
            router.replace(`${prefix}/wallet`);
            return;
          }
        }

        if (authRes.ok && authJson?.data) {
          setFullName(authJson.data.fullName || "");
          setPhone(authJson.data.phone || "");
        }
      } catch {
        // Let user proceed or login if needed
      } finally {
        if (active) setCheckingAccess(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [prefix, router]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      if (frontPreviewUrl?.startsWith("blob:")) URL.revokeObjectURL(frontPreviewUrl);
      if (backPreviewUrl?.startsWith("blob:")) URL.revokeObjectURL(backPreviewUrl);
    };
  }, [backPreviewUrl, frontPreviewUrl]);

  const parsedNationalId = useMemo(
    () => parseEgyptianNationalId(nationalId),
    [nationalId]
  );

  const dobFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(isRtl ? "ar-EG-u-nu-latn" : "en-EG", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }),
    [isRtl]
  );

  const derivedDobText = useMemo(() => {
    if (!parsedNationalId.valid) return "—";
    return dobFmt.format(parsedNationalId.dateOfBirth);
  }, [dobFmt, parsedNationalId]);

  const errors: FormErrors = useMemo(() => {
    const e: FormErrors = {};
    if (!fullName.trim() || fullName.trim().length < 3) {
      e.fullName = t.required;
    }
    const cleanPhone = phone.trim();
    if (!cleanPhone) {
      e.phone = t.required;
    } else if (!EGYPTIAN_MOBILE_RE.test(cleanPhone)) {
      e.phone = t.invalidPhone;
    }
    if (!nationalId.trim()) {
      e.nationalId = t.required;
    } else if (!parsedNationalId.valid) {
      e.nationalId = t.invalidNationalId;
    }
    if (!governorate.trim()) e.governorate = t.required;
    if (!area.trim()) e.area = t.required;
    if (!street.trim()) e.street = t.required;
    if (!consent) e.consent = t.required;
    return e;
  }, [area, consent, fullName, governorate, nationalId, parsedNationalId.valid, phone, street, t.invalidNationalId, t.invalidPhone, t.required]);

  const showError = (field: keyof FormErrors) =>
    (submitAttempted || touched[field]) && errors[field];

  const markTouched = (field: keyof FormErrors) =>
    setTouched((prev) => ({ ...prev, [field]: true }));

  const runSubmission = async () => {
    if (!frontFile || !backFile) {
      setStep(!frontFile ? "FRONT" : "BACK");
      return;
    }

    setSubmitError(null);
    setNetworkRetryAvailable(false);
    setSubmitting(true);
    setStep("VERIFYING");

    const formData = new FormData();
    formData.append("front", frontFile);
    formData.append("back", backFile);
    formData.append("fullName", fullName.trim());
    formData.append("phone", phone.trim());
    formData.append("nationalId", nationalId.replace(/[\s-]/g, ""));
    formData.append("governorate", governorate.trim());
    formData.append("area", area.trim());
    formData.append("street", street.trim());
    formData.append("consent", "true");

    const minDelay = new Promise((r) => setTimeout(r, 2500));

    try {
      const [res] = await Promise.all([
        fetch("/api/v1/wallet/application", {
          method: "POST",
          body: formData,
        }),
        minDelay,
      ]);

      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.success) {
        if (res.status === 400 || res.status === 413) {
          setSubmitError(json?.message || t.errorGeneric);
          setStep("DETAILS");
          return;
        }
        if (res.status === 409) {
          router.replace(`${prefix}/wallet`);
          return;
        }
        setSubmitError(json?.message || t.errorGeneric);
        setNetworkRetryAvailable(true);
        setStep("DETAILS");
        return;
      }

      const appStatus = json.data?.status === "PENDING" ? "PENDING" : "APPROVED";
      setResultStatus(appStatus);
      setStep("RESULT");
    } catch {
      await minDelay;
      setSubmitError(t.errorGeneric);
      setNetworkRetryAvailable(true);
      setStep("DETAILS");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    if (Object.keys(errors).length > 0) return;
    await runSubmission();
  };

  const currentStepNumber =
    step === "FRONT" ? 1 : step === "BACK" ? 2 : step === "DETAILS" ? 3 : null;

  if (checkingAccess) {
    return (
      <main className="flex-1 w-full bg-neutral-50 py-10">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 space-y-4">
          <div className="h-3 w-40 bg-neutral-200 rounded-full animate-pulse" />
          <div className="h-72 bg-white border border-neutral-200 rounded-2xl animate-pulse" />
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 w-full bg-neutral-50 py-6 sm:py-10">
      <div className="w-full max-w-2xl mx-auto px-4 sm:px-6 space-y-5">
        <h1 className="sr-only">{t.frontTitle}</h1>

        {/* Thin progress bar for steps 1 to 3 only */}
        {currentStepNumber !== null && (
          <div className="space-y-2 text-start">
            <div className="flex items-center justify-between text-xs font-bold text-neutral-600">
              <span>
                {t.stepLabel}{" "}
                <span dir="ltr">{currentStepNumber}</span> {t.stepOf}{" "}
                <span dir="ltr">3</span>
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={currentStepNumber}
              aria-valuemin={1}
              aria-valuemax={3}
              className="w-full h-1.5 bg-neutral-200 rounded-full overflow-hidden"
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${(currentStepNumber / 3) * 100}%`,
                  backgroundColor: "var(--sufra-red)",
                }}
              />
            </div>
          </div>
        )}

        {/* STEP 1: FRONT OF ID */}
        {step === "FRONT" && (
          <IdCardCamera
            key="FRONT"
            locale={locale}
            side="front"
            existingFile={frontFile}
            existingPreviewUrl={frontPreviewUrl}
            labels={{
              title: t.frontTitle,
              body: t.frontBody,
              sideLabel: t.frontLabel,
              frameHint: t.frameHint,
              privacyNote: t.privacyNote,
              openCamera: t.openCamera,
              capture: t.capture,
              retake: t.retake,
              next: t.next,
              cameraDeniedTitle: t.cameraDeniedTitle,
              cameraDeniedBody: t.cameraDeniedBody,
              useDeviceCamera: t.useDeviceCamera,
              invalidImage: t.invalidImage,
            }}
            onCaptured={(file, url) => {
              setFrontFile(file);
              setFrontPreviewUrl(url);
              setStep("BACK");
            }}
          />
        )}

        {/* STEP 2: BACK OF ID */}
        {step === "BACK" && (
          <IdCardCamera
            key="BACK"
            locale={locale}
            side="back"
            existingFile={backFile}
            existingPreviewUrl={backPreviewUrl}
            labels={{
              title: t.backTitle,
              body: t.backBody,
              sideLabel: t.backLabel,
              frameHint: t.frameHint,
              privacyNote: t.privacyNote,
              openCamera: t.openCamera,
              capture: t.capture,
              retake: t.retake,
              next: t.next,
              cameraDeniedTitle: t.cameraDeniedTitle,
              cameraDeniedBody: t.cameraDeniedBody,
              useDeviceCamera: t.useDeviceCamera,
              invalidImage: t.invalidImage,
            }}
            onCaptured={(file, url) => {
              setBackFile(file);
              setBackPreviewUrl(url);
              setStep("DETAILS");
            }}
          />
        )}

        {/* STEP 3: DETAILS FORM */}
        {step === "DETAILS" && (
          <form
            onSubmit={(e) => void handleSubmitForm(e)}
            noValidate
            className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-8 space-y-5 text-start"
          >
            <div>
              <h2
                className="text-xl sm:text-2xl font-extrabold tracking-tight"
                style={{ color: "var(--sufra-red)" }}
              >
                {t.detailsTitle}
              </h2>
              <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
                {t.detailsBody}
              </p>
            </div>

            {submitError && (
              <div
                role="alert"
                style={{
                  backgroundColor: "color-mix(in srgb, var(--sufra-red) 8%, white)",
                  color: "var(--sufra-red)",
                }}
                className="rounded-xl p-4 text-sm font-semibold space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{submitError}</span>
                </div>
                {networkRetryAvailable && (
                  <button
                    type="button"
                    onClick={() => void runSubmission()}
                    style={{ backgroundColor: "var(--sufra-red)" }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.submit}</span>
                  </button>
                )}
              </div>
            )}

            {/* Full Name */}
            <div>
              <label htmlFor="wallet-fullName" className="block text-sm font-bold text-black mb-1.5">
                {t.fullName}
              </label>
              <input
                id="wallet-fullName"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                onBlur={() => markTouched("fullName")}
                aria-invalid={Boolean(showError("fullName"))}
                aria-describedby={showError("fullName") ? "wallet-fullName-err" : undefined}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-neutral-300 text-sm text-black bg-white focus:outline-none focus:border-[var(--sufra-red)]"
              />
              {showError("fullName") && (
                <p
                  id="wallet-fullName-err"
                  className="mt-1 text-xs font-semibold"
                  style={{ color: "var(--sufra-red)" }}
                >
                  {errors.fullName}
                </p>
              )}
            </div>

            {/* Mobile Number */}
            <div>
              <label htmlFor="wallet-phone" className="block text-sm font-bold text-black mb-1.5">
                {t.phone}
              </label>
              <input
                id="wallet-phone"
                type="tel"
                inputMode="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onBlur={() => markTouched("phone")}
                aria-invalid={Boolean(showError("phone"))}
                aria-describedby={showError("phone") ? "wallet-phone-err" : undefined}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-neutral-300 text-sm text-black bg-white text-start focus:outline-none focus:border-[var(--sufra-red)]"
              />
              {showError("phone") && (
                <p
                  id="wallet-phone-err"
                  className="mt-1 text-xs font-semibold"
                  style={{ color: "var(--sufra-red)" }}
                >
                  {errors.phone}
                </p>
              )}
            </div>

            {/* National ID + Read-only Derived DOB */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="wallet-nationalId" className="block text-sm font-bold text-black mb-1.5">
                  {t.nationalId}
                </label>
                <input
                  id="wallet-nationalId"
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  maxLength={14}
                  value={nationalId}
                  onChange={(e) => setNationalId(e.target.value.replace(/\D/g, "").slice(0, 14))}
                  onBlur={() => markTouched("nationalId")}
                  aria-invalid={Boolean(showError("nationalId"))}
                  aria-describedby={
                    showError("nationalId")
                      ? "wallet-nationalId-err"
                      : "wallet-nationalId-hint"
                  }
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-neutral-300 text-sm text-black bg-white text-start tabular-nums focus:outline-none focus:border-[var(--sufra-red)]"
                />
                <p id="wallet-nationalId-hint" className="mt-1 text-xs text-neutral-500">
                  {t.nationalIdHint}
                </p>
                {showError("nationalId") && (
                  <p
                    id="wallet-nationalId-err"
                    className="mt-1 text-xs font-semibold"
                    style={{ color: "var(--sufra-red)" }}
                  >
                    {errors.nationalId}
                  </p>
                )}
              </div>

              <div>
                <span className="block text-sm font-bold text-black mb-1.5">
                  {t.dateOfBirth}
                </span>
                <div
                  dir="ltr"
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50 text-sm font-semibold text-neutral-800 flex items-center text-start"
                >
                  {derivedDobText}
                </div>
              </div>
            </div>

            {/* Governorate, Area, Street */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="wallet-governorate" className="block text-sm font-bold text-black mb-1.5">
                  {t.governorate}
                </label>
                <input
                  id="wallet-governorate"
                  type="text"
                  value={governorate}
                  onChange={(e) => setGovernorate(e.target.value)}
                  onBlur={() => markTouched("governorate")}
                  aria-invalid={Boolean(showError("governorate"))}
                  aria-describedby={showError("governorate") ? "wallet-governorate-err" : undefined}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-neutral-300 text-sm text-black bg-white focus:outline-none focus:border-[var(--sufra-red)]"
                />
                {showError("governorate") && (
                  <p
                    id="wallet-governorate-err"
                    className="mt-1 text-xs font-semibold"
                    style={{ color: "var(--sufra-red)" }}
                  >
                    {errors.governorate}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="wallet-area" className="block text-sm font-bold text-black mb-1.5">
                  {t.area}
                </label>
                <input
                  id="wallet-area"
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  onBlur={() => markTouched("area")}
                  aria-invalid={Boolean(showError("area"))}
                  aria-describedby={showError("area") ? "wallet-area-err" : undefined}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-neutral-300 text-sm text-black bg-white focus:outline-none focus:border-[var(--sufra-red)]"
                />
                {showError("area") && (
                  <p
                    id="wallet-area-err"
                    className="mt-1 text-xs font-semibold"
                    style={{ color: "var(--sufra-red)" }}
                  >
                    {errors.area}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="wallet-street" className="block text-sm font-bold text-black mb-1.5">
                {t.street}
              </label>
              <input
                id="wallet-street"
                type="text"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                onBlur={() => markTouched("street")}
                aria-invalid={Boolean(showError("street"))}
                aria-describedby={showError("street") ? "wallet-street-err" : undefined}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-neutral-300 text-sm text-black bg-white focus:outline-none focus:border-[var(--sufra-red)]"
              />
              {showError("street") && (
                <p
                  id="wallet-street-err"
                  className="mt-1 text-xs font-semibold"
                  style={{ color: "var(--sufra-red)" }}
                >
                  {errors.street}
                </p>
              )}
            </div>

            {/* Consent Checkbox */}
            <div>
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => {
                    setConsent(e.target.checked);
                    markTouched("consent");
                  }}
                  aria-invalid={Boolean(showError("consent"))}
                  aria-describedby={showError("consent") ? "wallet-consent-err" : undefined}
                  className="mt-1 w-4 h-4 accent-[var(--sufra-red)] shrink-0"
                />
                <span className="text-sm text-neutral-800 leading-relaxed">{t.consent}</span>
              </label>
              {showError("consent") && (
                <p
                  id="wallet-consent-err"
                  className="mt-1 text-xs font-semibold"
                  style={{ color: "var(--sufra-red)" }}
                >
                  {errors.consent}
                </p>
              )}
            </div>

            {/* Two Captured Thumbnails with Change Links */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="border border-neutral-200 rounded-xl p-2.5 space-y-2 bg-neutral-50">
                {frontPreviewUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={frontPreviewUrl}
                    alt={t.frontLabel}
                    className="w-full aspect-[85.6/54] object-cover rounded-lg"
                  />
                )}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-neutral-700 truncate">{t.frontLabel}</span>
                  <button
                    type="button"
                    onClick={() => setStep("FRONT")}
                    style={{ color: "var(--sufra-red)" }}
                    className="font-bold hover:underline shrink-0 cursor-pointer"
                  >
                    {t.change}
                  </button>
                </div>
              </div>

              <div className="border border-neutral-200 rounded-xl p-2.5 space-y-2 bg-neutral-50">
                {backPreviewUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={backPreviewUrl}
                    alt={t.backLabel}
                    className="w-full aspect-[85.6/54] object-cover rounded-lg"
                  />
                )}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-neutral-700 truncate">{t.backLabel}</span>
                  <button
                    type="button"
                    onClick={() => setStep("BACK")}
                    style={{ color: "var(--sufra-red)" }}
                    className="font-bold hover:underline shrink-0 cursor-pointer"
                  >
                    {t.change}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{ backgroundColor: "var(--sufra-yellow)" }}
              className="w-full min-h-[48px] inline-flex items-center justify-center text-black font-bold text-base px-6 py-3 rounded-full cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
            >
              {submitting ? t.sending : t.submit}
            </button>
          </form>
        )}

        {/* STEP 4: VERIFYING */}
        {step === "VERIFYING" && (
          <div
            aria-live="polite"
            className="bg-white border border-neutral-200 rounded-2xl p-8 sm:p-12 flex flex-col items-center text-center space-y-4"
          >
            {shouldReduceMotion ? (
              <div className="w-36 h-2 rounded-full bg-neutral-200 overflow-hidden">
                <div
                  className="h-full w-2/3 rounded-full"
                  style={{ backgroundColor: "var(--sufra-red)" }}
                />
              </div>
            ) : (
              <div
                aria-hidden="true"
                className="w-12 h-12 rounded-full border-4 border-neutral-200 animate-spin"
                style={{ borderTopColor: "var(--sufra-red)" }}
              />
            )}
            <h2 className="text-xl sm:text-2xl font-extrabold text-black">
              {t.verifyingTitle}
            </h2>
            <p className="text-sm text-neutral-600">{t.verifyingBody}</p>
          </div>
        )}

        {/* STEP 5: RESULT */}
        {step === "RESULT" && (
          <div
            aria-live="polite"
            className="bg-white border border-neutral-200 rounded-2xl p-8 sm:p-12 flex flex-col items-center text-center space-y-5"
          >
            {resultStatus === "APPROVED" ? (
              <>
                <div
                  style={{ backgroundColor: "var(--sufra-red)" }}
                  className="w-14 h-14 rounded-full flex items-center justify-center text-white"
                >
                  <Check className="w-7 h-7" aria-hidden="true" />
                </div>
                <h2
                  className="text-2xl font-extrabold"
                  style={{ color: "var(--sufra-red)" }}
                >
                  {t.acceptedTitle}
                </h2>
                <p className="text-sm sm:text-base text-neutral-700 max-w-md leading-relaxed">
                  {t.acceptedBody}
                </p>
                <Link
                  href={`${prefix}/wallet`}
                  style={{ backgroundColor: "var(--sufra-yellow)" }}
                  className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center text-black font-bold text-base px-8 py-3 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
                >
                  {t.goToWallet}
                </Link>
              </>
            ) : (
              <>
                <div
                  style={{ backgroundColor: "var(--sufra-yellow)" }}
                  className="w-14 h-14 rounded-full flex items-center justify-center text-black"
                >
                  <Clock className="w-7 h-7" aria-hidden="true" />
                </div>
                <h2 className="text-2xl font-extrabold text-black">{t.pendingTitle}</h2>
                <p className="text-sm sm:text-base text-neutral-700 max-w-md leading-relaxed">
                  {t.pendingBody}
                </p>
                <Link
                  href={`${prefix}/wallet`}
                  className="text-sm font-bold hover:underline"
                  style={{ color: "var(--sufra-red)" }}
                >
                  {t.goToWallet}
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
