"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Bookmark, Menu, X, Lock } from "lucide-react";

interface NavbarProps {
  onOpenSavedDrawer?: () => void;
}

const PUBLIC_LINKS = [
  { name: "Beranda", href: "/" },
  { name: "Katalog", href: "/lookbook" },
  { name: "Studio", href: "/studio" },
  { name: "Kuesioner", href: "/kuesioner" },
  { name: "Tentang", href: "/about" },
];

export default function Navbar({ onOpenSavedDrawer }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [savedCount, setSavedCount] = useState<number>(0);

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
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <header
      className={
        "sticky top-0 z-40 w-full transition-colors duration-200 bg-white/95 backdrop-blur-md " +
        (scrolled ? "border-b border-black/10 shadow-[0_1px_12px_rgba(0,0,0,0.03)]" : "border-b border-black/[0.06]")
      }
    >
      <div className="max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-4">
          {/* Left: Clean Brand Wordmark */}
          <Link href="/" className="inline-flex items-center gap-2 select-none shrink-0">
            <span className="font-sans font-semibold text-[22px] sm:text-2xl tracking-[-0.04em] text-[#141414] flex items-baseline">
              look<span className="text-[#B85D3B]">.</span>u
            </span>
          </Link>

          {/* Center: Clean Public Navigation ONLY */}
          <nav
            aria-label="Navigasi Publik"
            className="hidden lg:flex items-center justify-center gap-1"
          >
            {PUBLIC_LINKS.map((item) => {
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
          </nav>

          {/* Right: Shortlist + Subtle Admin Portal Gate + Mobile Menu */}
          <div className="flex items-center gap-2 sm:gap-2.5 text-[#141414]">
            <button
              type="button"
              onClick={() => (onOpenSavedDrawer ? onOpenSavedDrawer() : router.push("/profile"))}
              className="relative inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg hover:bg-black/[0.04] transition-colors text-xs font-medium text-[#141414] cursor-pointer"
              aria-label="Buka Shortlist Tersimpan"
              title="Outfit & Shortlist Tersimpan"
            >
              <Bookmark className="w-4 h-4 stroke-[1.75]" />
              <span className="hidden sm:inline">Shortlist</span>
              {savedCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#B85D3B] text-white text-[10px] font-semibold tabular-nums flex items-center justify-center leading-none">
                  {savedCount}
                </span>
              )}
            </button>

            <Link
              href="/admin"
              title="Masuk ke Portal Eksekutif & BI Dashboard (Khusus Manajemen)"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-black/12 bg-[#FAF9F7] hover:bg-[#141414] hover:text-white hover:border-[#141414] text-xs font-medium text-[#141414] transition-colors whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Portal Admin</span>
              <span className="sm:hidden">Admin</span>
            </Link>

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

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-t border-black/[0.06] shadow-lg animate-[lookuFadeIn_150ms_ease-out]">
          <div className="px-5 py-4 space-y-4 max-h-[calc(100dvh-64px)] overflow-y-auto">
            <div className="space-y-1">
              <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8E8A84]">
                Eksplorasi Publik
              </div>
              {PUBLIC_LINKS.map((item) => {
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
                <span>Shortlist Tersimpan</span>
                {savedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#B85D3B] text-white text-[11px] font-semibold tabular-nums">
                    {savedCount}
                  </span>
                )}
              </Link>
            </div>

            <div className="pt-3 border-t border-black/[0.06]">
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#141414] text-white text-sm font-medium"
              >
                <span className="inline-flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#F0B499]" />
                  <span>Portal Admin &amp; BI Eksekutif</span>
                </span>
                <span className="text-[10px] font-mono uppercase text-white/60">Internal</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
