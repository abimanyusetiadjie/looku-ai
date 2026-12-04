"use client";

import React, { useState, useRef, useEffect } from "react";
import { HelpCircle } from "lucide-react";

interface InfoTooltipProps {
  term: string;
  explanation: string;
  align?: "left" | "center" | "right";
  dark?: boolean;
}

/**
 * Accessible hover + click + keyboard (Escape) tooltip for executive BI & IR metrics.
 * Improves Nielsen H2 (Match Between System & Real World) and H10 (Help & Documentation).
 */
export default function InfoTooltip({
  term,
  explanation,
  align = "center",
  dark = false,
}: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onOutside);
    };
  }, [open]);

  const posCls =
    align === "left"
      ? "left-0"
      : align === "right"
      ? "right-0"
      : "left-1/2 -translate-x-1/2";

  return (
    <span
      ref={wrapRef}
      className="relative inline-flex items-center align-middle ml-1 print:hidden"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label={`Penjelasan metrik ${term}`}
        aria-expanded={open}
        className={`inline-flex items-center justify-center w-4 h-4 rounded-full transition-colors cursor-pointer ${
          dark
            ? "text-white/60 hover:text-white"
            : "text-[#8E8A84] hover:text-[#141414]"
        }`}
      >
        <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {open && (
        <span
          role="tooltip"
          className={`absolute bottom-full mb-2 z-50 w-64 sm:w-72 p-2.5 rounded-lg bg-[#141414] text-white text-[11px] leading-relaxed font-normal normal-case tracking-normal shadow-lg border border-white/10 pointer-events-none ${posCls}`}
        >
          <span className="block font-semibold text-[#F0B499] mb-0.5">{term}</span>
          <span className="block text-white/90">{explanation}</span>
        </span>
      )}
    </span>
  );
}
