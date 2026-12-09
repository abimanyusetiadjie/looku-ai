"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { HelpCircle } from "lucide-react";

interface InfoTooltipProps {
  term: string;
  explanation: string;
  align?: "left" | "center" | "right";
  dark?: boolean;
}

/**
 * Accessible hover + click + keyboard (Escape) tooltip rendered via React Portal
 * so it NEVER clips inside overflow-x-auto tables or overflow-hidden cards.
 */
export default function InfoTooltip({
  term,
  explanation,
  align = "center",
  dark = false,
}: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; placeBelow: boolean }>({
    top: 0,
    left: 0,
    placeBelow: false,
  });
  const wrapRef = useRef<HTMLSpanElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = useCallback(() => {
    const el = btnRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const tooltipW = Math.min(288, window.innerWidth - 24);
    const placeBelow = rect.top < 130;

    let left = rect.left + rect.width / 2 - tooltipW / 2;
    if (align === "left") left = rect.left - 8;
    if (align === "right") left = rect.right - tooltipW + 8;

    const clampedLeft = Math.max(12, Math.min(window.innerWidth - tooltipW - 12, left));
    const top = placeBelow ? rect.bottom + 8 : rect.top - 8;

    setCoords({ top, left: clampedLeft, placeBelow });
  }, [align]);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onReposition = () => updatePosition();

    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("scroll", onReposition, true);
    window.addEventListener("resize", onReposition);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("scroll", onReposition, true);
      window.removeEventListener("resize", onReposition);
    };
  }, [open, updatePosition]);

  return (
    <span
      ref={wrapRef}
      className="relative inline-flex items-center align-middle ml-1 print:hidden"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        ref={btnRef}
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
            : "text-[#A8A29E] hover:text-[#BA5D38]"
        }`}
      >
        <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {open &&
        mounted &&
        createPortal(
          <span
            role="tooltip"
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              transform: coords.placeBelow ? "translateY(0)" : "translateY(-100%)",
              width: "min(288px, calc(100vw - 24px))",
              zIndex: 9999,
            }}
            className="p-3 rounded-xl bg-white text-[#181A18] text-[11px] leading-relaxed font-normal normal-case tracking-normal shadow-xl border border-[#E8DFD1] pointer-events-none"
          >
            <span className="block font-semibold text-[#BA5D38] mb-1">{term}</span>
            <span className="block text-[#57534E]">{explanation}</span>
          </span>,
          document.body
        )}
    </span>
  );
}
