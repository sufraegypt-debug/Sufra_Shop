"use client";

import React, { useRef, useState, useCallback } from "react";

export interface SliderIngredient {
  id: string;
  name: string;
  nameAr?: string | null;
  unit: string;
  unitLabelAr?: string | null;
  defaultQuantity: number;
  minQuantity: number;
  maxQuantity: number;
  step: number;
  unitPricePiasters: number;
  stockQuantity: number;
  isActive?: boolean;
}

interface IngredientSliderProps {
  ingredient: SliderIngredient;
  value: number;
  onChange?: (ingredientId: string, nextValue: number) => void;
  locale?: "en" | "ar";
  readOnly?: boolean;
  compact?: boolean;
}

function formatQtyDisplay(qty: number): string {
  const rounded = Math.round(qty * 1000) / 1000;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export default function IngredientSlider({
  ingredient,
  value,
  onChange,
  locale = "en",
  readOnly = false,
  compact = false,
}: IngredientSliderProps) {
  const isRtl = locale === "ar";
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const min = Number(ingredient.minQuantity ?? 0);
  const maxConfigured = Number(ingredient.maxQuantity ?? ingredient.defaultQuantity ?? 1);
  const stock = Number(ingredient.stockQuantity ?? 0);
  const step = Number(ingredient.step || 1);
  const defQty = Number(ingredient.defaultQuantity ?? 1);

  const isOutOfStock =
    ingredient.isActive === false || stock <= 0 || stock < min;

  // Dynamic max clamped to stock & aligned to step
  const rawMax = Math.min(maxConfigured, Math.max(min, stock));
  const stepsPossible = Math.max(0, Math.floor((rawMax - min + 1e-9) / step));
  const effectiveMax = isOutOfStock
    ? maxConfigured
    : Number((min + stepsPossible * step).toFixed(3));

  const disabled = isOutOfStock;
  const clampedValue = disabled
    ? defQty
    : Math.min(effectiveMax, Math.max(min, value));

  const isRemoved = !disabled && min === 0 && clampedValue === 0;

  const span = Math.max(0, effectiveMax - min);
  const ratio =
    span === 0 ? 1 : Math.min(1, Math.max(0, (clampedValue - min) / span));
  const pct = ratio * 100;

  const displayName =
    isRtl && ingredient.nameAr ? ingredient.nameAr : ingredient.name;
  const displayUnit =
    isRtl && ingredient.unitLabelAr ? ingredient.unitLabelAr : ingredient.unit;

  // Delta in piasters & EGP
  const deltaPiasters = Math.round(
    (clampedValue - defQty) * Number(ingredient.unitPricePiasters || 0)
  );
  const deltaEgp = deltaPiasters / 100;
  const showDelta = !disabled && clampedValue !== defQty && deltaPiasters !== 0;

  const snapAndEmit = useCallback(
    (rawVal: number) => {
      if (disabled || readOnly || !onChange) return;
      const bounded = Math.min(effectiveMax, Math.max(min, rawVal));
      const stepped =
        min + Math.round((bounded - min) / step) * step;
      const finalVal = Number(
        Math.min(effectiveMax, Math.max(min, stepped)).toFixed(3)
      );
      onChange(ingredient.id, finalVal);
    },
    [disabled, readOnly, onChange, effectiveMax, min, step, ingredient.id]
  );

  const updateFromClientX = useCallback(
    (clientX: number) => {
      if (!trackRef.current || disabled || readOnly || span === 0) return;
      const rect = trackRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      let progress = (clientX - rect.left) / rect.width;
      if (isRtl) {
        progress = 1 - progress;
      }
      const clampedProgress = Math.min(1, Math.max(0, progress));
      const target = min + clampedProgress * span;
      snapAndEmit(target);
    },
    [disabled, readOnly, span, isRtl, min, snapAndEmit]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || readOnly || span === 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled || readOnly || span === 0) return;
    const stepForward = isRtl ? "ArrowLeft" : "ArrowRight";
    const stepBackward = isRtl ? "ArrowRight" : "ArrowLeft";

    if (e.key === stepForward || e.key === "ArrowUp") {
      e.preventDefault();
      snapAndEmit(clampedValue + step);
    } else if (e.key === stepBackward || e.key === "ArrowDown") {
      e.preventDefault();
      snapAndEmit(clampedValue - step);
    } else if (e.key === "Home") {
      e.preventDefault();
      snapAndEmit(min);
    } else if (e.key === "End") {
      e.preventDefault();
      snapAndEmit(effectiveMax);
    } else if (e.key === "PageUp") {
      e.preventDefault();
      snapAndEmit(clampedValue + step * 5);
    } else if (e.key === "PageDown") {
      e.preventDefault();
      snapAndEmit(clampedValue - step * 5);
    }
  };

  const formattedDelta =
    deltaEgp > 0
      ? `+${Number.isInteger(deltaEgp) ? deltaEgp : deltaEgp.toFixed(2)} ${isRtl ? "ج.م" : "EGP"}`
      : `${Number.isInteger(deltaEgp) ? deltaEgp : deltaEgp.toFixed(2)} ${isRtl ? "ج.م" : "EGP"}`;

  return (
    <div
      className={`${compact ? "pt-1" : "py-2.5"} select-none ${
        disabled ? "opacity-40 pointer-events-none" : ""
      }`}
    >
      {/* Top Row: Name + Removed/Out-of-stock Tag (hidden in compact card mode) */}
      {!compact && (
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`text-[14px] font-semibold truncate ${
                isRemoved ? "line-through text-[#6B6B6B]" : "text-[#111111]"
              }`}
            >
              {displayName}
            </span>
            {isRemoved && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F4F4F4] text-[#6B6B6B] border border-[#E8E8E8]">
                {isRtl ? "مشيل" : "removed"}
              </span>
            )}
          </div>
          {disabled && (
            <span className="text-[11px] font-semibold text-[#ED1C24] shrink-0">
              {isRtl ? "خلص من المخزن" : "Out of stock"}
            </span>
          )}
        </div>
      )}

      {/* Track + Right Quantity Column */}
      <div className={`flex items-center ${compact ? "gap-2.5" : "gap-4"}`}>
        {/* Track wrapper: >=44px tall touch target on mobile */}
        <div
          ref={trackRef}
          role="slider"
          tabIndex={disabled || readOnly ? -1 : 0}
          aria-label={displayName}
          aria-valuemin={min}
          aria-valuemax={effectiveMax}
          aria-valuenow={clampedValue}
          aria-valuetext={`${formatQtyDisplay(clampedValue)} ${displayUnit}`}
          aria-disabled={disabled}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
          className={`relative flex-1 min-h-[44px] flex items-center touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ED1C24] rounded-md ${
            disabled || readOnly ? "cursor-default" : "cursor-pointer"
          }`}
        >
          {/* Base 4px track (#EEEEEE) */}
          <div className="relative w-full h-[4px] rounded-full bg-[#EEEEEE] overflow-hidden">
            {/* Filled track in brand red from min position (inset-inline-start) */}
            <div
              className="absolute inset-y-0 start-0 bg-[#ED1C24] rounded-full"
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Handle Knob: 24px mobile, 20px desktop, white fill, 2px red border */}
          <div
            className="absolute top-1/2 -translate-y-1/2 w-6 h-6 md:w-5 md:h-5 rounded-full bg-white border-2 border-[#ED1C24] transition-transform"
            style={{
              insetInlineStart: `calc(${pct}% - 10px)`,
            }}
          />
        </div>

        {/* Vertically centered quantity + unit (LTR-safe digits) */}
        <div className={`shrink-0 text-end ${compact ? "min-w-[54px]" : "min-w-[78px]"}`}>
          <span
            dir="ltr"
            className="inline-flex items-baseline gap-1 font-bold tabular-nums"
          >
            <span className={`${compact ? "text-[13px]" : "text-[15px]"} font-bold text-[#111111]`}>
              {formatQtyDisplay(clampedValue)}
            </span>
            <span className={`${compact ? "text-[11px]" : "text-[12px]"} font-normal text-[#6B6B6B]`}>
              {displayUnit}
            </span>
          </span>
        </div>
      </div>

      {/* Price Delta Chip — hidden when compact or when quantity equals default */}
      {!compact && showDelta && (
        <div className="mt-1 flex">
          <span
            dir="ltr"
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
              deltaPiasters > 0
                ? "bg-[#ED1C24]/10 text-[#ED1C24]"
                : "bg-[#F4F4F4] text-[#6B6B6B]"
            }`}
          >
            {formattedDelta}
          </span>
        </div>
      )}
    </div>
  );
}
