"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { ShoppingBag, Menu, X, Palette } from "lucide-react";

interface NavbarProps {
  onOpenSavedDrawer?: () => void;
  onOpenQuiz?: () => void;
  onOpenCatalog?: () => void;
  onOpenHistory?: () => void;
}

interface SkinToneInfo {
  id: string;
  label: string;
  undertone: string;
  hex: string;
}

const SKIN_TONE_MAP: Record<string, SkinToneInfo> = {
  fair: { id: "fair", label: "Putih Gading", undertone: "Cool", hex: "#F7E6D8" },
  fair_porcelain: { id: "fair", label: "Putih Gading", undertone: "Cool", hex: "#F7E6D8" },
  "putih-gading": { id: "fair", label: "Putih Gading", undertone: "Cool", hex: "#F7E6D8" },
  putih_gading: { id: "fair", label: "Putih Gading", undertone: "Cool", hex: "#F7E6D8" },
  light: { id: "light", label: "Kuning Langsat", undertone: "Neutral", hex: "#EAD0B3" },
  light_medium: { id: "light", label: "Kuning Langsat", undertone: "Neutral", hex: "#EAD0B3" },
  "kuning-langsat": { id: "light", label: "Kuning Langsat", undertone: "Neutral", hex: "#EAD0B3" },
  kuning_langsat: { id: "light", label: "Kuning Langsat", undertone: "Neutral", hex: "#EAD0B3" },
  medium: { id: "medium", label: "Sawo Matang", undertone: "Warm", hex: "#C78E5F" },
  sawo_matang: { id: "medium", label: "Sawo Matang", undertone: "Warm", hex: "#C78E5F" },
  "sawo-matang": { id: "medium", label: "Sawo Matang", undertone: "Warm", hex: "#C78E5F" },
  tan: { id: "tan", label: "Eksotis Tropis", undertone: "Warm", hex: "#9E6738" },
  tan_exotic: { id: "tan", label: "Eksotis Tropis", undertone: "Warm", hex: "#9E6738" },
  "tan-eksotis": { id: "tan", label: "Eksotis Tropis", undertone: "Warm", hex: "#9E6738" },
  tan_eksotis: { id: "tan", label: "Eksotis Tropis", undertone: "Warm", hex: "#9E6738" },
  deep: { id: "deep", label: "Deep Bronze", undertone: "Deep", hex: "#5D3B22" },
  dark_ebony: { id: "deep", label: "Deep Bronze", undertone: "Deep", hex: "#5D3B22" },
};

const NAV_LINKS = [
  { name: "Beranda", href: "/" },
  { name: "Studio", href: "/studio" },
  { name: "Katalog", href: "/lookbook" },
  { name: "Lemari", href: "/profile?tab=wardrobe" },
  { name: "Riset", href: "/about" },
];

export default function Navbar({ onOpenSavedDrawer, onOpenQuiz }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [personalColor, setPersonalColor] = useState<SkinToneInfo | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const handleScroll = () => {
      const next = window.scrollY > 20;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const syncColor = () => {
      try {
        const stored = localStorage.getItem("looku_personal_color");
        if (stored && SKIN_TONE_MAP[stored]) {
          setPersonalColor(SKIN_TONE_MAP[stored]);
        } else {
          setPersonalColor(null);
        }
      } catch {
        setPersonalColor(null);
      }
    };
    syncColor();
    window.addEventListener("storage", syncColor);
    window.addEventListener("looku_personal_color_updated", syncColor);
    return () => {
      window.removeEventListener("storage", syncColor);
      window.removeEventListener("looku_personal_color_updated", syncColor);
    };
  }, []);

  const activeTabName = NAV_LINKS.find((item) => pathname === item.href.split("?")[0])?.name;

  return (
    <header
      className={
        "sticky top-0 z-40 w-full transition-colors duration-200 bg-white/95 backdrop-blur-sm " +
        (scrolled ? "border-b border-black/10" : "border-b border-black/[0.06]")
      }
    >
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center h-14 sm:h-16 gap-4">
          {/* Desktop Left Navigation — Clean Single-Line Luxury Links */}
          <nav aria-label="Navigasi Utama" className="hidden lg:flex items-center gap-1 xl:gap-2 min-w-0">
            {NAV_LINKS.map((item) => {
              const isActive = activeTabName === item.name;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={
                    "inline-flex items-center min-h-[44px] px-2.5 xl:px-3 text-[11px] font-sans font-semibold tracking-[0.13em] uppercase whitespace-nowrap shrink-0 transition-colors duration-150 relative group " +
                    (isActive ? "text-[#181A18]" : "text-[#181A18]/55 hover:text-[#181A18]")
                  }
                >
                  <span className="relative py-1">
                    {item.name}
                    <span
                      className={
                        "absolute -bottom-0.5 left-0 right-0 h-[1.5px] bg-[#181A18] origin-left transition-transform duration-200 " +
                        (isActive ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100")
                      }
                    />
                  </span>
                </Link>
              );
            })}
          </nav>

          {/* Mobile Menu Button */}
          <div className="flex lg:hidden items-center">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="p-2 -ml-2 text-[#181A18] active:scale-95 transition-transform"
            >
              {mobileMenuOpen ? <X className="w-5 h-5 stroke-[1.5]" /> : <Menu className="w-5 h-5 stroke-[1.5]" />}
            </button>
          </div>

          {/* Center Logo */}
          <div className="flex justify-center shrink-0 px-2">
            <Link
              href="/"
              className="font-serif font-medium text-3xl sm:text-[34px] tracking-[0.04em] text-[#181A18] flex items-baseline select-none whitespace-nowrap"
            >
              Look<span className="text-terracotta-500 font-bold">.</span>u
            </Link>
          </div>

          {/* Right Actions — Streamlined (Personal Color + Quick Wardrobe) */}
          <div className="flex items-center justify-end gap-2.5 sm:gap-3 text-[#181A18]">
            {personalColor ? (
              <button
                type="button"
                onClick={() => (onOpenQuiz ? onOpenQuiz() : router.push("/?quiz=true"))}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#FAF6EE] hover:bg-[#F3ECE0] border border-[#E8DFD1] transition-colors text-[11px] font-sans font-medium text-charcoal-900 tracking-wide cursor-pointer"
                title="Warna kulit terdiagnosis. Klik untuk re-tes kuis."
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                  style={{ backgroundColor: personalColor.hex }}
                />
                <span className="hidden md:inline font-semibold text-charcoal-900">{personalColor.label}</span>
                <span className="text-[9px] font-mono uppercase text-charcoal-900/60 tracking-wider">
                  {personalColor.undertone}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => (onOpenQuiz ? onOpenQuiz() : router.push("/?quiz=true"))}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF8F5] hover:bg-sand-100 border border-sand-300 text-[11px] font-sans font-semibold text-charcoal-900/80 hover:text-charcoal-900 tracking-wider transition-colors cursor-pointer"
                title="Cari tahu palet warna terbaikmu"
              >
                <Palette className="w-3.5 h-3.5 text-terracotta-500" />
                <span>Tes Warna</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => (onOpenSavedDrawer ? onOpenSavedDrawer() : router.push("/profile?tab=wardrobe"))}
              className="p-2 hover:text-terracotta-500 active:scale-95 transition-colors cursor-pointer"
              aria-label="Buka Lemari Tersimpan"
              title="Lemari Tersimpan"
            >
              <ShoppingBag className="w-5 h-5 stroke-[1.5]" />
            </button>
          </div>
        </div>
      </div>

      {/* Lightweight CSS Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-[#F0EBE1] animate-[lookuFadeIn_150ms_ease-out]">
          <div className="px-4 py-5 flex flex-col gap-4">
            {NAV_LINKS.map((item) => {
              const isActive = activeTabName === item.name;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={
                    "text-sm font-sans tracking-widest uppercase flex items-center justify-between py-1 " +
                    (isActive ? "font-bold text-black" : "font-semibold text-black/60")
                  }
                >
                  <span>{item.name}</span>
                  {isActive && <span className="w-1.5 h-1.5 bg-black rounded-full" />}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
