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
  const mobileDrawerNavRef = useRef<HTMLElement | null>(null);
  const mobileToggleRef = useRef<HTMLButtonElement | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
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

  // Strictly lock background page scrolling when the mobile drawer is open (only the drawer menu scrolls)
  useEffect(() => {
    if (!mobileMenuOpen) {
      setDrawerDragX(0);
      return;
    }

    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverscroll = body.style.overscrollBehavior;

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overscrollBehavior = "none";

    // Block touchmove & wheel events anywhere outside the scrollable menu list (ensures right-side backdrop never scrolls on iOS/Android/Desktop)
    const preventOutsideScroll = (e: Event) => {
      const target = e.target as Node | null;
      const nav = mobileDrawerNavRef.current;
      if (target && nav && nav.contains(target) && nav.scrollHeight > nav.clientHeight) {
        return;
      }
      e.preventDefault();
    };

    document.addEventListener("touchmove", preventOutsideScroll, { passive: false });
    document.addEventListener("wheel", preventOutsideScroll, { passive: false });

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overscrollBehavior = prevBodyOverscroll;
      document.removeEventListener("touchmove", preventOutsideScroll);
      document.removeEventListener("wheel", preventOutsideScroll);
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

          {/* Mobile Left Hamburger (Exact 36px circle matching Right Lock icon so Look.u sits dead-center) */}
          <div className="flex lg:hidden items-center flex-1">
            <button
              ref={mobileToggleRef}
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Tutup Menu" : "Buka Menu"}
              aria-expanded={mobileMenuOpen}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/70 border border-[#D8CBB6] hover:bg-white text-[#2A211C] active:scale-95 transition-all cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-[18px] h-[18px] stroke-[1.8]" />
              ) : (
                <Menu className="w-[18px] h-[18px] stroke-[1.8]" />
              )}
            </button>
          </div>

          {/* Center: Editorial Espresso & Terracotta Brand Wordmark (Dead-Center on Mobile & Desktop) */}
          <div className="flex justify-center shrink-0">
            <Link
              href="/"
              className="font-sans font-semibold text-[22px] sm:text-[25px] tracking-[-0.04em] text-[#2A211C] flex items-baseline select-none leading-none"
            >
              Look<span className="text-[#B8542F]">.</span>u
            </Link>
          </div>

          {/* Right: Desktop Utilities (Search + Lemari + Admin) · Mobile Compact Lock Icon Only */}
          <div className="flex items-center justify-end gap-2 lg:gap-2.5 flex-1">
            <Link
              href="/lookbook"
              aria-label="Cari di Katalog Amazon Fashion"
              title="Cari Produk Amazon Fashion"
              className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/65 border border-[#D8CBB6] hover:bg-white text-[#3D322B] hover:text-[#2A211C] transition-colors"
            >
              <Search className="w-[16px] h-[16px] stroke-[1.8]" />
            </Link>

            {/* Saved Archive / Lemari: Desktop header pill only (on Mobile moved cleanly inside Drawer & BottomNav) */}
            <button
              type="button"
              onClick={() => (onOpenSavedDrawer ? onOpenSavedDrawer() : router.push("/profile"))}
              className="hidden lg:inline-flex relative items-center gap-1.5 h-9 px-3 rounded-full bg-white/65 border border-[#D8CBB6] hover:bg-white transition-colors text-[12.5px] font-medium text-[#2A211C] cursor-pointer"
              aria-label="Buka Lemari Tersimpan"
              title="Lemari & Koleksi Tersimpan"
            >
              <Bookmark className="w-[15px] h-[15px] stroke-[1.8] text-[#B8542F]" />
              <span>Lemari</span>
              {savedCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#B8542F] text-white text-[10.5px] font-semibold tabular-nums flex items-center justify-center leading-none">
                  {savedCount}
                </span>
              )}
            </button>

            {/* Admin Portal Entry: Compact icon-only circle on Mobile (< lg), pill with text on Desktop (lg+) */}
            <Link
              href="/admin"
              aria-label="Portal Admin & BI"
              title="Masuk ke Portal Eksekutif BI (Khusus Manajemen)"
              className="inline-flex items-center justify-center w-9 h-9 lg:w-auto lg:gap-1.5 lg:px-3.5 rounded-full bg-[#2A211C] hover:bg-[#B8542F] text-[12px] font-medium text-[#FAF6EE] transition-colors whitespace-nowrap shadow-[0_2px_8px_rgba(42,33,28,0.16)] active:scale-95"
            >
              <Lock className="w-[15px] h-[15px] lg:w-3 lg:h-3" aria-hidden="true" />
              <span className="hidden lg:inline">Admin</span>
            </Link>
          </div>
        </div>
      </div>
    </header>

    {/* Scroll-Locking Backdrop Overlay (blocks right-side scroll/interaction; tap closes menu) */}
    <div
      aria-hidden="true"
      onClick={() => setMobileMenuOpen(false)}
      className={
        "lg:hidden fixed inset-0 z-[55] bg-[#1C1613]/35 backdrop-blur-[1.5px] touch-none overscroll-none transition-opacity duration-200 " +
        (mobileMenuOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none")
      }
    />

    {/* Partial-Width Left Side Drawer (only the drawer menu is scrollable while open) */}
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
        ref={mobileDrawerNavRef}
        aria-label="Daftar Menu Mobile"
        className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-3 py-3 space-y-1"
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

        {/* Saved Archive / Lemari (Moved cleanly from Mobile Header into Mobile Menu Drawer) */}
        <div className="pt-2.5 mt-2 border-t border-[#F0E9DE] space-y-1">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              if (onOpenSavedDrawer) onOpenSavedDrawer();
              else router.push("/profile");
            }}
            className={
              "w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13.5px] transition-colors cursor-pointer " +
              (pathname === "/profile"
                ? "bg-[#FBF1EC] text-[#B8542F] font-semibold"
                : "bg-[#FAF6EE] text-[#2A211C] font-medium hover:bg-[#F3EADF] border border-[#EAE0D0]")
            }
          >
            <span className="inline-flex items-center gap-3">
              <Bookmark className="w-[17px] h-[17px] text-[#B8542F] stroke-[1.8]" aria-hidden="true" />
              <span>Lemari &amp; Arsip Tersimpan</span>
            </span>
            {savedCount > 0 ? (
              <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#B8542F] text-white text-[11px] font-semibold tabular-nums inline-flex items-center justify-center">
                {savedCount}
              </span>
            ) : (
              <ArrowRight className="w-3.5 h-3.5 text-[#8E7D70]" aria-hidden="true" />
            )}
          </button>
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
