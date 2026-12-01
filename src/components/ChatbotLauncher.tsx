"use client";

import React, { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";

const FloatingChatbot = dynamic(() => import("./FloatingChatbot"), {
  ssr: false,
  loading: () => (
    <div className="fixed bottom-[84px] md:bottom-6 right-4 md:right-6 z-40">
      <div className="h-12 px-4 rounded-full bg-[#181A18] text-[#FAF8F5] shadow-lg flex items-center gap-2 text-xs font-medium">
        <span className="w-3.5 h-3.5 border-2 border-[#FAF8F5]/30 border-t-[#FAF8F5] rounded-full animate-spin" />
        <span>Memuat AI Stylist...</span>
      </div>
    </div>
  ),
});

/**
 * Ultra-lightweight click-to-load shell for FloatingChatbot.
 * Keeps ~175 KB of chatbot UI, Framer Motion, and camera modules completely off
 * the initial bundle until the user clicks or triggers `looku_open_chatbot`.
 */
export default function ChatbotLauncher() {
  const pathname = usePathname();
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("chat") === "true") {
      setActivated(true);
    }

    const handleOpenEvent = () => setActivated(true);
    window.addEventListener("looku_open_chat", handleOpenEvent);
    window.addEventListener("looku_open_chatbot", handleOpenEvent);
    return () => {
      window.removeEventListener("looku_open_chat", handleOpenEvent);
      window.removeEventListener("looku_open_chatbot", handleOpenEvent);
    };
  }, []);

  // Keep primary visual workspaces clutter-free (no overlapping floating FAB on primary pages)
  if (
    pathname === "/" ||
    pathname?.startsWith("/studio") ||
    pathname?.startsWith("/lookbook") ||
    pathname?.startsWith("/analytics") ||
    pathname?.startsWith("/sus") ||
    pathname?.startsWith("/ux") ||
    pathname?.startsWith("/about") ||
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/kuesioner")
  ) {
    return null;
  }

  if (activated) {
    return <FloatingChatbot initialOpen />;
  }

  return (
    <div className="fixed bottom-[84px] md:bottom-6 right-4 md:right-6 z-40">
      <button
        type="button"
        onClick={() => setActivated(true)}
        aria-label="Buka Look.u AI Stylist Chat"
        className="group h-12 px-4 rounded-full bg-[#181A18] hover:bg-[#C86D51] active:scale-95 text-[#FAF8F5] shadow-lg border border-white/10 flex items-center gap-2 transition-colors duration-200 cursor-pointer"
      >
        <Sparkles className="w-4 h-4 text-[#E6B39A] group-hover:text-white transition-colors" />
        <span className="text-xs font-semibold tracking-wide">AI Stylist</span>
      </button>
    </div>
  );
}
