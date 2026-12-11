"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Bookmark, Menu, X, Lock, ChevronDown, ArrowRight, Scale, Search } from "lucide-react";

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
    "inline-flex items-center h-8 px-3.5 rounded-full text-[12.5px] font-sans font-medium transition-all whitespace-nowrap " +
    (active
      ? "bg-[#B8542F] text-white shadow-[0_2px_10px_rgba(184,84,47,0.34)]"
      : "text-[#3D322B] hover:text-[#1F1713] hover:bg-white/65");

  return (
    <header
      className={
        "sticky top-0 z-40 w-full transition-all duration-200 bg-[#EFE7DA]/95 backdrop-blur-md text-[#2A211C] " +
        (scrolled
          ? "border-b border-[#D8CBB6] shadow-[0_6px_22px_rgba(42,33,28,0.08)]"
          : "border-b border-[#DFD3C1]")
      }
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex items-center justify-between h-[60px] sm:h-16 gap-3 sm:gap-4">
          {/* Left: Warm Champagne-Sand Capsule Navigation */}
          <nav
            aria-label="Navigasi Publik"
            className="hidden lg:flex items-center flex-1"
          >
            <div className="inline-flex items-center gap-0.5 p-1 rounded-full bg-[#E5DAC8]/80 border border-[#D8CBB6]">
              <Link
                href="/"
                aria-current={pathname === "/" ? "page" : undefined}
                className={navLinkCls(pathname === "/")}
              >
                Home
              </Link>

              <Link
                href="/studio"
                aria-current={pathname === "/studio" ? "page" : undefined}
                className={navLinkCls(pathname === "/studio")}
              >
                Studio
              </Link>

              {/* Lookbook / Katalog Interactive 5-Category Dropdown */}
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
                      "inline-flex items-center gap-1 h-8 px-3.5 rounded-full text-[12.5px] font-sans font-medium transition-all whitespace-nowrap " +
                      (pathname === "/lookbook" || catalogDropdownOpen
                        ? "bg-[#B8542F] text-white shadow-[0_2px_10px_rgba(184,84,47,0.34)]"
                        : "text-[#3D322B] hover:text-[#1F1713] hover:bg-white/65")
                    }
                  >
                    <span>Lookbook</span>
                    <ChevronDown
                      className={`w-3 h-3 transition-transform duration-150 ${
                        catalogDropdownOpen
                          ? "rotate-180 text-white"
                          : pathname === "/lookbook"
                            ? "text-white/90"
                            : "text-[#6E5D52]"
                      }`}
                      aria-hidden="true"
                    />
                  </Link>
                </div>

                {catalogDropdownOpen && (
                  <div
                    role="menu"
                    aria-label="Pilih kategori katalog"
                    className="absolute left-0 top-full pt-3 w-[460px] z-50 text-[#2A211C]"
                  >
                    <div className="rounded-2xl bg-[#FDFBF8] border border-[#DFD3C1] shadow-[0_18px_46px_rgba(42,33,28,0.14)] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between px-2.5 pt-1 pb-2 border-b border-[#EFE7DA]">
                        <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#7A6A5E]">
                          5 Kategori Pilihan Amazon Fashion
                        </span>
                        <Link
                          href="/lookbook"
                          onClick={() => setCatalogDropdownOpen(false)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#B8542F] hover:text-[#2A211C]"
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
                            className="group rounded-xl p-2.5 hover:bg-[#F5EFE6] border border-transparent hover:border-[#DFD3C1] transition-all flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#2A211C] group-hover:text-[#B8542F] transition-colors">
                                {cat.label}
                              </div>
                              <div className="text-[11px] text-[#6E5D52] truncate mt-0.5">
                                {cat.desc}
                              </div>
                            </div>
                            <span className="shrink-0 tabular-nums text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#EFE7DA] text-[#5C4E44] group-hover:bg-[#F6E4DC] group-hover:text-[#863E21]">
                              {cat.count}
                            </span>
                          </Link>
                        ))}
                      </div>

                      <Link
                        href="/lookbook"
                        onClick={() => setCatalogDropdownOpen(false)}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#F5EFE6] border border-[#DFD3C1] hover:border-[#2A211C] text-[11.5px] text-[#2A211C] transition-colors"
                      >
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <Scale className="w-3.5 h-3.5 text-[#B8542F] shrink-0" aria-hidden="true" />
                          <span>Bandingkan 2–3 produk Amazon sejenis (Apple-to-Apple)</span>
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              <Link
                href="/about"
                aria-current={pathname === "/about" ? "page" : undefined}
                className={navLinkCls(pathname === "/about")}
              >
                About
              </Link>
            </div>
          </nav>

          {/* Mobile Left Hamburger */}
          <div className="flex lg:hidden flex-1">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Tutup Menu" : "Buka Menu"}
              aria-expanded={mobileMenuOpen}
              className="inline-flex items-center justify-center w-9 h-9 -ml-1 rounded-full bg-white/60 border border-[#D8CBB6] hover:bg-white text-[#2A211C] active:scale-95 transition-all cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-[18px] h-[18px] stroke-[1.8]" />
              ) : (
                <Menu className="w-[18px] h-[18px] stroke-[1.8]" />
              )}
            </button>
          </div>

          {/* Center: Editorial Espresso & Terracotta Brand Wordmark */}
          <div className="flex justify-center shrink-0">
            <Link
              href="/"
              className="font-sans font-semibold text-[22px] sm:text-[25px] tracking-[-0.04em] text-[#2A211C] flex items-baseline select-none leading-none"
            >
              Look<span className="text-[#B8542F]">.</span>u
            </Link>
          </div>

          {/* Right: Warm Editorial Utilities (Search + Lemari + Admin) */}
          <div className="flex items-center justify-end gap-1.5 sm:gap-2.5 flex-1">
            <Link
              href="/lookbook"
              aria-label="Cari di Katalog Amazon Fashion"
              title="Cari Produk Amazon Fashion"
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/65 border border-[#D8CBB6] hover:bg-white text-[#3D322B] hover:text-[#2A211C] transition-colors"
            >
              <Search className="w-[16px] h-[16px] stroke-[1.8]" />
            </Link>

            <button
              type="button"
              onClick={() => (onOpenSavedDrawer ? onOpenSavedDrawer() : router.push("/profile"))}
              className="relative inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-full bg-white/65 border border-[#D8CBB6] hover:bg-white transition-colors text-[12.5px] font-medium text-[#2A211C] cursor-pointer"
              aria-label="Buka Lemari Tersimpan"
              title="Lemari & Koleksi Tersimpan"
            >
              <Bookmark className="w-[15px] h-[15px] stroke-[1.8] text-[#B8542F]" />
              <span className="hidden md:inline">Lemari</span>
              {savedCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#B8542F] text-white text-[10.5px] font-semibold tabular-nums flex items-center justify-center leading-none">
                  {savedCount}
                </span>
              )}
            </button>

            <Link
              href="/admin"
              title="Masuk ke Portal Eksekutif BI (Khusus Manajemen)"
              className="inline-flex items-center gap-1.5 h-9 px-3 sm:px-3.5 rounded-full bg-[#2A211C] hover:bg-[#B8542F] text-[11.5px] sm:text-[12px] font-medium text-[#FAF6EE] transition-colors whitespace-nowrap shadow-[0_2px_8px_rgba(42,33,28,0.16)]"
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Admin</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Mobile Menu Drawer (Warm Champagne-Sand Editorial) */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#F7F1E7] border-t border-[#DFD3C1] shadow-[0_14px_34px_rgba(42,33,28,0.12)]">
          <div className="px-5 py-5 space-y-4 max-h-[calc(100dvh-60px)] overflow-y-auto">
            <div className="space-y-1">
              <div className="px-2 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#7A6A5E]">
                Menu Utama
              </div>
              {[
                { name: "Home · AI Stylist", href: "/" },
                { name: "Lookbook · Koleksi Amazon", href: "/lookbook" },
                { name: "Studio · Padu Padan 4-Slot", href: "/studio" },
                { name: "About · Tentang Look.u", href: "/about" },
              ].map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={
                      "flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-colors " +
                      (isActive
                        ? "bg-[#B8542F] text-white shadow-xs"
                        : "text-[#3D322B] hover:bg-white/75 hover:text-[#2A211C]")
                    }
                  >
                    <span>{item.name}</span>
                    {isActive && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </Link>
                );
              })}

              {/* Mobile 5-Category Quick Links */}
              <div className="pt-3 pb-1 px-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#7A6A5E]">
                Kategori Pilihan Amazon
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {CATALOG_DROPDOWN_ITEMS.map((cat) => (
                  <Link
                    key={cat.id}
                    href={cat.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2 rounded-xl bg-white/80 hover:bg-white border border-[#DFD3C1] text-xs font-medium text-[#2A211C] flex items-center justify-between"
                  >
                    <span className="truncate">{cat.label}</span>
                    <span className="tabular-nums text-[10.5px] text-[#7A6A5E]">{cat.count}</span>
                  </Link>
                ))}
              </div>

              <Link
                href="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className={
                  "flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-colors mt-1.5 " +
                  (pathname === "/profile"
                    ? "bg-[#B8542F] text-white"
                    : "text-[#3D322B] hover:bg-white/75")
                }
              >
                <span>Lemari Tersimpan</span>
                {savedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#2A211C] text-white text-[11px] font-semibold tabular-nums">
                    {savedCount}
                  </span>
                )}
              </Link>
            </div>

            <div className="pt-3 border-t border-[#DFD3C1]">
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#2A211C] text-[#FAF6EE] text-xs font-medium"
              >
                <span className="inline-flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-[#E8A587]" />
                  <span>Portal Admin &amp; BI Eksekutif</span>
                </span>
                <span className="text-[10px] uppercase tracking-wider text-[#D8CBB6]">Internal</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
