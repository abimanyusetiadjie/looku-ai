"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  ShoppingBag,
  Menu,
  X,
  Palette,
  ChevronDown,
  BookOpen,
  Layers,
  ClipboardCheck,
  FileSpreadsheet,
} from "lucide-react";

interface NavbarProps {
  onOpenSavedDrawer?: () => void;
  onOpenQuiz?: () => void;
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

const PRIMARY_LINKS = [
  { name: "Asisten AI", href: "/" },
  { name: "Studio", href: "/studio" },
  { name: "Katalog", href: "/lookbook" },
  { name: "Analitik", href: "/analytics" },
];

const RESEARCH_LINKS = [
  {
    name: "Ringkasan & Benchmark",
    desc: "Arsitektur Hybrid RAG & 3 Divisi",
    href: "/about",
    icon: BookOpen,
  },
  {
    name: "UI/UX & Heuristik",
    desc: "Design System & Evaluasi Nielsen",
    href: "/ux",
    icon: Layers,
  },
  {
    name: "Dashboard SUS",
    desc: "Analisis Kepuasan Pengguna",
    href: "/sus",
    icon: ClipboardCheck,
  },
  {
    name: "Isi Kuesioner SUS",
    desc: "Formulir Responden Evaluasi",
    href: "/kuesioner",
    icon: FileSpreadsheet,
  },
];

export default function Navbar({ onOpenSavedDrawer, onOpenQuiz }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [researchOpen, setResearchOpen] = useState(false);
  const [personalColor, setPersonalColor] = useState<SkinToneInfo | null>(null);
  const [savedCount, setSavedCount] = useState<number>(0);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const handleScroll = () => {
      const next = window.scrollY > 12;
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
    const syncSaved = () => {
      try {
        const raw = localStorage.getItem("looku_saved_outfits");
        setSavedCount(raw ? JSON.parse(raw).length : 0);
      } catch {
        setSavedCount(0);
      }
    };

    syncColor();
    syncSaved();
    window.addEventListener("storage", syncColor);
    window.addEventListener("storage", syncSaved);
    window.addEventListener("looku_personal_color_updated", syncColor);
    window.addEventListener("looku_saved_updated", syncSaved);
    window.addEventListener("looku_saved_outfits_updated", syncSaved);
    return () => {
      window.removeEventListener("storage", syncColor);
      window.removeEventListener("storage", syncSaved);
      window.removeEventListener("looku_personal_color_updated", syncColor);
      window.removeEventListener("looku_saved_updated", syncSaved);
      window.removeEventListener("looku_saved_outfits_updated", syncSaved);
    };
  }, []);

  // Close menus on route change
  useEffect(() => {
    setResearchOpen(false);
    setMobileMenuOpen(false);
  }, [pathname]);

  // Close desktop dropdown on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setResearchOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setResearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const isResearchActive = RESEARCH_LINKS.some((r) => pathname === r.href);

  return (
    <header
      className={
        "sticky top-0 z-40 w-full transition-colors duration-200 bg-white/95 backdrop-blur-md " +
        (scrolled ? "border-b border-black/10 shadow-[0_1px_12px_rgba(0,0,0,0.03)]" : "border-b border-black/[0.06]")
      }
    >
      <div className="max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-4">
          {/* Left: Clean Modern Brand Wordmark */}
          <Link
            href="/"
            className="font-sans font-semibold text-[22px] sm:text-2xl tracking-[-0.04em] text-[#141414] flex items-baseline select-none shrink-0"
          >
            look<span className="text-[#B85D3B]">.</span>u
          </Link>

          {/* Center: Clean Desktop Navigation + Riset Dropdown */}
          <nav
            aria-label="Navigasi Utama"
            className="hidden lg:flex items-center justify-center gap-1"
          >
            {PRIMARY_LINKS.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={
                    "inline-flex items-center h-9 px-3.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap " +
                    (isActive
                      ? "text-[#141414] bg-black/[0.05] font-semibold"
                      : "text-[#66635E] hover:text-[#141414] hover:bg-black/[0.03]")
                  }
                >
                  {item.name}
                </Link>
              );
            })}

            {/* Dropdown: Riset & Evaluasi */}
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setResearchOpen((v) => !v)}
                aria-expanded={researchOpen}
                aria-haspopup="menu"
                className={
                  "inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer " +
                  (isResearchActive || researchOpen
                    ? "text-[#141414] bg-black/[0.05] font-semibold"
                    : "text-[#66635E] hover:text-[#141414] hover:bg-black/[0.03]")
                }
              >
                <span>Riset</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    researchOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {researchOpen && (
                <div
                  role="menu"
                  className="absolute left-1/2 -translate-x-1/2 top-[calc(100%+8px)] w-72 rounded-2xl bg-white border border-black/10 shadow-[0_14px_40px_-8px_rgba(20,20,20,0.14)] p-2 animate-[lookuFadeIn_120ms_ease-out]"
                >
                  {RESEARCH_LINKS.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        onClick={() => setResearchOpen(false)}
                        className={
                          "flex items-start gap-3 px-3 py-2.5 rounded-xl transition-colors " +
                          (active
                            ? "bg-[#FAF8F5] text-[#141414]"
                            : "hover:bg-[#FAF8F5] text-[#141414]")
                        }
                      >
                        <div
                          className={
                            "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 " +
                            (active
                              ? "bg-[#141414] text-white"
                              : "bg-black/[0.04] text-[#66635E]")
                          }
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[#141414] leading-snug">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-[#66635E] leading-snug mt-0.5">
                            {item.desc}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          {/* Right: Personal Color + Lemari + Mobile Menu */}
          <div className="flex items-center gap-2 sm:gap-2.5 text-[#141414]">
            {personalColor ? (
              <button
                type="button"
                onClick={() => (onOpenQuiz ? onOpenQuiz() : router.push("/?quiz=true"))}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-[#FAF8F5] hover:bg-[#F3ECE0] border border-black/10 transition-colors text-xs font-medium text-[#141414] cursor-pointer"
                title="Profil warna kulit aktif. Klik untuk ubah."
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                  style={{ backgroundColor: personalColor.hex }}
                />
                <span className="hidden sm:inline font-medium">{personalColor.label}</span>
                <span className="text-[11px] text-[#66635E] hidden md:inline">
                  · {personalColor.undertone}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => (onOpenQuiz ? onOpenQuiz() : router.push("/?quiz=true"))}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-[#FAF8F5] hover:bg-[#F3ECE0] border border-black/10 text-xs font-medium text-[#141414] transition-colors cursor-pointer"
                title="Cari tahu palet warna terbaikmu"
              >
                <Palette className="w-3.5 h-3.5 text-[#B85D3B]" />
                <span className="hidden sm:inline">Tes Warna</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => (onOpenSavedDrawer ? onOpenSavedDrawer() : router.push("/profile"))}
              className="relative inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-full hover:bg-black/[0.04] transition-colors text-xs font-medium text-[#141414] cursor-pointer"
              aria-label="Buka Lemari Tersimpan"
              title="Lemari Tersimpan"
            >
              <ShoppingBag className="w-4 h-4 stroke-[1.75]" />
              <span className="hidden xl:inline">Lemari</span>
              {savedCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#B85D3B] text-white text-[10px] font-semibold tabular-nums flex items-center justify-center leading-none">
                  {savedCount}
                </span>
              )}
            </button>

            {/* Mobile Drawer Trigger (Riset & Navigasi Lengkap) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Tutup Menu" : "Buka Menu"}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg hover:bg-black/[0.05] text-[#141414] active:scale-95 transition-all cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5 stroke-[1.75]" />
              ) : (
                <Menu className="w-5 h-5 stroke-[1.75]" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Clean Grouped Menu Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-t border-black/[0.06] shadow-lg animate-[lookuFadeIn_150ms_ease-out]">
          <div className="px-5 py-4 space-y-5 max-h-[calc(100dvh-64px)] overflow-y-auto">
            <div className="space-y-1">
              <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8E8A84]">
                Produk
              </div>
              {PRIMARY_LINKS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={
                      "flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors " +
                      (isActive
                        ? "bg-[#FAF8F5] text-[#141414] font-semibold"
                        : "text-[#4A4844] hover:bg-[#FAF8F5]")
                    }
                  >
                    <span>{item.name}</span>
                    {isActive && <span className="w-1.5 h-1.5 rounded-full bg-[#B85D3B]" />}
                  </Link>
                );
              })}
              <Link
                href="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className={
                  "flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors " +
                  (pathname === "/profile"
                    ? "bg-[#FAF8F5] text-[#141414] font-semibold"
                    : "text-[#4A4844] hover:bg-[#FAF8F5]")
                }
              >
                <span>Lemari Digital</span>
                {savedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#B85D3B] text-white text-[11px] font-semibold tabular-nums">
                    {savedCount}
                  </span>
                )}
              </Link>
            </div>

            <div className="pt-3 border-t border-black/[0.06] space-y-1">
              <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8E8A84]">
                Riset &amp; Evaluasi
              </div>
              {RESEARCH_LINKS.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={
                      "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors " +
                      (isActive
                        ? "bg-[#FAF8F5] text-[#141414] font-semibold"
                        : "text-[#4A4844] hover:bg-[#FAF8F5]")
                    }
                  >
                    <Icon className="w-4 h-4 text-[#66635E] shrink-0" />
                    <div className="min-w-0">
                      <div className="leading-snug">{item.name}</div>
                      <div className="text-[11px] text-[#8E8A84] font-normal">{item.desc}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
