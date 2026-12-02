"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Bookmark,
  Menu,
  X,
  Palette,
  ChevronDown,
  BookOpen,
  Layers,
  ClipboardCheck,
  FileSpreadsheet,
  TrendingUp,
} from "lucide-react";

interface NavbarProps {
  onOpenSavedDrawer?: () => void;
  onOpenQuiz?: () => void;
}

const PRIMARY_LINKS = [
  { name: "Beranda", href: "/" },
  { name: "Analitik ML", href: "/analytics" },
  { name: "Katalog", href: "/lookbook" },
  { name: "Studio", href: "/studio" },
];

const RESEARCH_LINKS = [
  {
    name: "Ringkasan & 3 Divisi",
    desc: "Peta Tim, Dataset UCSD & Benchmark RAG",
    href: "/about",
    icon: BookOpen,
  },
  {
    name: "UI/UX & Heuristik",
    desc: "Anggota 2 · Design System & 10 Heuristik",
    href: "/ux",
    icon: Layers,
  },
  {
    name: "Dashboard SUS",
    desc: "Anggota 3 · Rekap SUS & ISO 9241-11",
    href: "/sus",
    icon: ClipboardCheck,
  },
  {
    name: "Isi Kuesioner SUS",
    desc: "Formulir Responden Evaluasi Lapangan",
    href: "/kuesioner",
    icon: FileSpreadsheet,
  },
];

export default function Navbar({ onOpenSavedDrawer, onOpenQuiz }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [researchOpen, setResearchOpen] = useState(false);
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
    const syncSaved = () => {
      try {
        const raw = localStorage.getItem("looku_saved_outfits");
        setSavedCount(raw ? JSON.parse(raw).length : 0);
      } catch {
        setSavedCount(0);
      }
    };

    syncSaved();
    window.addEventListener("storage", syncSaved);
    window.addEventListener("looku_saved_updated", syncSaved);
    window.addEventListener("looku_saved_outfits_updated", syncSaved);
    return () => {
      window.removeEventListener("storage", syncSaved);
      window.removeEventListener("looku_saved_updated", syncSaved);
      window.removeEventListener("looku_saved_outfits_updated", syncSaved);
    };
  }, []);

  useEffect(() => {
    setResearchOpen(false);
    setMobileMenuOpen(false);
  }, [pathname]);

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
          {/* Left: Clean Modern Brand Wordmark + Subtle B2B Tag */}
          <Link
            href="/"
            className="inline-flex items-center gap-2 select-none shrink-0"
          >
            <span className="font-sans font-semibold text-[22px] sm:text-2xl tracking-[-0.04em] text-[#141414] flex items-baseline">
              look<span className="text-[#B85D3B]">.</span>u
            </span>
            <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-[#FAF9F7] border border-black/[0.08] text-[10px] font-mono font-semibold text-[#66635E] tracking-tight">
              B2B
            </span>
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
                            ? "bg-[#FAF9F7] text-[#141414]"
                            : "hover:bg-[#FAF9F7] text-[#141414]")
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

          {/* Right: B2B Primary CTA (Simulator ML) + Shortlist + Mobile Drawer */}
          <div className="flex items-center gap-2 sm:gap-2.5 text-[#141414]">
            <Link
              href={pathname === "/analytics" ? "/lookbook" : "/analytics"}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              <TrendingUp className="w-3.5 h-3.5 text-[#E6B39A]" />
              <span className="hidden sm:inline">
                {pathname === "/analytics" ? "Katalog 1.000 SKU" : "Simulator ML"}
              </span>
              <span className="sm:hidden">ML</span>
            </Link>

            <button
              type="button"
              onClick={() => (onOpenSavedDrawer ? onOpenSavedDrawer() : router.push("/profile"))}
              className="relative inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg hover:bg-black/[0.04] transition-colors text-xs font-medium text-[#141414] cursor-pointer"
              aria-label="Buka Shortlist Tersimpan"
              title="Shortlist Bundling Tersimpan"
            >
              <Bookmark className="w-4 h-4 stroke-[1.75]" />
              <span className="hidden xl:inline">Shortlist</span>
              {savedCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#B85D3B] text-white text-[10px] font-semibold tabular-nums flex items-center justify-center leading-none">
                  {savedCount}
                </span>
              )}
            </button>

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
                Platform B2B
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
                        ? "bg-[#FAF9F7] text-[#141414] font-semibold"
                        : "text-[#4A4844] hover:bg-[#FAF9F7]")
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
                    ? "bg-[#FAF9F7] text-[#141414] font-semibold"
                    : "text-[#4A4844] hover:bg-[#FAF9F7]")
                }
              >
                <span>Shortlist &amp; Bundling</span>
                {savedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#B85D3B] text-white text-[11px] font-semibold tabular-nums">
                    {savedCount}
                  </span>
                )}
              </Link>
            </div>

            <div className="pt-3 border-t border-black/[0.06] space-y-1">
              <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8E8A84]">
                Riset 3 Divisi &amp; Evaluasi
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
                        ? "bg-[#FAF9F7] text-[#141414] font-semibold"
                        : "text-[#4A4844] hover:bg-[#FAF9F7]")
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

            {/* Secondary Tool: Personal Color */}
            <div className="pt-3 border-t border-black/[0.06]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (onOpenQuiz) onOpenQuiz();
                  else router.push("/studio");
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#FAF9F7] text-xs font-medium text-[#4A4844] hover:text-[#141414] cursor-pointer"
              >
                <Palette className="w-4 h-4 text-[#B85D3B]" />
                <span>Personal Color Fit Check (Fitur Tambahan Studio)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
