"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Bookmark,
  Menu,
  X,
  Lock,
  ChevronDown,
  ArrowRight,
  Scale,
  Search,
  Sparkles,
  ShoppingBag,
  Layers,
  Info,
} from "lucide-react";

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
  const [mobileCategoriesOpen, setMobileCategoriesOpen] = useState(true);
  const [drawerDragX, setDrawerDragX] = useState(0);
  const [catalogDropdownOpen, setCatalogDropdownOpen] = useState(false);
  const [savedCount, setSavedCount] = useState<number>(0);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const mobileDrawerRef = useRef<HTMLElement | null>(null);
  const mobileToggleRef = useRef<HTMLButtonElement | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
  const outsideTapRef = useRef<{ x: number; y: number } | null>(null);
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

  // Allow full native scrolling/dragging behind the partial drawer, while a clean tap outside closes it
  useEffect(() => {
    if (!mobileMenuOpen) {
      setDrawerDragX(0);
      return;
    }

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        mobileDrawerRef.current?.contains(target) ||
        mobileToggleRef.current?.contains(target)
      ) {
        outsideTapRef.current = null;
        return;
      }
      outsideTapRef.current = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const start = outsideTapRef.current;
      outsideTapRef.current = null;
      if (!start) return;
      const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
      // Close ONLY on a stationary tap (< 10px); drags/scrolls keep background scrolling unobstructed
      if (dist < 10) {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("pointerup", onPointerUp, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerup", onPointerUp);
    };
  }, [mobileMenuOpen]);

  const handleDrawerTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    const t = e.touches[0];
    if (!t) return;
    swipeStartRef.current = { x: t.clientX, y: t.clientY, active: true };
  };

  const handleDrawerTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    const start = swipeStartRef.current;
    const t = e.touches[0];
    if (!start.active || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    // Engage horizontal swipe-to-close only when clearly swiping left (never block vertical menu scroll)
    if (dx < -8 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      setDrawerDragX(Math.max(-280, dx));
    } else if (Math.abs(dy) > Math.abs(dx) && drawerDragX === 0) {
      swipeStartRef.current.active = false;
    }
  };

  const handleDrawerTouchEnd = () => {
    swipeStartRef.current.active = false;
    if (drawerDragX < -56) {
      setMobileMenuOpen(false);
    }
    setDrawerDragX(0);
  };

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
    <>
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
              ref={mobileToggleRef}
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
    </header>

    {/* Non-Blocking Subtle Dim Tint (pointer-events-none so background page scrolls & moves freely!) */}
    <div
      aria-hidden="true"
      className={
        "lg:hidden fixed inset-0 z-[55] bg-[#1C1613]/15 pointer-events-none transition-opacity duration-200 " +
        (mobileMenuOpen ? "opacity-100" : "opacity-0")
      }
    />

    {/* Partial-Width Left Side Drawer (Gemini-Style · ~76% width, rounded right edge, background remains scrollable) */}
    <aside
      ref={mobileDrawerRef}
      aria-label="Menu Navigasi Mobile"
      aria-hidden={!mobileMenuOpen}
      onTouchStart={handleDrawerTouchStart}
      onTouchMove={handleDrawerTouchMove}
      onTouchEnd={handleDrawerTouchEnd}
      style={
        mobileMenuOpen && drawerDragX < 0
          ? { transform: `translateX(${drawerDragX}px)`, transition: "none" }
          : undefined
      }
      className={
        "lg:hidden fixed top-0 bottom-0 left-0 z-[60] w-[76vw] max-w-[295px] bg-white text-[#2A211C] " +
        "rounded-r-2xl border-r border-[#E6DDD0] shadow-[10px_0_36px_rgba(42,33,28,0.16)] " +
        "flex flex-col will-change-transform transition-transform duration-200 ease-out " +
        (mobileMenuOpen
          ? "translate-x-0 pointer-events-auto"
          : "-translate-x-full pointer-events-none")
      }
    >
      {/* Top Bar: Brand + Search + Close (Gemini Drawer Layout) */}
      <div className="flex items-center justify-between px-4 h-[60px] border-b border-[#F0E9DE] shrink-0">
        <Link
          href="/"
          onClick={() => setMobileMenuOpen(false)}
          className="inline-flex items-center gap-2 font-sans font-semibold text-[20px] tracking-[-0.04em] text-[#2A211C] select-none"
        >
          <Sparkles className="w-[18px] h-[18px] text-[#B8542F] shrink-0" aria-hidden="true" />
          <span>
            Look<span className="text-[#B8542F]">.</span>u
          </span>
        </Link>

        <div className="flex items-center gap-1">
          <Link
            href="/lookbook"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Cari di Katalog"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full text-[#5A4D43] hover:bg-[#F5EFE6] hover:text-[#2A211C] transition-colors"
          >
            <Search className="w-[18px] h-[18px] stroke-[1.7]" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup Menu"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full text-[#5A4D43] hover:bg-[#F5EFE6] hover:text-[#2A211C] transition-colors cursor-pointer"
          >
            <X className="w-[19px] h-[19px] stroke-[1.7]" />
          </button>
        </div>
      </div>

      {/* Scrollable Menu List */}
      <nav
        aria-label="Daftar Menu Mobile"
        className="flex-1 overflow-y-auto overscroll-contain px-3 py-3 space-y-1"
      >
        {[
          { name: "Home · AI Stylist", href: "/", icon: Sparkles },
          { name: "Lookbook · Katalog", href: "/lookbook", icon: ShoppingBag },
          { name: "Studio · 4-Slot", href: "/studio", icon: Layers },
          { name: "About · Tentang Look.u", href: "/about", icon: Info },
        ].map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className={
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] transition-colors " +
                (isActive
                  ? "bg-[#FBF1EC] text-[#B8542F] font-semibold"
                  : "text-[#2A211C] font-normal hover:bg-[#F7F2EA]")
              }
            >
              <Icon
                className={
                  "w-[17px] h-[17px] shrink-0 stroke-[1.7] " +
                  (isActive ? "text-[#B8542F]" : "text-[#6B5D52]")
                }
                aria-hidden="true"
              />
              <span className="truncate flex-1">{item.name}</span>
              {isActive && <span className="w-1.5 h-1.5 rounded-full bg-[#B8542F] shrink-0" />}
            </Link>
          );
        })}

        {/* Collapsible Categories Section (Gemini "Notebooks ⌄" Style) */}
        <div className="pt-3 mt-2 border-t border-[#F0E9DE]">
          <button
            type="button"
            onClick={() => setMobileCategoriesOpen((v) => !v)}
            aria-expanded={mobileCategoriesOpen}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-[12px] font-medium text-[#7A6A5E] hover:bg-[#F7F2EA] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <span>Kategori Pilihan</span>
              <ChevronDown
                className={
                  "w-3.5 h-3.5 transition-transform duration-150 " +
                  (mobileCategoriesOpen ? "rotate-180" : "")
                }
              />
            </span>
            <span className="text-[11px] tabular-nums text-[#9A8A7D]">1.000 SKU</span>
          </button>

          {mobileCategoriesOpen && (
            <div className="mt-0.5 space-y-0.5">
              {CATALOG_DROPDOWN_ITEMS.map((cat) => (
                <Link
                  key={cat.id}
                  href={cat.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[13px] text-[#3D322B] hover:bg-[#F7F2EA] transition-colors"
                >
                  <span className="truncate">{cat.label}</span>
                  <span className="tabular-nums text-[11px] text-[#8E7D70] shrink-0">{cat.count}</span>
                </Link>
              ))}
              <Link
                href="/lookbook"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12.5px] font-medium text-[#B8542F] hover:bg-[#FBF1EC] transition-colors"
              >
                <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Bandingkan 2–3 Produk</span>
              </Link>
            </div>
          )}
        </div>

        {/* Saved Wardrobe */}
        <div className="pt-2 mt-2 border-t border-[#F0E9DE] space-y-0.5">
          <Link
            href="/profile"
            onClick={() => setMobileMenuOpen(false)}
            className={
              "flex items-center justify-between px-3 py-2.5 rounded-xl text-[13.5px] transition-colors " +
              (pathname === "/profile"
                ? "bg-[#FBF1EC] text-[#B8542F] font-semibold"
                : "text-[#2A211C] hover:bg-[#F7F2EA]")
            }
          >
            <span className="inline-flex items-center gap-3">
              <Bookmark className="w-[17px] h-[17px] text-[#B8542F] stroke-[1.7]" aria-hidden="true" />
              <span>Lemari Tersimpan</span>
            </span>
            {savedCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#B8542F] text-white text-[11px] font-semibold tabular-nums">
                {savedCount}
              </span>
            )}
          </Link>
        </div>
      </nav>

      {/* Bottom Compact Admin Portal Entry */}
      <div className="p-3 border-t border-[#F0E9DE] shrink-0">
        <Link
          href="/admin"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#2A211C] hover:bg-[#B8542F] text-[#FAF6EE] text-[12.5px] font-medium transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-[#E8A587]" aria-hidden="true" />
            <span>Portal Admin &amp; BI</span>
          </span>
          <span className="text-[10px] uppercase tracking-wider text-[#D8CBB6]">PIN</span>
        </Link>
      </div>
    </aside>
    </>
  );
}
