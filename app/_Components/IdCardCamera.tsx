"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, RotateCcw, ArrowRight, ArrowLeft, Smartphone, AlertCircle } from "lucide-react";
import type { Locale } from "@/lib/i18n.shared";

export interface IdCardCameraLabels {
  title: string;
  body: string;
  sideLabel: string;
  frameHint: string;
  privacyNote: string;
  openCamera: string;
  capture: string;
  retake: string;
  next: string;
  cameraDeniedTitle: string;
  cameraDeniedBody: string;
  useDeviceCamera: string;
  invalidImage: string;
}

interface IdCardCameraProps {
  locale: Locale;
  side: "front" | "back";
  existingFile?: File | null;
  existingPreviewUrl?: string | null;
  labels: IdCardCameraLabels;
  onCaptured: (file: File, previewUrl: string) => void;
}

const MIN_BYTES = 300 * 1024;
const MAX_BYTES = 8 * 1024 * 1024;
const MIN_WIDTH = 900;
const MIN_HEIGHT = 560;

async function readImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("UNREADABLE_IMAGE"));
    img.src = url;
  });
}

export default function IdCardCamera({
  locale,
  side,
  existingFile = null,
  existingPreviewUrl = null,
  labels,
  onCaptured,
}: IdCardCameraProps) {
  const isRtl = locale === "ar";
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [phase, setPhase] = useState<"IDLE" | "LIVE" | "FALLBACK" | "PREVIEW">(
    existingPreviewUrl ? "PREVIEW" : "IDLE"
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(existingPreviewUrl);
  const [capturedFile, setCapturedFile] = useState<File | null>(existingFile);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Stop stream on unmount or tab hide
  useEffect(() => {
    const onVisChange = () => {
      if (document.hidden) {
        stopStream();
        setPhase((prev) => (prev === "LIVE" ? "IDLE" : prev));
      }
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisChange);
      stopStream();
    };
  }, [stopStream]);

  const attachStreamToVideo = useCallback(async (stream: MediaStream) => {
    streamRef.current = stream;
    setPhase("LIVE");
    // Wait a tick for <video> to mount in LIVE phase
    requestAnimationFrame(async () => {
      if (!videoRef.current) return;
      videoRef.current.srcObject = stream;
      try {
        await videoRef.current.play();
      } catch {
        // Auto-play fallback handled by muted + playsInline
      }
    });
  }, []);

  const handleOpenCamera = async () => {
    setErrorMsg(null);
    if (
      typeof window === "undefined" ||
      !window.isSecureContext ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setPhase("FALLBACK");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });
      await attachStreamToVideo(stream);
    } catch {
      stopStream();
      setPhase("FALLBACK");
    }
  };

  const handleCaptureFrame = async () => {
    setErrorMsg(null);
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setErrorMsg(labels.invalidImage);
      return;
    }

    const srcW = video.videoWidth;
    const srcH = video.videoHeight;
    const longEdge = Math.max(srcW, srcH);
    const scale = longEdge > 1600 ? 1600 / longEdge : 1;
    const targetW = Math.round(srcW * scale);
    const targetH = Math.round(srcH * scale);

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setErrorMsg(labels.invalidImage);
      return;
    }
    ctx.drawImage(video, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.9)
    );

    if (!blob) {
      setErrorMsg(labels.invalidImage);
      return;
    }

    if (blob.size < MIN_BYTES || blob.size > MAX_BYTES || targetW < MIN_WIDTH || targetH < MIN_HEIGHT) {
      stopStream();
      setPhase("IDLE");
      setErrorMsg(labels.invalidImage);
      return;
    }

    const fileName = side === "front" ? "id-front.jpg" : "id-back.jpg";
    const file = new File([blob], fileName, { type: "image/jpeg" });
    const nextUrl = URL.createObjectURL(blob);

    stopStream();
    setCapturedFile(file);
    setPreviewUrl(nextUrl);
    setPhase("PREVIEW");
  };

  const handleFallbackFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErrorMsg(null);

    if (file.size < MIN_BYTES || file.size > MAX_BYTES) {
      setErrorMsg(labels.invalidImage);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    try {
      const dims = await readImageDimensions(objectUrl);
      if (dims.width < MIN_WIDTH || dims.height < MIN_HEIGHT) {
        URL.revokeObjectURL(objectUrl);
        setErrorMsg(labels.invalidImage);
        return;
      }
      setCapturedFile(file);
      setPreviewUrl(objectUrl);
      setPhase("PREVIEW");
    } catch {
      URL.revokeObjectURL(objectUrl);
      setErrorMsg(labels.invalidImage);
    }
  };

  const handleRetake = async () => {
    setErrorMsg(null);
    setCapturedFile(null);
    setPreviewUrl(null);
    await handleOpenCamera();
  };

  const handleConfirmNext = () => {
    if (!capturedFile || !previewUrl) return;
    onCaptured(capturedFile, previewUrl);
  };

  const NextIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-8 space-y-5 text-start">
      <div>
        <h2
          className="text-xl sm:text-2xl font-extrabold tracking-tight"
          style={{ color: "var(--sufra-red)" }}
        >
          {labels.title}
        </h2>
        <p className="text-sm text-neutral-600 mt-1.5 leading-relaxed">
          {labels.body}
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          style={{
            backgroundColor: "color-mix(in srgb, var(--sufra-red) 8%, white)",
            color: "var(--sufra-red)",
          }}
          className="rounded-xl px-4 py-3 text-sm font-semibold flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* IDLE: Wait for explicit user tap before requesting camera */}
      {phase === "IDLE" && (
        <div className="rounded-2xl bg-neutral-50 border border-neutral-200 p-6 sm:p-8 flex flex-col items-center text-center space-y-5">
          {/* Card frame preview guide */}
          <div
            className="w-full max-w-sm aspect-[85.6/54] rounded-xl bg-neutral-200/60 border-2 border-dashed border-neutral-400 relative flex items-center justify-center p-4"
            aria-hidden="true"
          >
            <span className="absolute top-2 start-2 w-5 h-5 border-t-[3px] border-s-[3px] border-[var(--sufra-yellow)] rounded-ts-md" />
            <span className="absolute top-2 end-2 w-5 h-5 border-t-[3px] border-e-[3px] border-[var(--sufra-yellow)] rounded-te-md" />
            <span className="absolute bottom-2 start-2 w-5 h-5 border-b-[3px] border-s-[3px] border-[var(--sufra-yellow)] rounded-bs-md" />
            <span className="absolute bottom-2 end-2 w-5 h-5 border-b-[3px] border-e-[3px] border-[var(--sufra-yellow)] rounded-be-md" />
            <div className="space-y-1">
              <Camera className="w-7 h-7 mx-auto text-neutral-600" />
              <p className="text-xs font-bold text-neutral-700">{labels.sideLabel}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleOpenCamera()}
            style={{ backgroundColor: "var(--sufra-yellow)" }}
            className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2.5 text-black font-bold text-sm sm:text-base px-8 py-3 rounded-full cursor-pointer transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
          >
            <Camera className="w-5 h-5" aria-hidden="true" />
            <span>{labels.openCamera}</span>
          </button>
        </div>
      )}

      {/* LIVE CAMERA WITH BLUR OVERLAY + 85.6:54 FRAME */}
      {phase === "LIVE" && (
        <div className="space-y-4">
          <div className="relative w-full aspect-[3/4] sm:aspect-[4/3] rounded-2xl overflow-hidden bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />

            {/* Blurred dimmed scrim surrounding the transparent card frame */}
            <div className="pointer-events-none absolute inset-0 flex flex-col">
              {/* Top scrim */}
              <div className="flex-1 w-full bg-black/55 [@supports(backdrop-filter:blur(8px))]:bg-black/35 [@supports(backdrop-filter:blur(8px))]:backdrop-blur-md" />

              {/* Middle row: left scrim | sharp card frame | right scrim */}
              <div className="w-full flex items-stretch">
                <div className="w-[7%] sm:w-[19%] bg-black/55 [@supports(backdrop-filter:blur(8px))]:bg-black/35 [@supports(backdrop-filter:blur(8px))]:backdrop-blur-md shrink-0" />

                <div className="w-[86%] sm:w-[62%] aspect-[85.6/54] relative rounded-xl border-2 border-white shrink-0 flex items-start justify-center p-3">
                  {/* Four Yellow L-shaped Corner Brackets */}
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -start-0.5 w-6 h-6 border-t-4 border-s-4 rounded-ss-xl"
                    style={{ borderColor: "var(--sufra-yellow)" }}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -end-0.5 w-6 h-6 border-t-4 border-e-4 rounded-se-xl"
                    style={{ borderColor: "var(--sufra-yellow)" }}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-0.5 -start-0.5 w-6 h-6 border-b-4 border-s-4 rounded-es-xl"
                    style={{ borderColor: "var(--sufra-yellow)" }}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-0.5 -end-0.5 w-6 h-6 border-b-4 border-e-4 rounded-ee-xl"
                    style={{ borderColor: "var(--sufra-yellow)" }}
                  />

                  <span className="inline-block bg-black/60 text-white text-xs sm:text-sm font-bold px-3.5 py-1 rounded-full">
                    {labels.frameHint}
                  </span>
                </div>

                <div className="w-[7%] sm:w-[19%] bg-black/55 [@supports(backdrop-filter:blur(8px))]:bg-black/35 [@supports(backdrop-filter:blur(8px))]:backdrop-blur-md shrink-0" />
              </div>

              {/* Bottom scrim with side label and shutter space */}
              <div className="flex-1 w-full bg-black/55 [@supports(backdrop-filter:blur(8px))]:bg-black/35 [@supports(backdrop-filter:blur(8px))]:backdrop-blur-md flex flex-col items-center justify-start pt-2">
                <span className="text-xs sm:text-sm font-bold text-white/95">
                  {labels.sideLabel}
                </span>
              </div>
            </div>

            {/* Round 64px Shutter Button Bottom-Center */}
            <div className="absolute inset-x-0 bottom-3 flex justify-center z-10">
              <button
                type="button"
                onClick={() => void handleCaptureFrame()}
                aria-label={labels.capture}
                style={{ backgroundColor: "var(--sufra-yellow)" }}
                className="w-16 h-16 rounded-full border-[3px] border-black ring-4 ring-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-offset-2 focus-visible:ring-[var(--sufra-yellow)]"
              >
                <Camera className="w-6 h-6 text-black" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FALLBACK: Permission denied / no camera / insecure context */}
      {phase === "FALLBACK" && (
        <div className="rounded-2xl bg-neutral-50 border border-neutral-200 p-6 space-y-4 text-start">
          <div className="flex items-start gap-3">
            <div
              style={{ backgroundColor: "var(--sufra-red)" }}
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
            >
              <Smartphone className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-black">
                {labels.cameraDeniedTitle}
              </h3>
              <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
                {labels.cameraDeniedBody}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{ backgroundColor: "var(--sufra-yellow)" }}
              className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 text-black font-bold text-sm sm:text-base px-6 py-3 rounded-full cursor-pointer"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              <span>{labels.useDeviceCamera}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleOpenCamera()}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 bg-white border border-neutral-300 text-black font-bold text-sm px-5 py-2.5 rounded-full cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>{labels.openCamera}</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFallbackFileChange}
          />
        </div>
      )}

      {/* PREVIEW: Captured frame with Retake & Next */}
      {phase === "PREVIEW" && previewUrl && (
        <div className="space-y-4">
          <div className="relative w-full aspect-[85.6/54] max-w-lg mx-auto rounded-2xl overflow-hidden border border-neutral-200 bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={labels.sideLabel}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => void handleRetake()}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 bg-white border border-neutral-300 hover:border-black text-black font-bold text-sm sm:text-base px-6 py-2.5 rounded-full cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>{labels.retake}</span>
            </button>

            <button
              type="button"
              disabled={!capturedFile}
              onClick={handleConfirmNext}
              style={{ backgroundColor: "var(--sufra-yellow)" }}
              className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 text-black font-bold text-sm sm:text-base px-8 py-3 rounded-full cursor-pointer disabled:opacity-50"
            >
              <span>{labels.next}</span>
              <NextIcon className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <p className="text-xs text-neutral-500 leading-relaxed">{labels.privacyNote}</p>
    </div>
  );
}
