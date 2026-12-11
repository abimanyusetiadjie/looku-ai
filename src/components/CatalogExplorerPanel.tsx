"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  ArrowUpRight,
  X,
  RotateCcw,
  Eye,
  Layers,
  Star,
  Scale,
  Check,
  Filter,
  SlidersHorizontal,
  ArrowUpDown,
  ChevronDown,
  AlertCircle,
  MessageSquare,
  Award,
} from "lucide-react";
import type { RagCatalogSku } from "@/lib/rag-types";
import { trackAffiliateClick } from "@/lib/affiliate";
import BackToTopButton from "@/components/BackToTopButton";
import { analyzeCompareItems, SKIN_TONE_LABELS } from "@/lib/compare-insights";
import {
  CATALOG_CATEGORIES,
  OCCASION_OPTIONS,
  getCategoryLabel,
  getSubCategoryLabel,
  getSubCategoriesForCategory,
  getGenderLabel,
  isAppleToAppleMatch,
} from "@/lib/catalog-taxonomy";

const QUICK_SUBCATEGORY_SHORTCUTS = [
  { category: "atasan", subCategory: "tshirt", label: "Kaos & Blus" },
  { category: "atasan", subCategory: "shirt", label: "Kemeja & Polo" },
  { category: "atasan", subCategory: "dress", label: "Dress" },
  { category: "bawahan", subCategory: "jeans", label: "Celana Jeans" },
  { category: "bawahan", subCategory: "trousers", label: "Celana Panjang" },
  { category: "outer_hijab", subCategory: "outer", label: "Jaket & Blazer" },
  { category: "sepatu", subCategory: "sneakers", label: "Sneakers" },
  { category: "aksesoris", subCategory: "bag", label: "Tas & Dompet" },
];

const PRICE_PRESETS: Array<{ id: string; label: string; shortLabel: string; minPrice: number; maxPrice: number }> = [
  { id: "all", label: "Semua Harga", shortLabel: "Semua", minPrice: 0, maxPrice: 0 },
  { id: "u320", label: "≤ Rp 320rb", shortLabel: "≤ 320rb", minPrice: 0, maxPrice: 320000 },
  { id: "u640", label: "≤ Rp 640rb", shortLabel: "≤ 640rb", minPrice: 0, maxPrice: 640000 },
  { id: "u1000", label: "≤ Rp 1 Juta", shortLabel: "≤ 1 Jt", minPrice: 0, maxPrice: 1000000 },
  { id: "u1600", label: "≤ Rp 1,6 Juta", shortLabel: "≤ 1,6 Jt", minPrice: 0, maxPrice: 1600000 },
  { id: "o1000", label: "> Rp 1 Juta", shortLabel: "> 1 Jt", minPrice: 1000000, maxPrice: 0 },
];

const POPULAR_BRAND_SHORTCUTS = [
  "Skechers",
  "Amazon Essentials",
  "Columbia",
  "ASICS",
  "New Balance",
  "adidas",
  "Reebok",
  "Clarks",
  "Levi's",
  "Wrangler",
  "Goodthreads",
  "PUMA",
];

const SORT_OPTIONS: Array<{
  id: "high_demand" | "reviews" | "rating" | "price_asc" | "price_desc";
  label: string;
  shortLabel: string;
}> = [
  { id: "high_demand", label: "Paling Diminati", shortLabel: "Terpopuler" },
  { id: "reviews", label: "Ulasan Terbanyak", shortLabel: "Terlaris" },
  { id: "rating", label: "Rating Tertinggi", shortLabel: "Rating" },
  { id: "price_asc", label: "Harga Termurah", shortLabel: "Termurah" },
  { id: "price_desc", label: "Harga Termahal", shortLabel: "Termahal" },
];

const PAGE_LIMIT = 24;
const MAX_COMPARE = 3;

export default function CatalogExplorerPanel() {
  const searchParams = useSearchParams();
  const [items, setItems] = useState<RagCatalogSku[]>([]);
  const [totalCatalog, setTotalCatalog] = useState<number>(1000);
  const [brandsList, setBrandsList] = useState<string[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [subCategoryCounts, setSubCategoryCounts] = useState<Record<string, number>>({});
  const [matchedCount, setMatchedCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [quickViewSku, setQuickViewSku] = useState<RagCatalogSku | null>(null);

  // Clean Structured Filters (hydrated from URL query ?category=&subCategory=&gender=)
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [category, setCategory] = useState(() => searchParams.get("category") || "all");
  const [subCategory, setSubCategory] = useState(() => searchParams.get("subCategory") || "all");
  const [genderMode, setGenderMode] = useState<"all" | "wanita" | "pria">(() => {
    const g = searchParams.get("gender");
    return g === "wanita" || g === "pria" ? g : "all";
  });
  const [brandFilter, setBrandFilter] = useState(() => searchParams.get("brand") || "all");
  const [occasionFilter, setOccasionFilter] = useState("all");
  const [minRating, setMinRating] = useState<number>(0);
  const [pricePreset, setPricePreset] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"high_demand" | "reviews" | "rating" | "price_asc" | "price_desc">("high_demand");
  const [offset, setOffset] = useState<number>(0);

  // Sync when navigating via Navbar Katalog dropdown links (/lookbook?category=...)
  useEffect(() => {
    const urlCat = searchParams.get("category");
    const urlSub = searchParams.get("subCategory");
    const urlGender = searchParams.get("gender");
    const urlBrand = searchParams.get("brand");
    if (urlCat) {
      setCategory(urlCat);
      setSubCategory(urlSub || "all");
      setBrandFilter(urlBrand || "all");
    } else if (urlSub) {
      setSubCategory(urlSub);
    }
    if (urlBrand) {
      setBrandFilter(urlBrand);
    }
    if (urlGender === "wanita" || urlGender === "pria") {
      setGenderMode(urlGender);
    }
  }, [searchParams]);

  // Apple-to-Apple Compare State (max 3 items of the exact same product sub-category)
  const [compareList, setCompareList] = useState<RagCatalogSku[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [compareOnlyDiffs, setCompareOnlyDiffs] = useState(true);
  const [mismatchCandidate, setMismatchCandidate] = useState<RagCatalogSku | null>(null);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [brandSearch, setBrandSearch] = useState("");

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileSortMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 220);
    return () => clearTimeout(t);
  }, [q]);

  // Close sort dropdown on outside click
  useEffect(() => {
    if (!sortMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        sortMenuRef.current?.contains(target) ||
        mobileSortMenuRef.current?.contains(target)
      ) {
        return;
      }
      setSortMenuOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [sortMenuOpen]);

  // Lock background scroll while filter drawer is open
  useEffect(() => {
    if (!filterSheetOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [filterSheetOpen]);

  // Global keyboard shortcuts: '/' focuses search, 'Escape' closes active modal/drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (sortMenuOpen) {
          setSortMenuOpen(false);
          return;
        }
        if (filterSheetOpen) {
          setFilterSheetOpen(false);
          return;
        }
        if (compareModalOpen) {
          setCompareModalOpen(false);
          return;
        }
        if (quickViewSku) {
          setQuickViewSku(null);
          return;
        }
      }
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [quickViewSku, compareModalOpen, filterSheetOpen, sortMenuOpen]);

  const activePriceObj = useMemo(
    () => PRICE_PRESETS.find((p) => p.id === pricePreset) || PRICE_PRESETS[0],
    [pricePreset]
  );

  const fetchCatalog = useCallback(
    async (nextOffset: number, append: boolean) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (debouncedQ) params.set("q", debouncedQ);
        if (category !== "all") params.set("category", category);
        if (subCategory !== "all") params.set("subCategory", subCategory);
        if (genderMode !== "all") params.set("gender", genderMode);
        if (brandFilter !== "all") params.set("brand", brandFilter);
        if (occasionFilter !== "all") params.set("occasion", occasionFilter);
        if (minRating > 0) params.set("minRating", String(minRating));
        if (activePriceObj.minPrice > 0) params.set("minPrice", String(activePriceObj.minPrice));
        if (activePriceObj.maxPrice > 0) params.set("maxPrice", String(activePriceObj.maxPrice));
        params.set("sort", sortBy);
        params.set("limit", String(PAGE_LIMIT));
        params.set("offset", String(nextOffset));

        const res = await fetch(`/api/catalog?${params.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        setTotalCatalog(data.totalCatalog ?? 1000);
        setMatchedCount(data.matchedCount ?? 0);
        if (Array.isArray(data.brands)) setBrandsList(data.brands);
        if (data.categoryCounts) setCategoryCounts(data.categoryCounts);
        if (data.subCategoryCounts) setSubCategoryCounts(data.subCategoryCounts);
        setItems((prev) => (append ? [...prev, ...(data.items || [])] : data.items || []));
      } finally {
        setLoading(false);
      }
    },
    [
      debouncedQ,
      category,
      subCategory,
      genderMode,
      brandFilter,
      occasionFilter,
      minRating,
      activePriceObj,
      sortBy,
    ]
  );

  useEffect(() => {
    setOffset(0);
    void fetchCatalog(0, false);
  }, [fetchCatalog]);

  // Reset contextual brand only if not available (case-insensitive) in newly filtered category/subCategory
  useEffect(() => {
    if (brandFilter !== "all" && brandsList.length > 0) {
      const matched = brandsList.find((b) => b.toLowerCase() === brandFilter.toLowerCase());
      if (!matched) {
        setBrandFilter("all");
      } else if (matched !== brandFilter) {
        setBrandFilter(matched);
      }
    }
  }, [brandsList, brandFilter]);

  const handleSelectCategory = (nextCat: string) => {
    setCategory(nextCat);
    setSubCategory("all");
    setBrandFilter("all");
  };

  const resetAllFilters = () => {
    setQ("");
    setCategory("all");
    setSubCategory("all");
    setGenderMode("all");
    setBrandFilter("all");
    setOccasionFilter("all");
    setMinRating(0);
    setPricePreset("all");
    setSortBy("high_demand");
  };

  // Apple-to-Apple Compare Handlers
  const compareAnchor = compareList[0] || null;
  const compareContextLabel = compareAnchor
    ? getSubCategoryLabel(compareAnchor.subCategory, compareAnchor.category)
    : "";

  const isInCompare = (skuId: string) => compareList.some((c) => c.id === skuId);

  const handleToggleCompare = (sku: RagCatalogSku) => {
    setMismatchCandidate(null);
    if (isInCompare(sku.id)) {
      setCompareList((prev) => prev.filter((c) => c.id !== sku.id));
      return;
    }
    if (compareList.length === 0) {
      setCompareList([sku]);
      return;
    }
    const anchor = compareList[0];
    if (!isAppleToAppleMatch(anchor, sku, { strictSubCategory: true })) {
      setMismatchCandidate(sku);
      return;
    }
    if (compareList.length >= MAX_COMPARE) {
      // Replace the oldest non-anchor or open compare modal if full
      setCompareList((prev) => [...prev.slice(0, MAX_COMPARE - 1), sku]);
      return;
    }
    setCompareList((prev) => [...prev, sku]);
  };

  const handleSwitchCompareContext = (sku: RagCatalogSku) => {
    setCompareList([sku]);
    setMismatchCandidate(null);
    setCategory(sku.category);
    setSubCategory(sku.subCategory);
    setBrandFilter("all");
  };

  const handleFilterToComparePeers = () => {
    if (!compareAnchor) return;
    setCategory(compareAnchor.category);
    setSubCategory(compareAnchor.subCategory);
    if (compareAnchor.gender === "pria" || compareAnchor.gender === "wanita") {
      setGenderMode(compareAnchor.gender);
    }
    setBrandFilter("all");
  };

  const subCategoriesForActiveCat = useMemo(
    () => (category === "all" ? [] : getSubCategoriesForCategory(category)),
    [category]
  );

  const totalGenderScopedCount = useMemo(() => {
    const vals = Object.values(categoryCounts);
    if (vals.length === 0) return totalCatalog;
    return vals.reduce((a, b) => a + b, 0);
  }, [categoryCounts, totalCatalog]);

  const hasFilter = Boolean(
    debouncedQ ||
      category !== "all" ||
      subCategory !== "all" ||
      genderMode !== "all" ||
      brandFilter !== "all" ||
      occasionFilter !== "all" ||
      minRating > 0 ||
      pricePreset !== "all" ||
      sortBy !== "high_demand"
  );

  const activeChips: Array<{ id: string; label: string; onClear: () => void }> = [];
  if (debouncedQ) activeChips.push({ id: "q", label: `Cari: "${debouncedQ}"`, onClear: () => setQ("") });
  if (category !== "all") {
    activeChips.push({
      id: "cat",
      label: `Kategori: ${getCategoryLabel(category)}`,
      onClear: () => handleSelectCategory("all"),
    });
  }
  if (subCategory !== "all") {
    activeChips.push({
      id: "sub",
      label: `Jenis: ${getSubCategoryLabel(subCategory, category)}`,
      onClear: () => setSubCategory("all"),
    });
  }
  if (genderMode !== "all") {
    activeChips.push({
      id: "gender",
      label: `Gender: ${getGenderLabel(genderMode)}`,
      onClear: () => setGenderMode("all"),
    });
  }
  if (pricePreset !== "all") {
    activeChips.push({
      id: "price",
      label: `Harga: ${activePriceObj.label}`,
      onClear: () => setPricePreset("all"),
    });
  }
  if (minRating > 0) {
    activeChips.push({
      id: "rating",
      label: `Rating: ★ ${minRating}+`,
      onClear: () => setMinRating(0),
    });
  }
  if (occasionFilter !== "all") {
    const occLabel = OCCASION_OPTIONS.find((o) => o.id === occasionFilter)?.label || occasionFilter;
    activeChips.push({
      id: "occ",
      label: `Acara: ${occLabel}`,
      onClear: () => setOccasionFilter("all"),
    });
  }
  if (brandFilter !== "all") {
    activeChips.push({
      id: "brand",
      label: `Brand: ${brandFilter}`,
      onClear: () => setBrandFilter("all"),
    });
  }

  // Smart Fashion Decision & Diff Analysis for Apple-to-Apple comparison modal
  const compareAnalysis = useMemo(() => analyzeCompareItems(compareList), [compareList]);

  const isFilteredToComparePeers = Boolean(
    compareAnchor &&
      category === compareAnchor.category &&
      subCategory === compareAnchor.subCategory
  );

  const drawerFacetCount =
    (pricePreset !== "all" ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (occasionFilter !== "all" ? 1 : 0) +
    (brandFilter !== "all" ? 1 : 0);

  const mobileFacetCount =
    drawerFacetCount + (genderMode !== "all" ? 1 : 0) + (subCategory !== "all" ? 1 : 0);

  const visibleBrandOptions = useMemo(() => {
    const term = brandSearch.trim().toLowerCase();
    if (term) {
      return brandsList.filter((b) => b.toLowerCase().includes(term)).slice(0, 24);
    }
    const availableSet = new Set(brandsList.map((b) => b.toLowerCase()));
    const picks: string[] = [];
    if (brandFilter !== "all") picks.push(brandFilter);
    for (const pb of POPULAR_BRAND_SHORTCUTS) {
      const exact = brandsList.find((b) => b.toLowerCase() === pb.toLowerCase());
      if (exact && !picks.includes(exact) && availableSet.has(exact.toLowerCase())) {
        picks.push(exact);
      }
    }
    for (const b of brandsList) {
      if (picks.length >= 12) break;
      if (!picks.includes(b)) picks.push(b);
    }
    return picks;
  }, [brandsList, brandSearch, brandFilter]);

  return (
    <section className={`w-full max-w-[1360px] mx-auto px-4 sm:px-8 lg:px-10 pt-5 sm:pt-8 space-y-4 sm:space-y-5 ${compareList.length > 0 ? "pb-32" : "pb-24 md:pb-16"}`}>
      {/* Unified Editorial Archive Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 sm:pb-6 border-b border-[#E6DDD0]">
        <div className="space-y-1">
          <div className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-[0.15em] text-[#B8542F]">
            Koleksi Pilihan Amazon Fashion · 732 Merek Resmi
          </div>
          <h1 className="font-sans font-normal tracking-[-0.03em] text-[26px] leading-[1.15] sm:text-[34px] text-[#2A211C]">
            Lookbook &amp; Koleksi Amazon{" "}
            <span className="text-[#8A7A6B]">({totalCatalog.toLocaleString("id-ID")})</span>
          </h1>
          <p className="text-[12.5px] sm:text-sm text-[#5C4E44] max-w-2xl leading-relaxed">
            Saring produk resmi Amazon menurut kategori, lalu klik{" "}
            <b className="font-semibold text-[#2A211C]">Bandingkan</b> untuk menimbang 2–3 produk sejenis secara setara.
          </p>
        </div>

        {/* Search ('/' shortcut) + Desktop Studio CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="relative flex-1 md:w-72">
            <Search
              className="w-4 h-4 text-[#8A7A6B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari produk, bahan, merek..."
              aria-label="Cari produk katalog (tekan garis miring untuk fokus)"
              className="w-full h-10 pl-10 pr-10 rounded-full bg-white border border-[#DFD3C1] focus:border-[#2A211C] text-[13px] text-[#2A211C] placeholder:text-[#9A8B7D] outline-none transition-colors shadow-[0_1px_2px_rgba(42,33,28,0.03)]"
            />
            {q ? (
              <button
                type="button"
                onClick={() => setQ("")}
                aria-label="Hapus pencarian"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A7A6B] hover:text-[#2A211C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <kbd
                aria-hidden="true"
                title="Tekan / untuk langsung mencari"
                className="hidden sm:inline-flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-full bg-[#F5EFE6] border border-[#DFD3C1] text-[10px] font-mono text-[#7A6A5E] pointer-events-none"
              >
                /
              </kbd>
            )}
          </div>

          <Link
            href="/studio"
            className="hidden sm:inline-flex h-10 px-5 rounded-full bg-[#2A211C] hover:bg-[#B8542F] text-[#FAF6EE] text-[12.5px] font-medium items-center justify-center transition-colors whitespace-nowrap shadow-[0_2px_8px_rgba(42,33,28,0.14)]"
          >
            Buka Studio 4-Slot
          </Link>
        </div>
      </div>

      {/* Professional Compact Filter Bar (Zero Vertical Select Stacking — Mobile-First Bottom Sheet + Desktop Drawer) */}
      <div className="space-y-2.5 sm:space-y-3">
        {/* Row 1: Single-Line Horizontal Category Rail + Desktop Gender Switch */}
        <div className="flex items-center justify-between gap-3">
          <div
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 -mx-4 px-4 sm:mx-0 sm:px-0 flex-1 min-w-0"
            role="tablist"
            aria-label="Kategori produk"
          >
            {CATALOG_CATEGORIES.map((c) => {
              const active = category === c.id;
              const cnt = c.id === "all" ? totalGenderScopedCount : categoryCounts[c.id] ?? 0;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectCategory(c.id)}
                  className={`shrink-0 h-9 px-3.5 rounded-full text-[12.5px] transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? "bg-[#2A211C] text-[#FAF6EE] font-medium shadow-[0_2px_8px_rgba(42,33,28,0.16)]"
                      : "bg-[#F3ECE2] text-[#4E4239] hover:text-[#2A211C] hover:bg-[#EAE0D0] font-normal"
                  }`}
                >
                  <span>{c.label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      active ? "text-[#FAF6EE]/70" : "text-[#8E7D70]"
                    }`}
                  >
                    {cnt}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Desktop Gender Segmented Switch */}
          <div
            className="hidden lg:inline-flex items-center p-1 rounded-full bg-[#EFE7DA] border border-[#DFD3C1] shrink-0"
            role="group"
            aria-label="Filter gender"
          >
            {(
              [
                { id: "all", label: "Semua" },
                { id: "wanita", label: "Wanita" },
                { id: "pria", label: "Pria" },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGenderMode(g.id)}
                className={`px-3.5 py-1 rounded-full text-xs transition-colors cursor-pointer ${
                  genderMode === g.id
                    ? "bg-[#B8542F] text-white font-medium shadow-[0_1px_6px_rgba(184,84,47,0.3)]"
                    : "text-[#5C4E44] hover:text-[#2A211C]"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        {/* Row 2 (Mobile < lg): Clean 2-Button Action Bar — Filter Sheet + Sort Pill */}
        <div className="grid grid-cols-2 gap-2 lg:hidden">
          <button
            type="button"
            onClick={() => setFilterSheetOpen(true)}
            className={`h-10 px-4 rounded-full border text-[12.5px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              mobileFacetCount > 0
                ? "bg-[#FBF1EC] border-[#B8542F] text-[#B8542F]"
                : "bg-white border-[#DFD3C1] text-[#2A211C] hover:border-[#2A211C]"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Filter</span>
            {mobileFacetCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#B8542F] text-white text-[10.5px] font-semibold tabular-nums inline-flex items-center justify-center">
                {mobileFacetCount}
              </span>
            )}
          </button>

          <div ref={mobileSortMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setSortMenuOpen((v) => !v)}
              aria-label="Urutkan katalog"
              aria-expanded={sortMenuOpen}
              className={`w-full h-10 px-4 rounded-full border text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                sortBy !== "high_demand"
                  ? "bg-[#FBF1EC] border-[#B8542F] text-[#B8542F]"
                  : "bg-white border-[#DFD3C1] text-[#2A211C] hover:border-[#2A211C]"
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {SORT_OPTIONS.find((o) => o.id === sortBy)?.shortLabel || "Terpopuler"}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform ${sortMenuOpen ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>

            {sortMenuOpen && (
              <div
                role="menu"
                className="lg:hidden absolute right-0 top-full mt-1.5 w-52 rounded-2xl bg-[#FDFBF8] border border-[#DFD3C1] shadow-[0_14px_36px_rgba(42,33,28,0.16)] p-1.5 z-50"
              >
                {SORT_OPTIONS.map((opt) => {
                  const active = sortBy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        setSortBy(opt.id);
                        setSortMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[12.5px] transition-colors cursor-pointer ${
                        active
                          ? "bg-[#2A211C] text-[#FAF6EE] font-medium"
                          : "text-[#3D322B] hover:bg-[#F3ECE2]"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <Check className="w-3.5 h-3.5 text-[#E8A587] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Row 2B (Single-Line Scrollable Sub-Category Strip on Mobile + Full Toolbar on Desktop) */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 -mx-4 px-4 sm:mx-0 sm:px-0 flex-1 min-w-0">
            {/* Compact inline gender quick-pills on Mobile for 1-tap switching */}
            <div className="inline-flex lg:hidden items-center gap-1 pr-2 mr-1 border-r border-[#E6DDD0] shrink-0">
              {(
                [
                  { id: "wanita", label: "Wanita" },
                  { id: "pria", label: "Pria" },
                ] as const
              ).map((g) => {
                const active = genderMode === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGenderMode(active ? "all" : g.id)}
                    className={`h-7 px-3 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer shrink-0 ${
                      active
                        ? "bg-[#B8542F] text-white"
                        : "bg-white border border-[#DFD3C1] text-[#4E4239]"
                    }`}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>

            {category === "all" ? (
              QUICK_SUBCATEGORY_SHORTCUTS.map((sc) => (
                <button
                  key={`${sc.category}-${sc.subCategory}`}
                  type="button"
                  onClick={() => {
                    setCategory(sc.category);
                    setSubCategory(sc.subCategory);
                    setBrandFilter("all");
                  }}
                  className="shrink-0 h-7 px-3 rounded-full bg-white border border-[#E5DAC8] hover:border-[#2A211C] hover:bg-[#FAF6EE] text-[11.5px] text-[#4E4239] hover:text-[#2A211C] transition-colors cursor-pointer"
                >
                  {sc.label}
                </button>
              ))
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSubCategory("all");
                    setBrandFilter("all");
                  }}
                  className={`shrink-0 h-7 px-3 rounded-full text-[11.5px] font-medium border transition-colors cursor-pointer ${
                    subCategory === "all"
                      ? "bg-[#2A211C] text-[#FAF6EE] border-[#2A211C]"
                      : "bg-white text-[#5C4E44] border-[#E5DAC8] hover:border-[#2A211C] hover:text-[#2A211C]"
                  }`}
                >
                  Semua {getCategoryLabel(category)}
                </button>
                {subCategoriesForActiveCat.map((sub) => {
                  const count = subCategoryCounts[sub.id] ?? 0;
                  const active = subCategory === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      disabled={count === 0 && !active}
                      onClick={() => {
                        setSubCategory(active ? "all" : sub.id);
                        setBrandFilter("all");
                      }}
                      className={`shrink-0 h-7 px-3 rounded-full text-[11.5px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed ${
                        active
                          ? "bg-[#2A211C] text-[#FAF6EE] border-[#2A211C]"
                          : "bg-white text-[#4E4239] border-[#E5DAC8] hover:border-[#2A211C] hover:text-[#2A211C]"
                      }`}
                    >
                      <span>{sub.label}</span>
                      <span className={`text-[10.5px] tabular-nums ${active ? "text-white/70" : "text-[#9A8B7D]"}`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </>
            )}
          </div>

          {/* Desktop Right Controls: Filter Drawer Button + Compact Sort Pill + Reset */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setFilterSheetOpen(true)}
              className={`h-8 px-3.5 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                drawerFacetCount > 0
                  ? "bg-[#FBF1EC] border-[#B8542F] text-[#B8542F]"
                  : "bg-white border-[#DFD3C1] text-[#2A211C] hover:border-[#2A211C]"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Filter Lanjutan</span>
              {drawerFacetCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#B8542F] text-white text-[10px] font-semibold tabular-nums inline-flex items-center justify-center">
                  {drawerFacetCount}
                </span>
              )}
            </button>

            <div ref={sortMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setSortMenuOpen((v) => !v)}
                aria-label="Urutkan katalog"
                aria-expanded={sortMenuOpen}
                className={`h-8 px-3.5 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  sortBy !== "high_demand"
                    ? "bg-[#FBF1EC] border-[#B8542F] text-[#B8542F]"
                    : "bg-white border-[#DFD3C1] text-[#2A211C] hover:border-[#2A211C]"
                }`}
              >
                <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                <span>Urut: {SORT_OPTIONS.find((o) => o.id === sortBy)?.shortLabel || "Terpopuler"}</span>
                <ChevronDown
                  className={`w-3 h-3 transition-transform ${sortMenuOpen ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>

              {sortMenuOpen && (
                <div
                  role="menu"
                  className="hidden lg:block absolute right-0 top-full mt-1.5 w-52 rounded-2xl bg-[#FDFBF8] border border-[#DFD3C1] shadow-[0_14px_36px_rgba(42,33,28,0.16)] p-1.5 z-50"
                >
                  {SORT_OPTIONS.map((opt) => {
                    const active = sortBy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => {
                          setSortBy(opt.id);
                          setSortMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                          active
                            ? "bg-[#2A211C] text-[#FAF6EE] font-medium"
                            : "text-[#3D322B] hover:bg-[#F3ECE2]"
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[#E8A587] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {hasFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="h-8 px-2.5 rounded-full border border-[#DFD3C1] bg-white text-xs text-[#6E5D52] hover:text-[#2A211C] hover:border-[#2A211C] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Active Filter Chips (Single Horizontal Scroll on Mobile, Clean Wrap on Desktop) */}
      {activeChips.length > 0 && (
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap -mx-4 px-4 sm:mx-0 sm:px-0"
          aria-label="Filter aktif"
        >
          {activeChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={chip.onClear}
              aria-label={`Hapus filter ${chip.label}`}
              className="shrink-0 h-7 px-3 rounded-full bg-[#EFE7DA] text-[#2A211C] border border-[#D8CBB6] hover:bg-[#2A211C] hover:text-[#FAF6EE] text-[11.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>{chip.label}</span>
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            onClick={resetAllFilters}
            className="shrink-0 h-7 px-2.5 text-[11.5px] font-medium text-[#B8542F] hover:text-[#2A211C] underline underline-offset-4 cursor-pointer"
          >
            Hapus semua
          </button>
        </div>
      )}

      {/* Apple-to-Apple Context Mismatch Guard Banner */}
      {mismatchCandidate && compareAnchor && (
        <div
          role="alert"
          className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              Perbandingan terkunci <b>apple-to-apple</b> untuk{" "}
              <b>{compareContextLabel}</b>. Produk{" "}
              <b>{mismatchCandidate.brand}</b> termasuk jenis{" "}
              <b>{getSubCategoryLabel(mismatchCandidate.subCategory, mismatchCandidate.category)}</b>, sehingga tidak dicampur agar perbandingan tetap setara.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleSwitchCompareContext(mismatchCandidate)}
              className="h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium cursor-pointer transition-colors"
            >
              Ganti ke {getSubCategoryLabel(mismatchCandidate.subCategory, mismatchCandidate.category)}
            </button>
            <button
              type="button"
              onClick={() => setMismatchCandidate(null)}
              className="h-8 px-3 rounded-lg bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 text-xs font-medium cursor-pointer transition-colors"
            >
              Tetap
            </button>
          </div>
        </div>
      )}

      {/* Accessible Result Count Line + Quick Context Hint */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#66635E]">
        <span role="status" aria-live="polite" className="text-[12px] tabular-nums text-[#66635E]">
          {loading && items.length === 0
            ? "Memuat katalog produk..."
            : `Menampilkan ${items.length} dari ${matchedCount.toLocaleString("id-ID")} produk`}
          {compareAnchor && (
            <span className="ml-2 text-[#BA5D38] font-medium">
              · Perbandingan aktif: {compareContextLabel} ({compareList.length}/{MAX_COMPARE})
            </span>
          )}
        </span>
        <Link
          href="/studio"
          className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-[#181A18] hover:text-[#BA5D38] transition-colors"
        >
          <span>Susun Padu Padan di Studio →</span>
        </Link>
      </div>

      {/* Zero-Overlay 4-Column Packshot Gallery */}
      {loading && items.length === 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-9">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="space-y-2.5 animate-pulse">
              <div className="aspect-[4/5] rounded-xl bg-[#EFECE6]" />
              <div className="h-3 w-1/3 bg-[#EFECE6] rounded" />
              <div className="h-3.5 w-3/4 bg-[#EFECE6] rounded" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="py-20 text-center bg-white border border-black/[0.08] rounded-2xl space-y-3">
          <p className="font-semibold tracking-tight text-xl text-[#141414]">Tidak ada produk yang cocok</p>
          <p className="text-xs text-[#66635E]">
            Coba longgarkan filter jenis produk, rentang harga, rating, atau kata kunci pencarian.
          </p>
          {hasFilter && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-2 h-9 px-4 rounded-lg bg-[#141414] text-white text-xs font-medium hover:bg-[#2F2F2F] transition-colors cursor-pointer"
            >
              Reset Semua Filter
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-10">
          {items.map((sku) => {
            const selected = isInCompare(sku.id);
            const compatible =
              !compareAnchor || isAppleToAppleMatch(compareAnchor, sku, { strictSubCategory: true });
            const subLabel = getSubCategoryLabel(sku.subCategory, sku.category);

            return (
              <article key={sku.id} className="group flex flex-col justify-between space-y-3">
                {/* Pure Uncluttered Packshot Card (Zero Overlay on Photo) */}
                <button
                  type="button"
                  onClick={() => setQuickViewSku(sku)}
                  aria-label={`Pratinjau cepat ${sku.name} oleh ${sku.brand}`}
                  className="text-left space-y-3 cursor-pointer"
                >
                  <div
                    className={`relative aspect-[4/5] w-full bg-[#F5F1E9] overflow-hidden transition-all ${
                      selected
                        ? "border-2 border-[#181A18]"
                        : "border border-[#EAE2D6] group-hover:border-[#181A18]/40"
                    }`}
                  >
                    <img
                      src={sku.imageUrl || "/fallback-garment.svg"}
                      alt={sku.name}
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-contain p-5 mix-blend-multiply group-hover:scale-[1.04] transition-transform duration-500"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "/fallback-garment.svg";
                      }}
                    />
                  </div>

                  {/* Clean Consumer-Friendly Editorial Metadata (Zero Boxed Badges) */}
                  <div className="space-y-1 px-0.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.12em] text-[#8A7A68]">
                      <span className="font-semibold truncate">{sku.brand}</span>
                      <span className="shrink-0 truncate max-w-[115px] text-[#9A9186]">
                        {subLabel}
                      </span>
                    </div>

                    <h3 className="font-sans text-[14px] font-medium text-[#111111] line-clamp-1 leading-snug group-hover:text-[#BA5D38] transition-colors">
                      {sku.name}
                    </h3>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-xs font-semibold text-[#181A18] tabular-nums">
                        {sku.priceUsd ? `$${sku.priceUsd.toFixed(2)}` : `Rp ${sku.priceRp.toLocaleString("id-ID")}`}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#7A7267] tabular-nums truncate">
                        <span>★ {sku.rating}</span>
                        <span>·</span>
                        <span>{sku.soldCount.toLocaleString("id-ID")}</span>
                      </span>
                    </div>
                  </div>
                </button>

                {/* Quiet Editorial Action Footer */}
                <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-[#EFEAE0] px-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleToggleCompare(sku)}
                    title={
                      selected
                        ? "Hapus dari perbandingan"
                        : compatible
                        ? `Bandingkan produk ${subLabel} secara setara`
                        : `Sedang membandingkan ${compareContextLabel}. Klik untuk pindah ke ${subLabel}.`
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 font-medium transition-colors cursor-pointer ${
                      selected
                        ? "bg-[#181A18] text-white"
                        : compatible
                        ? "text-[#5C5750] hover:text-[#181A18] hover:bg-[#F4EFE6]"
                        : "text-[#A0978B] hover:text-[#181A18]"
                    }`}
                  >
                    {selected ? (
                      <>
                        <Check className="w-3 h-3" aria-hidden="true" />
                        <span>Dipilih</span>
                      </>
                    ) : compatible ? (
                      <>
                        <Scale className="w-3 h-3" aria-hidden="true" />
                        <span>Bandingkan</span>
                      </>
                    ) : (
                      <>
                        <Scale className="w-3 h-3" aria-hidden="true" />
                        <span>Beda jenis</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2.5">
                    <Link
                      href={`/studio?sku=${encodeURIComponent(sku.id)}`}
                      className="font-medium text-[#181A18] hover:text-[#BA5D38] transition-colors"
                    >
                      Studio →
                    </Link>
                    <button
                      type="button"
                      onClick={() => setQuickViewSku(sku)}
                      aria-label={`Detail ${sku.name}`}
                      className="text-[#7A7267] hover:text-[#181A18] inline-flex items-center gap-0.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3 h-3" aria-hidden="true" />
                      <span className="hidden sm:inline">Detail</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Load More Button */}
      {items.length < matchedCount && (
        <div className="flex justify-center pt-4">
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              const next = offset + PAGE_LIMIT;
              setOffset(next);
              void fetchCatalog(next, true);
            }}
            className="h-10 px-7 rounded-lg border border-black/20 hover:border-[#141414] bg-white text-xs font-medium text-[#141414] transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading
              ? "Memuat..."
              : `Muat Lebih Banyak (${items.length} / ${matchedCount.toLocaleString("id-ID")})`}
          </button>
        </div>
      )}

      {/* Floating Bottom Editorial Compare Bar */}
      {compareList.length > 0 && (
        <div
          role="region"
          aria-label="Tray perbandingan produk setara"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-4xl bg-white/95 backdrop-blur-md border border-[#DED5C6] shadow-[0_16px_40px_rgba(24,26,24,0.12)] px-4 py-3"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-wrap">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#BA5D38] shrink-0">
                <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {compareContextLabel} ({compareList.length}/{MAX_COMPARE})
                </span>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {compareList.map((item) => (
                  <div
                    key={item.id}
                    className="inline-flex items-center gap-2 pl-1.5 pr-2 py-1 bg-[#FAF8F4] border border-[#E5DDD0] text-[11px] shrink-0 max-w-[175px]"
                  >
                    <img
                      src={item.imageUrl || "/fallback-garment.svg"}
                      alt={item.name}
                      className="w-6 h-6 object-contain bg-white border border-[#E5DDD0] shrink-0"
                    />
                    <span className="truncate font-medium text-[#181A18]">{item.brand}</span>
                    <button
                      type="button"
                      onClick={() => handleToggleCompare(item)}
                      aria-label={`Hapus ${item.brand} dari perbandingan`}
                      className="text-[#8A7A68] hover:text-[#BA5D38] cursor-pointer shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!isFilteredToComparePeers && compareList.length < MAX_COMPARE && (
                <button
                  type="button"
                  onClick={handleFilterToComparePeers}
                  className="h-8 px-3 border border-[#DED5C6] bg-[#FAF8F4] hover:border-[#181A18] text-[#181A18] text-xs font-medium cursor-pointer transition-colors"
                >
                  Filter {compareContextLabel}
                </button>
              )}
              <button
                type="button"
                disabled={compareList.length < 2}
                onClick={() => setCompareModalOpen(true)}
                className="h-8 px-4 bg-[#181A18] hover:bg-[#BA5D38] disabled:bg-[#E8DFD1] disabled:text-[#8A7A68] text-white text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors"
              >
                {compareList.length < 2
                  ? `Pilih 1 ${compareContextLabel} lagi`
                  : `Bandingkan (${compareList.length})`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCompareList([]);
                  setMismatchCandidate(null);
                }}
                className="h-8 px-2.5 text-xs text-[#7A7267] hover:text-[#181A18] cursor-pointer"
              >
                Kosongkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Apple-to-Apple Side-by-Side Comparison Modal */}
      {compareModalOpen && compareList.length >= 2 && compareAnalysis && (() => {
        const hiddenSameCount = [
          !compareAnalysis.diffs.price,
          !compareAnalysis.diffs.rating,
          !compareAnalysis.diffs.formality && !compareAnalysis.diffs.traits,
          !compareAnalysis.diffs.occasions && !compareAnalysis.diffs.vibes,
          !compareAnalysis.diffs.skinTones,
          !compareAnalysis.diffs.material,
          !compareAnalysis.diffs.color,
        ].filter(Boolean).length;

        const genderBadge = getGenderLabel(compareList[0].gender);

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="compare-modal-title"
            className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
            onClick={() => setCompareModalOpen(false)}
          >
            <div
              className="w-full max-w-5xl max-h-[92vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-[#FAF9F7]">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-700 tracking-wide">
                    <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ASISTEN PUTUSAN APPLE-TO-APPLE</span>
                  </div>
                  <h2 id="compare-modal-title" className="font-semibold text-base sm:text-lg text-[#141414] mt-0.5">
                    {compareContextLabel} · {genderBadge} ({compareList.length} Produk Sejenis)
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCompareOnlyDiffs((prev) => !prev)}
                    aria-pressed={compareOnlyDiffs}
                    className={`h-8 px-3 rounded-full text-[11px] font-medium border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                      compareOnlyDiffs
                        ? "bg-teal-700 text-white border-teal-700 shadow-sm"
                        : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                    }`}
                  >
                    <Filter className="w-3 h-3" aria-hidden="true" />
                    <span>
                      {compareOnlyDiffs
                        ? hiddenSameCount > 0
                          ? `Fokus Perbedaan (${hiddenSameCount} sama disembunyikan)`
                          : "Fokus Perbedaan"
                        : "Tampilkan Semua Atribut"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareModalOpen(false)}
                    aria-label="Tutup modal perbandingan"
                    className="w-8 h-8 rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-[#141414] hover:text-white inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="overflow-auto flex-1">
                {/* Executive Decision Verdict Banner */}
                <div className="px-5 py-3.5 bg-teal-50/55 border-b border-teal-200/70 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-700 text-white text-[10px] font-semibold">
                      <Award className="w-3 h-3" aria-hidden="true" />
                      RINGKASAN PUTUSAN
                    </span>
                    <p className="text-xs font-semibold text-slate-900">
                      {compareAnalysis.headlineVerdict}
                    </p>
                  </div>
                  <div
                    className={`grid grid-cols-1 ${
                      compareAnalysis.items.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"
                    } gap-2`}
                  >
                    {compareAnalysis.items.map((entry) => (
                      <div
                        key={entry.sku.id}
                        className={`rounded-xl px-3 py-2 border text-[11px] leading-relaxed ${
                          entry.isBestValue
                            ? "bg-white border-teal-300 shadow-[0_1px_2px_rgba(15,118,110,0.08)]"
                            : "bg-white/80 border-slate-200/80"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span className="font-semibold text-slate-900 truncate">
                            Pilih {entry.sku.brand}
                          </span>
                          <span
                            className={`font-mono text-[10.5px] font-bold shrink-0 ${
                              entry.isBestValue ? "text-teal-700" : "text-slate-600"
                            }`}
                          >
                            Nilai {entry.valueScore}/100
                          </span>
                        </div>
                        <p className="text-slate-600">{entry.verdictLine}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Side-by-Side Decision Matrix */}
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 align-top">
                      <th className="p-4 w-36 sm:w-44 bg-[#FAF9F7] text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        Perbandingan
                      </th>
                      {compareAnalysis.items.map((entry) => {
                        const item = entry.sku;
                        return (
                          <th
                            key={item.id}
                            className={`p-4 min-w-[220px] border-l border-slate-100 font-normal ${
                              entry.isBestValue ? "bg-teal-50/20" : ""
                            }`}
                          >
                            <div className="space-y-2.5">
                              <div className="relative h-36 rounded-xl bg-white border border-slate-200/70 p-2 flex items-center justify-center">
                                <img
                                  src={item.imageUrl || "/fallback-garment.svg"}
                                  alt={item.name}
                                  className="max-h-full max-w-full object-contain"
                                  onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src = "/fallback-garment.svg";
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = compareList.filter((c) => c.id !== item.id);
                                    setCompareList(next);
                                    if (next.length < 2) setCompareModalOpen(false);
                                  }}
                                  aria-label={`Hapus ${item.brand}`}
                                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white border border-slate-200 text-slate-400 hover:text-red-600 inline-flex items-center justify-center cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 min-h-[20px]">
                                {entry.isBestValue && (
                                  <span className="px-2 py-0.5 bg-[#181A18] text-white text-[10px] font-semibold uppercase tracking-[0.1em]">
                                    Pilihan Terbaik
                                  </span>
                                )}
                                <span className="text-[10.5px] text-[#7A7267]">
                                  {[
                                    entry.isCheapest ? "Termurah" : null,
                                    entry.isTopRated ? "Rating Tertinggi" : null,
                                    entry.isMostReviewed ? "Terbanyak Diulas" : null,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                              </div>
                              <div>
                                <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#BA5D38]">
                                  {item.brand}
                                </div>
                                <div className="font-sans font-medium text-[13.5px] text-[#111111] line-clamp-2 leading-snug mt-0.5">
                                  {item.name}
                                </div>
                              </div>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {/* Row 1: Composite Buyer Value Index (0-100) */}
                    <tr>
                      <td className="p-3.5 bg-[#FAF9F7] font-medium text-[#181A18] align-top">
                        <div>Skor Nilai</div>
                        <div className="text-[10.5px] font-normal text-[#7A7267] mt-0.5">
                          Gabungan harga, rating &amp; ulasan
                        </div>
                      </td>
                      {compareAnalysis.items.map((entry) => (
                        <td
                          key={entry.sku.id}
                          className={`p-3.5 border-l border-slate-100 align-top ${
                            entry.isBestValue ? "bg-teal-50/20" : ""
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span
                              className={`font-mono text-base font-bold tabular-nums ${
                                entry.isBestValue ? "text-teal-700" : "text-slate-900"
                              }`}
                            >
                              {entry.valueScore}
                              <span className="text-[11px] font-normal text-slate-400"> / 100</span>
                            </span>
                            <span className="text-[10px] font-mono text-slate-500">
                              Bayesian {entry.bayesianRating}★
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                entry.isBestValue ? "bg-teal-600" : "bg-slate-400"
                              }`}
                              style={{ width: `${entry.valueScore}%` }}
                            />
                          </div>
                          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-500 font-mono">
                            <span>Hemat {entry.priceScore}%</span>
                            <span>Bukti {entry.trustScore}%</span>
                          </div>
                        </td>
                      ))}
                    </tr>

                    {/* Row 2: Price & Percentage Spread */}
                    {(!compareOnlyDiffs || compareAnalysis.diffs.price) && (
                      <tr>
                        <td className="p-3.5 bg-[#FAF9F7] font-medium text-slate-700 align-top">
                          Harga &amp; Selisih
                        </td>
                        {compareAnalysis.items.map((entry) => {
                          const item = entry.sku;
                          const priceBarPct =
                            compareAnalysis.maxPriceRp > 0
                              ? Math.max(15, Math.round((item.priceRp / compareAnalysis.maxPriceRp) * 100))
                              : 100;
                          return (
                            <td
                              key={item.id}
                              className={`p-3.5 border-l border-slate-100 font-mono align-top ${
                                entry.isBestValue ? "bg-teal-50/20" : ""
                              }`}
                            >
                              <div className="font-bold text-sm text-slate-900">
                                {item.priceUsd
                                  ? `$${item.priceUsd.toFixed(2)}`
                                  : `Rp ${item.priceRp.toLocaleString("id-ID")}`}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                ≈ Rp {item.priceRp.toLocaleString("id-ID")}
                              </div>
                              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    entry.priceDiffRp === 0 ? "bg-emerald-600" : "bg-amber-500"
                                  }`}
                                  style={{ width: `${priceBarPct}%` }}
                                />
                              </div>
                              {compareAnalysis.diffs.price && (
                                <div
                                  className={`text-[10.5px] mt-1 font-sans font-medium ${
                                    entry.priceDiffRp === 0 ? "text-emerald-700" : "text-slate-600"
                                  }`}
                                >
                                  {entry.priceDiffRp === 0
                                    ? "Paling hemat di perbandingan"
                                    : `+Rp ${entry.priceDiffRp.toLocaleString("id-ID")} (+${entry.priceDiffPct}% lebih mahal)`}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    )}

                    {/* Row 3: Rating & Review Proof Bar */}
                    {(!compareOnlyDiffs || compareAnalysis.diffs.rating) && (
                      <tr>
                        <td className="p-3.5 bg-[#FAF9F7] font-medium text-slate-700 align-top">
                          Rating &amp; Bukti Ulasan
                        </td>
                        {compareAnalysis.items.map((entry) => {
                          const item = entry.sku;
                          const soldPct =
                            compareAnalysis.maxSold > 0
                              ? Math.max(12, Math.round((item.soldCount / compareAnalysis.maxSold) * 100))
                              : 100;
                          return (
                            <td
                              key={item.id}
                              className={`p-3.5 border-l border-slate-100 font-mono align-top ${
                                entry.isBestValue ? "bg-teal-50/20" : ""
                              }`}
                            >
                              <div className="inline-flex items-center gap-1 font-semibold text-slate-900">
                                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                                <span>{item.rating.toFixed(1)} / 5.0</span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {item.soldCount.toLocaleString("id-ID")} ulasan terverifikasi
                              </div>
                              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    entry.isMostReviewed ? "bg-[#4E79A7]" : "bg-slate-300"
                                  }`}
                                  style={{ width: `${soldPct}%` }}
                                />
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    )}

                    {/* Row 4: Extracted Silhouette, Cut & Formality */}
                    {(!compareOnlyDiffs || compareAnalysis.diffs.formality || compareAnalysis.diffs.traits) && (
                      <tr>
                        <td className="p-3.5 bg-[#FAF9F7] font-medium text-slate-700 align-top">
                          <div>Gaya &amp; Potongan</div>
                          <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                            Diekstrak dari detail produk
                          </div>
                        </td>
                        {compareAnalysis.items.map((entry) => (
                          <td
                            key={entry.sku.id}
                            className={`p-3.5 border-l border-slate-100 align-top ${
                              entry.isBestValue ? "bg-teal-50/20" : ""
                            }`}
                          >
                            <div className="mb-1.5">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md text-[10.5px] font-semibold border ${
                                  entry.traits.formality === "Formal / Kantor"
                                    ? "bg-slate-900 text-white border-slate-900"
                                    : entry.traits.formality === "Smart-Casual"
                                    ? "bg-teal-50 text-teal-800 border-teal-200"
                                    : entry.traits.formality === "Sporty / Aktif"
                                    ? "bg-amber-50 text-amber-800 border-amber-200"
                                    : "bg-slate-100 text-slate-700 border-slate-200"
                                }`}
                              >
                                {entry.traits.formality}
                              </span>
                            </div>
                            {entry.traits.summaryTags.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {entry.traits.summaryTags.map((tag) => (
                                  <span
                                    key={tag}
                                    className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 text-[10.5px]"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-500">Potongan standar harian</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    )}

                    {/* Row 5: Occasions & Vibes (Highlighting Differentiating Tags) */}
                    {(!compareOnlyDiffs || compareAnalysis.diffs.occasions || compareAnalysis.diffs.vibes) && (
                      <tr>
                        <td className="p-3.5 bg-[#FAF9F7] font-medium text-slate-700 align-top">
                          <div>Acara &amp; Vibe</div>
                          <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                            Teal = pembeda unik
                          </div>
                        </td>
                        {compareAnalysis.items.map((entry) => {
                          const uniqueOccSet = new Set(entry.uniqueOccasions);
                          const uniqueVibeSet = new Set(entry.uniqueVibes);
                          return (
                            <td
                              key={entry.sku.id}
                              className={`p-3.5 border-l border-slate-100 align-top ${
                                entry.isBestValue ? "bg-teal-50/20" : ""
                              }`}
                            >
                              <div className="flex flex-wrap gap-1">
                                {(entry.sku.occasions || []).slice(0, 4).map((o) => (
                                  <span
                                    key={`occ-${o}`}
                                    className={`px-2 py-0.5 rounded text-[10.5px] capitalize border ${
                                      uniqueOccSet.has(o)
                                        ? "bg-teal-50 text-teal-800 border-teal-200 font-semibold"
                                        : "bg-slate-100 text-slate-600 border-transparent"
                                    }`}
                                  >
                                    {o}
                                  </span>
                                ))}
                                {(entry.sku.vibes || []).slice(0, 3).map((vb) => (
                                  <span
                                    key={`vibe-${vb}`}
                                    className={`px-2 py-0.5 rounded text-[10.5px] capitalize border ${
                                      uniqueVibeSet.has(vb)
                                        ? "bg-amber-50 text-amber-800 border-amber-200 font-semibold"
                                        : "bg-white text-slate-500 border-slate-200"
                                    }`}
                                  >
                                    {vb}
                                  </span>
                                ))}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    )}

                    {/* Row 6: Skin Tone Suitability (New Real Field from Catalog) */}
                    {(!compareOnlyDiffs || compareAnalysis.diffs.skinTones) && (
                      <tr>
                        <td className="p-3.5 bg-[#FAF9F7] font-medium text-slate-700 align-top">
                          Cocok Tone Kulit
                        </td>
                        {compareAnalysis.items.map((entry) => (
                          <td
                            key={entry.sku.id}
                            className={`p-3.5 border-l border-slate-100 align-top ${
                              entry.isBestValue ? "bg-teal-50/20" : ""
                            }`}
                          >
                            <div className="flex flex-wrap gap-1">
                              {(entry.sku.skinTones || []).length > 0 ? (
                                (entry.sku.skinTones || []).map((st) => (
                                  <span
                                    key={st}
                                    className="px-2 py-0.5 rounded bg-[#FAF9F7] border border-slate-200 text-slate-700 text-[10.5px]"
                                  >
                                    {SKIN_TONE_LABELS[st] || st}
                                  </span>
                                ))
                              ) : (
                                <span className="text-[11px] text-slate-500">Universal (semua tone)</span>
                              )}
                            </div>
                          </td>
                        ))}
                      </tr>
                    )}

                    {/* Row 7: Material (Hidden automatically if identical under Fokus Perbedaan) */}
                    {(!compareOnlyDiffs || compareAnalysis.diffs.material) && (
                      <tr>
                        <td className="p-3.5 bg-[#FAF9F7] font-medium text-slate-700 align-top">Material</td>
                        {compareAnalysis.items.map((entry) => (
                          <td
                            key={entry.sku.id}
                            className={`p-3.5 border-l border-slate-100 text-slate-800 align-top ${
                              entry.isBestValue ? "bg-teal-50/20" : ""
                            }`}
                          >
                            {entry.sku.material || "Standard Textile"}
                          </td>
                        ))}
                      </tr>
                    )}

                    {/* Row 8: Honest Color (Never forces brown Neutral Stone dot on blue/black shirts) */}
                    {(!compareOnlyDiffs || compareAnalysis.diffs.color) && (
                      <tr>
                        <td className="p-3.5 bg-[#FAF9F7] font-medium text-slate-700 align-top">Warna / Motif</td>
                        {compareAnalysis.items.map((entry) => (
                          <td
                            key={entry.sku.id}
                            className={`p-3.5 border-l border-slate-100 align-top ${
                              entry.isBestValue ? "bg-teal-50/20" : ""
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5 text-slate-800">
                              {entry.honestColor.hex && (
                                <span
                                  className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                                  style={{ backgroundColor: entry.honestColor.hex }}
                                />
                              )}
                              <span className={entry.honestColor.isFallback ? "text-slate-500 italic" : ""}>
                                {entry.honestColor.label}
                              </span>
                            </span>
                          </td>
                        ))}
                      </tr>
                    )}

                    {/* Row 9: Ecosystem Action Buttons (Studio + AI Stylist + Amazon) */}
                    <tr>
                      <td className="p-3.5 bg-[#FAF9F7] font-medium text-slate-700 align-top">
                        <div>Lanjutkan Aksi</div>
                        <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                          Uji padu-padan langsung
                        </div>
                      </td>
                      {compareAnalysis.items.map((entry) => {
                        const item = entry.sku;
                        return (
                          <td
                            key={item.id}
                            className={`p-3.5 border-l border-slate-100 align-top ${
                              entry.isBestValue ? "bg-teal-50/20" : ""
                            }`}
                          >
                            <div className="flex flex-wrap gap-1.5">
                              <Link
                                href={`/studio?sku=${encodeURIComponent(item.id)}`}
                                className="h-8 px-3 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
                              >
                                <Layers className="w-3 h-3" aria-hidden="true" />
                                <span>Pasang di Studio</span>
                              </Link>
                              <Link
                                href={`/?prompt=${encodeURIComponent(entry.stylistPrompt)}`}
                                className="h-8 px-2.5 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
                              >
                                <MessageSquare className="w-3 h-3" aria-hidden="true" />
                                <span>Tanya AI Stylist</span>
                              </Link>
                              {item.productUrl && (
                                <a
                                  href={item.productUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() =>
                                    trackAffiliateClick(
                                      "amazon",
                                      item.shopeeQuery || `${item.brand} ${item.name}`,
                                      "outfit_card"
                                    )
                                  }
                                  className="h-8 px-2.5 rounded-lg border border-slate-200 hover:border-slate-400 text-slate-700 text-[11px] font-medium inline-flex items-center gap-0.5 transition-colors"
                                >
                                  <span>Amazon</span>
                                  <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                                </a>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Airy Compact Quick View SKU Modal (Escape / Backdrop Closable) */}
      {quickViewSku && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quickview-sku-title"
          className="fixed inset-0 z-50 bg-[#181412]/45 backdrop-blur-[2px] flex items-center justify-center p-5 sm:p-6"
          onClick={() => setQuickViewSku(null)}
        >
          <div
            className="relative w-full max-w-[344px] sm:max-w-xl max-h-[82dvh] overflow-y-auto overscroll-contain bg-white rounded-3xl border border-[#E6DDD0] shadow-[0_20px_50px_rgba(24,20,18,0.22)] grid grid-cols-1 sm:grid-cols-12"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Floating Clean Close Button (frees full width for large readable title) */}
            <button
              type="button"
              onClick={() => setQuickViewSku(null)}
              aria-label="Tutup pratinjau produk"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full border border-[#E6DDD0] bg-white/95 text-[#2A211C] hover:bg-[#2A211C] hover:text-white inline-flex items-center justify-center shadow-sm transition-colors cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2]" />
            </button>

            {/* Compact Packshot Stage */}
            <div className="sm:col-span-5 bg-[#F6F1E9] px-6 py-4 sm:p-6 flex items-center justify-center border-b sm:border-b-0 sm:border-r border-[#EDE5D9]">
              <img
                src={quickViewSku.imageUrl || "/fallback-garment.svg"}
                alt={quickViewSku.name}
                className="w-full h-36 sm:h-60 object-contain mix-blend-multiply"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = "/fallback-garment.svg";
                }}
              />
            </div>

            {/* Simplified, Airy Key Highlights */}
            <div className="sm:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3.5">
                {/* Brand & Large Readable Title */}
                <div className="sm:pr-8">
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#B8542F]">
                    {quickViewSku.brand}
                  </p>
                  <h2
                    id="quickview-sku-title"
                    className="text-[18px] sm:text-[19px] font-semibold text-[#181A18] leading-snug mt-1 line-clamp-2"
                  >
                    {quickViewSku.name}
                  </h2>
                </div>

                {/* Big Price & Rating Hero Strip */}
                <div className="flex items-end justify-between gap-3 py-3 border-y border-[#EFE7DA]">
                  <div>
                    <div className="text-[24px] font-bold tracking-tight text-[#181A18] tabular-nums leading-none">
                      {quickViewSku.priceUsd
                        ? `$${quickViewSku.priceUsd.toFixed(2)}`
                        : `Rp ${quickViewSku.priceRp.toLocaleString("id-ID")}`}
                    </div>
                    {quickViewSku.priceUsd && (
                      <div className="text-[13px] font-medium text-[#6B5D52] tabular-nums mt-1.5">
                        ≈ Rp {quickViewSku.priceRp.toLocaleString("id-ID")}
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="inline-flex items-center gap-1 text-[15px] font-bold text-[#181A18] tabular-nums leading-none">
                      <Star className="w-4 h-4 fill-[#B8542F] text-[#B8542F]" aria-hidden="true" />
                      <span>{quickViewSku.rating}</span>
                    </div>
                    <div className="text-[12px] text-[#6B5D52] tabular-nums mt-1.5">
                      {quickViewSku.soldCount.toLocaleString("id-ID")} ulasan
                    </div>
                  </div>
                </div>

                {/* Simple Airy Key Spec Pills (replaces 4 heavy boxed cards + ASIN clutter) */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1.5 rounded-full bg-[#F7F3EC] text-[13px] font-medium text-[#2A211C]">
                    {getSubCategoryLabel(quickViewSku.subCategory, quickViewSku.category)}
                  </span>
                  <span className="px-3 py-1.5 rounded-full bg-[#F7F3EC] text-[13px] font-medium text-[#2A211C]">
                    {getGenderLabel(quickViewSku.gender)}
                  </span>
                  {quickViewSku.material && quickViewSku.material !== "Standard Textile" && (
                    <span className="px-3 py-1.5 rounded-full bg-[#F7F3EC] text-[13px] font-medium text-[#2A211C]">
                      {quickViewSku.material}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F7F3EC] text-[13px] font-medium text-[#2A211C]">
                    {quickViewSku.colorHex && (
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: quickViewSku.colorHex }}
                      />
                    )}
                    <span>{quickViewSku.colorName || "Netral"}</span>
                  </span>
                </div>
              </div>

              {/* Clean Full-Height Action Buttons (zero squishing) */}
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      handleToggleCompare(quickViewSku);
                      setQuickViewSku(null);
                    }}
                    className="h-11 px-3 rounded-xl border border-[#2A211C]/20 bg-white hover:bg-[#2A211C] hover:text-white text-[#2A211C] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Scale className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{isInCompare(quickViewSku.id) ? "Hapus" : "Bandingkan"}</span>
                  </button>
                  <Link
                    href={`/studio?sku=${encodeURIComponent(quickViewSku.id)}`}
                    className="h-11 px-3 rounded-xl bg-[#181A18] hover:bg-[#B8542F] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Coba di Studio</span>
                  </Link>
                </div>
                {quickViewSku.productUrl && (
                  <a
                    href={quickViewSku.productUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackAffiliateClick(
                        "amazon",
                        quickViewSku.shopeeQuery || `${quickViewSku.brand} ${quickViewSku.name}`,
                        "outfit_card"
                      )
                    }
                    className="w-full h-10 px-4 rounded-xl bg-[#F7F3EC] hover:bg-[#EFE7DA] text-[#2A211C] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>Lihat di Amazon</span>
                    <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Responsive Filter Bottom Sheet (Mobile < lg) & Slide-Over Drawer (Desktop lg+) */}
      {filterSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter Koleksi Lookbook"
          className="fixed inset-0 z-[70] flex items-end lg:items-stretch lg:justify-end bg-[#1C1613]/40 backdrop-blur-[2px]"
          onClick={() => setFilterSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full lg:w-[420px] max-h-[86vh] lg:max-h-screen bg-[#FDFBF8] text-[#2A211C] rounded-t-3xl lg:rounded-none lg:rounded-l-2xl shadow-[0_-12px_40px_rgba(42,33,28,0.22)] flex flex-col overflow-hidden"
          >
            {/* Mobile Drag Handle */}
            <div className="lg:hidden flex justify-center pt-2.5 pb-1 shrink-0">
              <span className="w-10 h-1 rounded-full bg-[#D8CBB6]" />
            </div>

            {/* Sheet Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#EFE7DA] shrink-0">
              <div>
                <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#2A211C]">
                  Filter Koleksi
                </h2>
                <p className="text-[11.5px] text-[#7A6A5E] tabular-nums">
                  {matchedCount.toLocaleString("id-ID")} produk cocok saat ini
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFilterSheetOpen(false)}
                aria-label="Tutup panel filter"
                className="w-9 h-9 rounded-full bg-[#F5EFE6] hover:bg-[#EAE0D0] text-[#2A211C] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Facets (Tappable Chips — Zero Stacked Dropdowns!) */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 divide-y divide-[#EFE7DA]">
              {/* 1. Gender */}
              <div className="pb-4 space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A6A5E]">
                  Gender
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "all", label: "Semua" },
                      { id: "wanita", label: "Wanita" },
                      { id: "pria", label: "Pria" },
                    ] as const
                  ).map((g) => {
                    const active = genderMode === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setGenderMode(g.id)}
                        className={`h-9 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#B8542F] text-white border-[#B8542F] shadow-[0_2px_8px_rgba(184,84,47,0.28)]"
                            : "bg-white text-[#4E4239] border-[#E5DAC8] hover:border-[#2A211C]"
                        }`}
                      >
                        {g.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Rentang Harga */}
              <div className="py-4 space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A6A5E]">
                  Rentang Harga
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {PRICE_PRESETS.map((p) => {
                    const active = pricePreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPricePreset(p.id)}
                        className={`h-9 px-3 rounded-xl text-xs font-medium border transition-colors cursor-pointer text-left flex items-center justify-between ${
                          active
                            ? "bg-[#2A211C] text-[#FAF6EE] border-[#2A211C]"
                            : "bg-white text-[#4E4239] border-[#E5DAC8] hover:border-[#2A211C]"
                        }`}
                      >
                        <span>{p.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[#E8A587] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Acara Pemakaian */}
              <div className="py-4 space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A6A5E]">
                  Acara Pemakaian
                </div>
                <div className="flex flex-wrap gap-2">
                  {OCCASION_OPTIONS.map((o) => {
                    const active = occasionFilter === o.id;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setOccasionFilter(o.id)}
                        className={`h-8 px-3.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#2A211C] text-[#FAF6EE] border-[#2A211C]"
                            : "bg-white text-[#4E4239] border-[#E5DAC8] hover:border-[#2A211C]"
                        }`}
                      >
                        {o.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Rating Minimal */}
              <div className="py-4 space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A6A5E]">
                  Rating Ulasan
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { val: 0, label: "Semua" },
                    { val: 4.0, label: "★ 4.0+" },
                    { val: 4.5, label: "★ 4.5+" },
                  ].map((r) => {
                    const active = minRating === r.val;
                    return (
                      <button
                        key={r.val}
                        type="button"
                        onClick={() => setMinRating(r.val)}
                        className={`h-9 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#2A211C] text-[#FAF6EE] border-[#2A211C]"
                            : "bg-white text-[#4E4239] border-[#E5DAC8] hover:border-[#2A211C]"
                        }`}
                      >
                        {r.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Jenis Item / Sub-Kategori */}
              <div className="py-4 space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A6A5E]">
                  {category === "all" ? "Jenis Populer" : `Jenis ${getCategoryLabel(category)}`}
                </div>
                <div className="flex flex-wrap gap-2">
                  {category === "all" ? (
                    QUICK_SUBCATEGORY_SHORTCUTS.map((sc) => (
                      <button
                        key={`${sc.category}-${sc.subCategory}`}
                        type="button"
                        onClick={() => {
                          setCategory(sc.category);
                          setSubCategory(sc.subCategory);
                          setBrandFilter("all");
                        }}
                        className="h-8 px-3 rounded-full text-xs font-medium bg-white text-[#4E4239] border border-[#E5DAC8] hover:border-[#2A211C] transition-colors cursor-pointer"
                      >
                        {sc.label}
                      </button>
                    ))
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setSubCategory("all")}
                        className={`h-8 px-3 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                          subCategory === "all"
                            ? "bg-[#2A211C] text-[#FAF6EE] border-[#2A211C]"
                            : "bg-white text-[#4E4239] border-[#E5DAC8]"
                        }`}
                      >
                        Semua
                      </button>
                      {subCategoriesForActiveCat.map((sub) => {
                        const count = subCategoryCounts[sub.id] ?? 0;
                        const active = subCategory === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            disabled={count === 0 && !active}
                            onClick={() => setSubCategory(active ? "all" : sub.id)}
                            className={`h-8 px-3 rounded-full text-xs font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-40 ${
                              active
                                ? "bg-[#2A211C] text-[#FAF6EE] border-[#2A211C]"
                                : "bg-white text-[#4E4239] border-[#E5DAC8] hover:border-[#2A211C]"
                            }`}
                          >
                            <span>{sub.label}</span>
                            <span className="text-[10.5px] opacity-70 tabular-nums">{count}</span>
                          </button>
                        );
                      })}
                    </>
                  )}
                </div>
              </div>

              {/* 6. Searchable Brand Picker (732 Brands — Zero Giant Select!) */}
              <div className="pt-4 pb-2 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A6A5E]">
                    Merek Resmi ({brandsList.length})
                  </span>
                  {brandFilter !== "all" && (
                    <button
                      type="button"
                      onClick={() => setBrandFilter("all")}
                      className="text-[11px] font-medium text-[#B8542F] cursor-pointer"
                    >
                      Hapus merek
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-[#8A7A6B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={brandSearch}
                    onChange={(e) => setBrandSearch(e.target.value)}
                    placeholder="Cari merek (mis. Skechers, Levi's, adidas)..."
                    className="w-full h-9 pl-8 pr-8 rounded-xl bg-white border border-[#DFD3C1] focus:border-[#2A211C] text-xs text-[#2A211C] outline-none"
                  />
                  {brandSearch && (
                    <button
                      type="button"
                      onClick={() => setBrandSearch("")}
                      aria-label="Hapus pencarian merek"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A7A6B] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setBrandFilter("all")}
                    className={`h-8 px-3 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                      brandFilter === "all"
                        ? "bg-[#2A211C] text-[#FAF6EE] border-[#2A211C]"
                        : "bg-white text-[#4E4239] border-[#E5DAC8] hover:border-[#2A211C]"
                    }`}
                  >
                    Semua Merek
                  </button>
                  {visibleBrandOptions.map((b) => {
                    const active = brandFilter === b;
                    return (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setBrandFilter(active ? "all" : b)}
                        className={`h-8 px-3 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#B8542F] text-white border-[#B8542F]"
                            : "bg-white text-[#4E4239] border-[#E5DAC8] hover:border-[#2A211C]"
                        }`}
                      >
                        {b}
                      </button>
                    );
                  })}
                  {brandSearch.trim() && visibleBrandOptions.length === 0 && (
                    <p className="text-xs text-[#8A7A6B] py-1">
                      Merek &ldquo;{brandSearch}&rdquo; tidak ditemukan pada kategori ini.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Sticky Bottom CTA Footer */}
            <div className="px-5 py-3.5 bg-[#FAF6EE] border-t border-[#E6DDD0] flex items-center gap-2.5 shrink-0 pb-[calc(14px+env(safe-area-inset-bottom,0px))]">
              <button
                type="button"
                onClick={() => {
                  resetAllFilters();
                  setBrandSearch("");
                }}
                className="h-11 px-5 rounded-full bg-white border border-[#D8CBB6] hover:border-[#2A211C] text-xs font-medium text-[#2A211C] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterSheetOpen(false)}
                className="flex-1 h-11 px-5 rounded-full bg-[#2A211C] hover:bg-[#B8542F] text-[#FAF6EE] text-[13px] font-medium inline-flex items-center justify-center transition-colors cursor-pointer shadow-[0_3px_12px_rgba(42,33,28,0.2)]"
              >
                Tampilkan {matchedCount.toLocaleString("id-ID")} Produk
              </button>
            </div>
          </div>
        </div>
      )}

      <BackToTopButton />
    </section>
  );
}
