"use client";

import React, { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

interface BackToTopButtonProps {
  threshold?: number;
}

/**
 * Non-intrusive floating Back-to-Top control appearing only after deep scrolling.
 * WCAG 2.1 AAA contrast (#FFFFFF on #141414 = 18.42:1), hidden on print.
 */
export default function BackToTopButton({ threshold = 480 }: BackToTopButtonProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > threshold);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Kembali ke atas halaman"
      className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 h-10 px-3.5 rounded-full bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center gap-1.5 shadow-lg border border-white/15 transition-all cursor-pointer print:hidden"
    >
      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Atas</span>
    </button>
  );
}
