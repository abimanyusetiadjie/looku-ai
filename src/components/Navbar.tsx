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
    "inline-flex items-center h-9 text-[11px] font-sans font-semibold tracking-[0.14em] uppercase transition-colors whitespace-nowrap border-b-[1.5px] " +
    (active
      ? "text-[#181A18] border-[#181A18]"
      : "text-[#66635E] border-transparent hover:text-[#BA5D38]");

  return (
    <header
      className={
        "sticky top-0 z-40 w-full transition-all duration-200 bg-white/95 backdrop-blur-md " +
        (scrolled
          ? "border-b border-[#E8DFD1] shadow-[0_2px_16px_rgba(24,26,24,0.05)]"
          : "border-b border-[#F0EBE1]")
      }
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-4">
          {/* Left: Desktop Editorial Uppercase Navigation (Exact Luxury 3-Part Layout) */}
          <nav
            aria-label="Navigasi Publik"
            className="hidden lg:flex items-center gap-7 flex-1"
          >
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
                    "inline-flex items-center gap-1 h-9 text-[11px] font-sans font-semibold tracking-[0.14em] uppercase transition-colors whitespace-nowrap border-b-[1.5px] " +
                    (pathname === "/lookbook" || catalogDropdownOpen
                      ? "text-[#181A18] border-[#181A18]"
                      : "text-[#66635E] border-transparent hover:text-[#BA5D38]")
                  }
                >
                  <span>Lookbook</span>
                  <ChevronDown
                    className={`w-3 h-3 transition-transform duration-150 ${
                      catalogDropdownOpen ? "rotate-180 text-[#BA5D38]" : "text-[#8A7A68]"
                    }`}
                    aria-hidden="true"
                  />
                </Link>
              </div>

              {catalogDropdownOpen && (
                <div
                  role="menu"
                  aria-label="Pilih kategori katalog"
                  className="absolute left-0 top-full pt-3 w-[460px] z-50"
                >
                  <div className="rounded-xl bg-white border border-[#E8DFD1] shadow-[0_14px_40px_rgba(24,26,24,0.08)] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between px-2.5 pt-1 pb-2 border-b border-[#F0EBE1]">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A7A68]">
                        5 Kategori Katalog (1.000 SKU)
                      </span>
                      <Link
                        href="/lookbook"
                        onClick={() => setCatalogDropdownOpen(false)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#BA5D38] hover:text-[#181A18]"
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
                          className="group rounded-lg p-2.5 hover:bg-[#FAF8F5] border border-transparent hover:border-[#E8DFD1] transition-all flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#181A18] group-hover:text-[#BA5D38] transition-colors">
                              {cat.label}
                            </div>
                            <div className="text-[11px] text-[#66635E] truncate mt-0.5">
                              {cat.desc}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#FAF8F5] text-[#66635E] group-hover:bg-[#F6E4DC] group-hover:text-[#863E21]">
                            {cat.count}
                          </span>
                        </Link>
                      ))}
                    </div>

                    <Link
                      href="/lookbook"
                      onClick={() => setCatalogDropdownOpen(false)}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#FAF8F5] border border-[#E8DFD1] hover:border-[#181A18] text-[11px] text-[#181A18] transition-colors"
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Scale className="w-3.5 h-3.5 text-[#BA5D38] shrink-0" aria-hidden="true" />
                        <span>Bandingkan 2–3 produk sejenis (Apple-to-Apple)</span>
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
          </nav>

          {/* Mobile Left Hamburger */}
          <div className="flex lg:hidden flex-1">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Tutup Menu" : "Buka Menu"}
              aria-expanded={mobileMenuOpen}
              className="inline-flex items-center justify-center w-9 h-9 -ml-1 rounded-lg hover:bg-[#FAF8F5] text-[#181A18] active:scale-95 transition-all cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5 stroke-[1.6]" />
              ) : (
                <Menu className="w-5 h-5 stroke-[1.6]" />
              )}
            </button>
          </div>

          {/* Center: Iconic Editorial Serif Wordmark (Exact YouTube Video Identity) */}
          <div className="flex justify-center shrink-0">
            <Link
              href="/"
              className="font-serif font-medium text-3xl sm:text-[34px] tracking-[0.04em] text-[#181A18] flex items-baseline select-none leading-none"
            >
              Look<span className="text-[#BA5D38] font-bold">.</span>u
            </Link>
          </div>

          {/* Right: Editorial Utilities (Search + Shortlist + Compact Admin Gate) */}
          <div className="flex items-center justify-end gap-2 sm:gap-4 flex-1 text-[#181A18]">
            <Link
              href="/lookbook"
              aria-label="Cari di Katalog 1.000 SKU"
              title="Cari Produk Katalog"
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-[#FAF8F5] text-[#181A18] hover:text-[#BA5D38] transition-colors"
            >
              <Search className="w-[18px] h-[18px] stroke-[1.6]" />
            </Link>

            <button
              type="button"
              onClick={() => (onOpenSavedDrawer ? onOpenSavedDrawer() : router.push("/profile"))}
              className="relative inline-flex items-center gap-1.5 h-9 px-2.5 rounded-full hover:bg-[#FAF8F5] transition-colors text-[11px] font-semibold uppercase tracking-[0.1em] text-[#181A18] hover:text-[#BA5D38] cursor-pointer"
              aria-label="Buka Shortlist Tersimpan"
              title="Wardrobe & Shortlist Tersimpan"
            >
              <Bookmark className="w-[18px] h-[18px] stroke-[1.6]" />
              <span className="hidden md:inline">Wardrobe</span>
              {savedCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#181A18] text-white text-[10px] font-semibold tabular-nums flex items-center justify-center leading-none">
                  {savedCount}
                </span>
              )}
            </button>

            <Link
              href="/admin"
              title="Masuk ke Portal Eksekutif BI (Khusus Manajemen)"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[#D7CABC] bg-[#FAF8F5] hover:border-[#181A18] hover:bg-[#181A18] hover:text-white text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#2B2620] transition-colors whitespace-nowrap"
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Admin</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-t border-[#E8DFD1] shadow-lg">
          <div className="px-5 py-5 space-y-4 max-h-[calc(100dvh-64px)] overflow-y-auto">
            <div className="space-y-1">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A7A68]">
                Menu Utama
              </div>
              {[
                { name: "Home · AI Stylist", href: "/" },
                { name: "Lookbook · Katalog (1.000 SKU)", href: "/lookbook" },
                { name: "Studio · Padu Padan 4-Slot", href: "/studio" },
                { name: "About · Riset & Arsitektur", href: "/about" },
              ].map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={
                      "flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold uppercase tracking-[0.1em] transition-colors " +
                      (isActive
                        ? "bg-[#FAF8F5] text-[#181A18] border border-[#E8DFD1]"
                        : "text-[#66635E] hover:bg-[#FAF8F5] hover:text-[#181A18]")
                    }
                  >
                    <span>{item.name}</span>
                    {isActive && <span className="w-1.5 h-1.5 rounded-full bg-[#BA5D38]" />}
                  </Link>
                );
              })}

              {/* Mobile 5-Category Quick Links */}
              <div className="pt-2.5 pb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A7A68]">
                Kategori Katalog Cepat
              </div>
              <div className="grid grid-cols-2 gap-1.5 px-1">
                {CATALOG_DROPDOWN_ITEMS.map((cat) => (
                  <Link
                    key={cat.id}
                    href={cat.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2 rounded-lg bg-[#FAF8F5] hover:bg-[#F4EFE6] border border-[#E8DFD1]/70 text-xs font-medium text-[#181A18] flex items-center justify-between"
                  >
                    <span className="truncate">{cat.label}</span>
                    <span className="font-mono text-[10px] text-[#8A7A68]">{cat.count}</span>
                  </Link>
                ))}
              </div>

              <Link
                href="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className={
                  "flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold uppercase tracking-[0.1em] transition-colors mt-1 " +
                  (pathname === "/profile"
                    ? "bg-[#FAF8F5] text-[#181A18] border border-[#E8DFD1]"
                    : "text-[#66635E] hover:bg-[#FAF8F5]")
                }
              >
                <span>Wardrobe &amp; Shortlist</span>
                {savedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#181A18] text-white text-[11px] font-semibold tabular-nums">
                    {savedCount}
                  </span>
                )}
              </Link>
            </div>

            <div className="pt-3 border-t border-[#E8DFD1]">
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#FAF8F5] border border-[#D7CABC] hover:border-[#181A18] text-[#181A18] text-xs font-medium"
              >
                <span className="inline-flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-[#8A7A68]" />
                  <span>Portal Admin &amp; BI Eksekutif</span>
                </span>
                <span className="text-[10px] font-mono uppercase text-[#8A7A68]">Internal</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
