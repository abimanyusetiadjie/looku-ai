"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Bookmark, Menu, X, Lock, ChevronDown, ArrowRight, Scale } from "lucide-react";

interface NavbarProps {
  onOpenSavedDrawer?: () => void;
}

const CATALOG_DROPDOWN_ITEMS = [
  {
    id: "atasan",
    label: "Atasan & Baju",
    desc: "Kaos, Blus, Kemeja & Dress",
    count: "300",
    href: "/lookbook?category=atasan",
  },
  {
    id: "bawahan",
    label: "Celana & Rok",
    desc: "Jeans, Chino, Pendek & Rok",
    count: "150",
    href: "/lookbook?category=bawahan",
  },
  {
    id: "outer_hijab",
    label: "Jaket & Outer",
    desc: "Jaket, Blazer, Sweater & Syal",
    count: "180",
    href: "/lookbook?category=outer_hijab",
  },
  {
    id: "sepatu",
    label: "Sepatu",
    desc: "Sneakers, Sandal, Loafers & Boots",
    count: "250",
    href: "/lookbook?category=sepatu",
  },
  {
    id: "aksesoris",
    label: "Tas & Aksesoris",
    desc: "Tas, Dompet & Aksesoris Fashion",
    count: "120",
    href: "/lookbook?category=aksesoris",
  },
];

export default function Navbar({ onOpenSavedDrawer }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [catalogDropdownOpen, setCatalogDropdownOpen] = useState(false);
  const [savedCount, setSavedCount] = useState<number>(0);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    setCatalogDropdownOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        setCatalogDropdownOpen(false);
      }
    };
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCatalogDropdownOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, []);

  const openDropdown = () => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    setCatalogDropdownOpen(true);
  };

  const scheduleCloseDropdown = () => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = setTimeout(() => setCatalogDropdownOpen(false), 140);
  };

  const navLinkCls = (active: boolean) =>
    "inline-flex items-center h-9 px-3.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap " +
    (active
      ? "text-[#141414] bg-blue-50/90 text-blue-700 font-semibold"
      : "text-slate-600 hover:text-[#141414] hover:bg-slate-100/80");

  return (
    <header
      className={
        "sticky top-0 z-40 w-full transition-colors duration-200 bg-white/95 backdrop-blur-md " +
        (scrolled
          ? "border-b border-slate-200/90 shadow-[0_1px_12px_rgba(15,23,42,0.04)]"
          : "border-b border-slate-200/60")
      }
    >
      <div className="max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-4">
          {/* Left: Clean Brand Wordmark (Editorial Ink + Royal Blue Dot) */}
          <Link href="/" className="inline-flex items-center gap-2 select-none shrink-0">
            <span className="font-sans font-semibold text-[22px] sm:text-2xl tracking-[-0.04em] text-[#141414] flex items-baseline">
              look<span className="text-[#2563EB]">.</span>u
            </span>
          </Link>

          {/* Center: Clean Public Navigation + 5-Category Katalog Dropdown */}
          <nav
            aria-label="Navigasi Publik"
            className="hidden lg:flex items-center justify-center gap-1"
          >
            <Link
              href="/"
              aria-current={pathname === "/" ? "page" : undefined}
              className={navLinkCls(pathname === "/")}
            >
              Beranda
            </Link>

            {/* Katalog Interactive 5-Category Dropdown */}
            <div
              ref={dropdownRef}
              className="relative"
              onMouseEnter={openDropdown}
              onMouseLeave={scheduleCloseDropdown}
            >
              <div className="inline-flex items-center">
                <Link
                  href="/lookbook"
                  aria-current={pathname === "/lookbook" ? "page" : undefined}
                  onClick={() => setCatalogDropdownOpen(false)}
                  className={
                    "inline-flex items-center gap-1 h-9 pl-3.5 pr-2.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap " +
                    (pathname === "/lookbook" || catalogDropdownOpen
                      ? "bg-blue-50/90 text-blue-700 font-semibold"
                      : "text-slate-600 hover:text-[#141414] hover:bg-slate-100/80")
                  }
                >
                  <span>Katalog</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      catalogDropdownOpen ? "rotate-180 text-blue-600" : "text-slate-400"
                    }`}
                    aria-hidden="true"
                  />
                </Link>
              </div>

              {catalogDropdownOpen && (
                <div
                  role="menu"
                  aria-label="Pilih kategori katalog"
                  className="absolute left-1/2 -translate-x-1/2 top-full pt-2 w-[460px] z-50"
                >
                  <div className="rounded-2xl bg-white border border-slate-200 shadow-xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between px-2.5 pt-1 pb-2 border-b border-slate-100">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                        5 Kategori Katalog (1.000 SKU)
                      </span>
                      <Link
                        href="/lookbook"
                        onClick={() => setCatalogDropdownOpen(false)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                      >
                        <span>Lihat Semua</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </Link>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {CATALOG_DROPDOWN_ITEMS.map((cat) => (
                        <Link
                          key={cat.id}
                          href={cat.href}
                          role="menuitem"
                          onClick={() => setCatalogDropdownOpen(false)}
                          className="group rounded-xl p-2.5 hover:bg-slate-50 border border-transparent hover:border-slate-200/80 transition-all flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                              {cat.label}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate mt-0.5">
                              {cat.desc}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 group-hover:bg-blue-50 group-hover:text-blue-700">
                            {cat.count}
                          </span>
                        </Link>
                      ))}
                    </div>

                    <Link
                      href="/lookbook"
                      onClick={() => setCatalogDropdownOpen(false)}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-blue-50/70 border border-blue-100 hover:bg-blue-50 text-[11px] text-blue-700 transition-colors"
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Bandingkan 2–3 produk sejenis (Apple-to-Apple)</span>
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/studio"
              aria-current={pathname === "/studio" ? "page" : undefined}
              className={navLinkCls(pathname === "/studio")}
            >
              Studio 4-Slot
            </Link>

            <Link
              href="/about"
              aria-current={pathname === "/about" ? "page" : undefined}
              className={navLinkCls(pathname === "/about")}
            >
              Tentang
            </Link>
          </nav>

          {/* Right: Shortlist + Subtle Compact Admin Gate + Mobile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 text-[#141414]">
            <button
              type="button"
              onClick={() => (onOpenSavedDrawer ? onOpenSavedDrawer() : router.push("/profile"))}
              className="relative inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg hover:bg-slate-100 transition-colors text-xs font-medium text-slate-700 hover:text-[#141414] cursor-pointer"
              aria-label="Buka Shortlist Tersimpan"
              title="Outfit & Shortlist Tersimpan"
            >
              <Bookmark className="w-4 h-4 stroke-[1.75]" />
              <span className="hidden sm:inline">Shortlist</span>
              {savedCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-semibold tabular-nums flex items-center justify-center leading-none">
                  {savedCount}
                </span>
              )}
            </button>

            <Link
              href="/admin"
              title="Masuk ke Portal Eksekutif BI (Khusus Manajemen)"
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-slate-400 hover:text-[#141414] text-xs font-medium text-slate-500 transition-colors whitespace-nowrap"
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Admin</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Tutup Menu" : "Buka Menu"}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg hover:bg-slate-100 text-[#141414] active:scale-95 transition-all cursor-pointer"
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
        <div className="lg:hidden bg-white border-t border-slate-200/80 shadow-lg">
          <div className="px-5 py-4 space-y-4 max-h-[calc(100dvh-64px)] overflow-y-auto">
            <div className="space-y-1">
              <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Menu Utama
              </div>
              {[
                { name: "Beranda", href: "/" },
                { name: "Katalog (1.000 SKU)", href: "/lookbook" },
                { name: "Studio 4-Slot", href: "/studio" },
                { name: "Tentang", href: "/about" },
              ].map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={
                      "flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors " +
                      (isActive
                        ? "bg-blue-50 text-blue-700 font-semibold"
                        : "text-slate-700 hover:bg-slate-50")
                    }
                  >
                    <span>{item.name}</span>
                    {isActive && <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />}
                  </Link>
                );
              })}

              {/* Mobile 5-Category Quick Links */}
              <div className="pt-2 pb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Kategori Katalog Cepat
              </div>
              <div className="grid grid-cols-2 gap-1.5 px-1">
                {CATALOG_DROPDOWN_ITEMS.map((cat) => (
                  <Link
                    key={cat.id}
                    href={cat.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2 rounded-lg bg-slate-50 hover:bg-blue-50 text-xs font-medium text-slate-700 hover:text-blue-700 flex items-center justify-between"
                  >
                    <span className="truncate">{cat.label}</span>
                    <span className="font-mono text-[10px] text-slate-400">{cat.count}</span>
                  </Link>
                ))}
              </div>

              <Link
                href="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className={
                  "flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors mt-1 " +
                  (pathname === "/profile"
                    ? "bg-blue-50 text-blue-700 font-semibold"
                    : "text-slate-700 hover:bg-slate-50")
                }
              >
                <span>Shortlist Tersimpan</span>
                {savedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[11px] font-semibold tabular-nums">
                    {savedCount}
                  </span>
                )}
              </Link>
            </div>

            <div className="pt-3 border-t border-slate-200/80">
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-medium"
              >
                <span className="inline-flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-slate-500" />
                  <span>Portal Admin &amp; BI Eksekutif</span>
                </span>
                <span className="text-[10px] font-mono uppercase text-slate-400">Internal</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
