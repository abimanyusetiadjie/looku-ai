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
  Sparkles,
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

const PRICE_PRESETS: Array<{ id: string; label: string; minPrice: number; maxPrice: number }> = [
  { id: "all", label: "Semua Harga", minPrice: 0, maxPrice: 0 },
  { id: "u320", label: "≤ $20 (Rp 320rb)", minPrice: 0, maxPrice: 320000 },
  { id: "u640", label: "≤ $40 (Rp 640rb)", minPrice: 0, maxPrice: 640000 },
  { id: "u1000", label: "≤ $62 (Rp 1jt)", minPrice: 0, maxPrice: 1000000 },
  { id: "u1600", label: "≤ $100 (Rp 1,6jt)", minPrice: 0, maxPrice: 1600000 },
  { id: "o1000", label: "> $62 (Rp 1jt+)", minPrice: 1000000, maxPrice: 0 },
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
  const [brandFilter, setBrandFilter] = useState("all");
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
    if (urlCat) {
      setCategory(urlCat);
      setSubCategory(urlSub || "all");
      setBrandFilter("all");
    } else if (urlSub) {
      setSubCategory(urlSub);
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

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 220);
    return () => clearTimeout(t);
  }, [q]);

  // Global keyboard shortcuts: '/' focuses search, 'Escape' closes active modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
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
  }, [quickViewSku, compareModalOpen]);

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

  // Reset contextual brand if no longer available in newly filtered category/subCategory
  useEffect(() => {
    if (brandFilter !== "all" && brandsList.length > 0 && !brandsList.includes(brandFilter)) {
      setBrandFilter("all");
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

  return (
    <section className={`w-full max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 pt-8 space-y-6 ${compareList.length > 0 ? "pb-32" : "pb-16"}`}>
      {/* Luxury Editorial Archive Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#E8DFD1]">
        <div className="space-y-1.5">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#BA5D38]">
            732 Brand Resmi · 100% Packshot Murni · Amazon Reviews 2023
          </div>
          <h1 className="font-serif font-medium tracking-tight text-3xl sm:text-4xl text-[#181A18]">
            Lookbook &amp; Katalog <span className="italic font-normal">({totalCatalog.toLocaleString("id-ID")} SKU)</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#66635E] max-w-2xl">
            Saring produk secara presisi menurut kategori &amp; jenis item, lalu klik <b>Bandingkan</b> untuk
            membandingkan 2–3 produk sejenis secara <b>apple-to-apple</b> (baju vs baju, celana vs celana, sepatu vs sepatu).
          </p>
        </div>

        {/* Search ('/' shortcut) + Studio CTA */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <div className="relative w-full sm:w-72">
            <Search
              className="w-3.5 h-3.5 text-[#8A7A68] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari produk, bahan, brand, ASIN..."
              aria-label="Cari produk katalog (tekan garis miring untuk fokus)"
              className="w-full h-9 pl-9 pr-12 rounded-lg bg-white border border-[#D7CABC] focus:border-[#181A18] text-xs text-[#181A18] outline-none transition-colors"
            />
            {q ? (
              <button
                type="button"
                onClick={() => setQ("")}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A7A68] hover:text-[#181A18] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd
                aria-hidden="true"
                title="Tekan / untuk langsung mencari"
                className="hidden sm:inline-flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[#FAF8F5] border border-[#E8DFD1] text-[10px] font-mono text-[#66635E] pointer-events-none"
              >
                /
              </kbd>
            )}
          </div>

          <Link
            href="/studio"
            className="h-9 px-5 bg-[#181A18] hover:bg-[#BA5D38] text-white text-[11px] font-semibold uppercase tracking-[0.12em] inline-flex items-center justify-center transition-colors whitespace-nowrap"
          >
            Buka Studio 4-Slot
          </Link>
        </div>
      </div>

      {/* Unified Structured Filter Card */}
      <div className="rounded-2xl bg-white border border-black/[0.08] p-4 sm:p-5 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        {/* Row 1: Primary Categories with Live Counts + Gender Segmented Switch */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-black/[0.06]">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar" role="tablist" aria-label="Kategori produk">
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
                  className={`shrink-0 h-8 px-3 rounded-lg text-xs transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? "bg-[#141414] text-white font-semibold shadow-sm"
                      : "bg-[#FAF9F7] text-[#66635E] hover:text-[#141414] hover:bg-black/[0.05] font-medium"
                  }`}
                >
                  <span>{c.label}</span>
                  <span
                    className={`font-mono text-[10.5px] tabular-nums ${
                      active ? "text-white/75" : "text-[#8E8A84]"
                    }`}
                  >
                    {cnt}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Gender Segmented Pill */}
          <div
            className="inline-flex items-center p-1 rounded-lg bg-[#FAF9F7] border border-black/[0.08] self-start lg:self-auto shrink-0"
            role="group"
            aria-label="Filter gender"
          >
            {(
              [
                { id: "all", label: "Semua Gender" },
                { id: "wanita", label: "Wanita" },
                { id: "pria", label: "Pria" },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGenderMode(g.id)}
                className={`px-2.5 py-1 rounded-md text-xs transition-all cursor-pointer ${
                  genderMode === g.id
                    ? "bg-white text-[#141414] font-semibold shadow-sm"
                    : "text-[#66635E] hover:text-[#141414] font-medium"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        {/* Row 2: Contextual Sub-Category Pills (Jenis Produk — Apple-to-Apple Friendly!) */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[#66635E] mr-1 inline-flex items-center gap-1">
            <Filter className="w-3 h-3" aria-hidden="true" />
            <span>{category === "all" ? "Pilih Cepat Jenis:" : "Jenis Produk:"}</span>
          </span>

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
                className="h-7 px-2.5 rounded-full bg-[#FAF9F7] border border-black/10 hover:border-[#141414] hover:bg-white text-[11px] font-medium text-[#141414] transition-colors cursor-pointer"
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
                className={`h-7 px-3 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                  subCategory === "all"
                    ? "bg-[#2563EB] text-white border-[#2563EB]"
                    : "bg-white text-[#66635E] border-black/10 hover:border-black/30 hover:text-[#141414]"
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
                    className={`h-7 px-3 rounded-full text-[11px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed ${
                      active
                        ? "bg-[#2563EB] text-white border-[#2563EB]"
                        : "bg-white text-[#141414] border-black/12 hover:border-[#2563EB] hover:text-[#2563EB]"
                    }`}
                  >
                    <span>{sub.label}</span>
                    <span className={`font-mono text-[10px] ${active ? "text-blue-100" : "text-[#8E8A84]"}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </>
          )}
        </div>

        {/* Row 3: Faceted Dropdown Controls (Harga · Rating · Acara · Brand Kontekstual · Urutkan) */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <select
            value={pricePreset}
            onChange={(e) => setPricePreset(e.target.value)}
            aria-label="Filter rentang harga"
            className="h-8 px-2.5 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs text-[#141414] outline-none cursor-pointer focus:border-[#141414]"
          >
            {PRICE_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <select
            value={minRating}
            onChange={(e) => setMinRating(Number(e.target.value))}
            aria-label="Filter rating minimal"
            className="h-8 px-2.5 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs text-[#141414] outline-none cursor-pointer focus:border-[#141414]"
          >
            <option value={0}>Semua Rating</option>
            <option value={4.5}>★ 4.5 ke atas</option>
            <option value={4.0}>★ 4.0 ke atas</option>
          </select>

          <select
            value={occasionFilter}
            onChange={(e) => setOccasionFilter(e.target.value)}
            aria-label="Filter acara pemakaian"
            className="h-8 px-2.5 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs text-[#141414] outline-none cursor-pointer focus:border-[#141414]"
          >
            {OCCASION_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>

          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            aria-label="Filter brand kontekstual"
            className="h-8 px-2.5 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs text-[#141414] outline-none cursor-pointer max-w-[180px] focus:border-[#141414]"
          >
            <option value="all">
              Semua Brand ({brandsList.length})
            </option>
            {brandsList.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2 sm:ml-auto">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Urutkan katalog"
              className="h-8 px-2.5 rounded-lg bg-white border border-black/15 text-xs font-medium text-[#141414] outline-none cursor-pointer focus:border-[#141414]"
            >
              <option value="high_demand">Urut: Paling Diminati</option>
              <option value="reviews">Urut: Ulasan Terbanyak</option>
              <option value="rating">Urut: Rating Tertinggi</option>
              <option value="price_asc">Urut: Harga Termurah</option>
              <option value="price_desc">Urut: Harga Termahal</option>
            </select>

            {hasFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="h-8 px-2.5 rounded-lg border border-black/12 bg-white text-xs text-[#66635E] hover:text-[#141414] hover:border-black/30 inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Active Filter Chips (1-click dismiss) */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Filter aktif">
          {activeChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={chip.onClear}
              aria-label={`Hapus filter ${chip.label}`}
              className="h-7 px-2.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-600 hover:text-white text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>{chip.label}</span>
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            onClick={resetAllFilters}
            className="h-7 px-2.5 rounded-full text-[11px] font-medium text-[#66635E] hover:text-[#141414] underline underline-offset-2 cursor-pointer"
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
        <span role="status" aria-live="polite" className="font-mono text-[11px] tabular-nums text-[#66635E]">
          {loading && items.length === 0
            ? "Memuat katalog produk..."
            : `Menampilkan ${items.length} dari ${matchedCount.toLocaleString("id-ID")} produk`}
          {compareAnchor && (
            <span className="ml-2 font-sans text-blue-700 font-medium">
              · Mode Bandingkan aktif: {compareContextLabel} ({compareList.length}/{MAX_COMPARE})
            </span>
          )}
        </span>
        <Link
          href="/studio"
          className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-[#141414] hover:text-[#2563EB] transition-colors"
        >
          <span>Susun Padu Padan di Studio Flat-Lay →</span>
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
                    className={`relative aspect-[4/5] w-full rounded-xl bg-white overflow-hidden transition-all ${
                      selected
                        ? "border-2 border-[#2563EB] shadow-sm"
                        : "border border-black/[0.07] group-hover:border-black/25"
                    }`}
                  >
                    <img
                      src={sku.imageUrl || "/fallback-garment.svg"}
                      alt={sku.name}
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-contain p-4 bg-white group-hover:scale-[1.04] transition-transform duration-500"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "/fallback-garment.svg";
                      }}
                    />
                  </div>

                  {/* Clean Consumer-Friendly Metadata Below Photo */}
                  <div className="space-y-1.5 px-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-medium uppercase tracking-wider text-[#66635E] truncate">
                        {sku.brand}
                      </span>
                      <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#FAF9F7] text-[#66635E] border border-black/[0.08] truncate max-w-[115px]">
                        {subLabel}
                      </span>
                    </div>

                    <h3 className="text-xs sm:text-sm font-medium text-[#141414] line-clamp-1 leading-snug group-hover:text-[#2563EB] transition-colors">
                      {sku.name}
                    </h3>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="font-mono text-xs font-semibold text-[#141414] tabular-nums">
                        {sku.priceUsd ? `$${sku.priceUsd.toFixed(2)}` : `Rp ${sku.priceRp.toLocaleString("id-ID")}`}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#66635E] tabular-nums truncate">
                        <span>★ {sku.rating}</span>
                        <span>·</span>
                        <span>{sku.soldCount.toLocaleString("id-ID")}</span>
                      </span>
                    </div>
                  </div>
                </button>

                {/* Action Footer: Apple-to-Apple Compare + Studio + Detail */}
                <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-black/[0.06] px-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleToggleCompare(sku)}
                    title={
                      selected
                        ? "Hapus dari perbandingan"
                        : compatible
                        ? `Bandingkan produk ${subLabel} secara apple-to-apple`
                        : `Sedang membandingkan ${compareContextLabel}. Klik untuk pindah konteks ke ${subLabel}.`
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                      selected
                        ? "bg-blue-600 text-white"
                        : compatible
                        ? "bg-blue-50 text-blue-700 hover:bg-blue-100"
                        : "bg-[#FAF9F7] text-[#8E8A84] hover:text-[#141414]"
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
                      className="font-medium text-[#141414] hover:text-[#2563EB] transition-colors"
                    >
                      Studio →
                    </Link>
                    <button
                      type="button"
                      onClick={() => setQuickViewSku(sku)}
                      aria-label={`Detail ${sku.name}`}
                      className="text-[#66635E] hover:text-[#141414] inline-flex items-center gap-0.5 transition-colors cursor-pointer"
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

      {/* Floating Bottom Apple-to-Apple Compare Bar */}
      {compareList.length > 0 && (
        <div
          role="region"
          aria-label="Tray perbandingan produk apple-to-apple"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-4xl rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-2xl px-4 py-3"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-wrap">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-semibold text-blue-700 shrink-0">
                <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Apple-to-Apple · {compareContextLabel} ({compareList.length}/{MAX_COMPARE})
                </span>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {compareList.map((item) => (
                  <div
                    key={item.id}
                    className="inline-flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] shrink-0 max-w-[175px]"
                  >
                    <img
                      src={item.imageUrl || "/fallback-garment.svg"}
                      alt={item.name}
                      className="w-6 h-6 rounded object-contain bg-white border border-slate-200 shrink-0"
                    />
                    <span className="truncate font-medium text-slate-800">{item.brand}</span>
                    <button
                      type="button"
                      onClick={() => handleToggleCompare(item)}
                      aria-label={`Hapus ${item.brand} dari perbandingan`}
                      className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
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
                  className="h-8 px-3 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-medium cursor-pointer transition-colors"
                >
                  Filter Hanya {compareContextLabel}
                </button>
              )}
              <button
                type="button"
                disabled={compareList.length < 2}
                onClick={() => setCompareModalOpen(true)}
                className="h-8 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                {compareList.length < 2
                  ? `Pilih 1 ${compareContextLabel} lagi`
                  : `Bandingkan Sekarang (${compareList.length})`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCompareList([]);
                  setMismatchCandidate(null);
                }}
                className="h-8 px-2.5 rounded-lg text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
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
                              <div className="flex flex-wrap gap-1">
                                {entry.isBestValue && (
                                  <span className="px-2 py-0.5 rounded-full bg-teal-700 text-white text-[10px] font-semibold">
                                    Nilai Terbaik
                                  </span>
                                )}
                                {entry.isCheapest && (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                                    Harga Termurah
                                  </span>
                                )}
                                {entry.isTopRated && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                                    Rating Tertinggi
                                  </span>
                                )}
                                {entry.isMostReviewed && (
                                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold">
                                    Paling Teruji
                                  </span>
                                )}
                              </div>
                              <div>
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-700">
                                  {item.brand}
                                </div>
                                <div className="font-semibold text-xs text-slate-900 line-clamp-2 leading-snug mt-0.5">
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
                      <td className="p-3.5 bg-[#FAF9F7] font-medium text-slate-700 align-top">
                        <div>Indeks Nilai</div>
                        <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                          Gabungan harga, Bayesian ★ &amp; ulasan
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

      {/* Quick View SKU Modal (Escape / Backdrop Closable) */}
      {quickViewSku && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quickview-sku-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setQuickViewSku(null)}
        >
          <div
            className="w-full max-w-2xl bg-[#FAF9F7] rounded-2xl border border-black/10 shadow-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-2"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Left Packshot Preview */}
            <div className="bg-white p-6 flex items-center justify-center border-b sm:border-b-0 sm:border-r border-black/[0.08]">
              <img
                src={quickViewSku.imageUrl || "/fallback-garment.svg"}
                alt={quickViewSku.name}
                className="w-full max-h-72 object-contain"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = "/fallback-garment.svg";
                }}
              />
            </div>

            {/* Right Structured Details */}
            <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                      {quickViewSku.brand}
                    </p>
                    <h2
                      id="quickview-sku-title"
                      className="text-base sm:text-lg font-semibold text-[#141414] leading-snug mt-0.5"
                    >
                      {quickViewSku.name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuickViewSku(null)}
                    aria-label="Tutup pratinjau produk"
                    className="w-8 h-8 rounded-full border border-black/10 bg-white text-[#141414] hover:bg-[#141414] hover:text-white inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Price & Rating Row */}
                <div className="flex items-center justify-between py-2.5 border-y border-black/[0.08]">
                  <div>
                    <div className="font-mono text-lg font-bold text-[#141414] tabular-nums">
                      {quickViewSku.priceUsd
                        ? `$${quickViewSku.priceUsd.toFixed(2)}`
                        : `Rp ${quickViewSku.priceRp.toLocaleString("id-ID")}`}
                    </div>
                    {quickViewSku.priceUsd && (
                      <div className="text-[11px] text-[#66635E] font-mono tabular-nums">
                        ≈ Rp {quickViewSku.priceRp.toLocaleString("id-ID")}
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#141414]">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                      <span>{quickViewSku.rating} / 5.0</span>
                    </div>
                    <div className="text-[11px] text-[#66635E] font-mono">
                      {quickViewSku.soldCount.toLocaleString("id-ID")} ulasan terverifikasi
                    </div>
                  </div>
                </div>

                {/* Metadata Chips */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded-lg bg-white border border-black/[0.06]">
                    <span className="block text-[10px] text-[#66635E]">Jenis Produk</span>
                    <span className="font-medium text-[#141414]">
                      {getSubCategoryLabel(quickViewSku.subCategory, quickViewSku.category)}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-black/[0.06]">
                    <span className="block text-[10px] text-[#66635E]">Material</span>
                    <span className="font-medium text-[#141414] truncate block">
                      {quickViewSku.material || "Standard Textile"}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-black/[0.06]">
                    <span className="block text-[10px] text-[#66635E]">Warna</span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#141414]">
                      {quickViewSku.colorHex && (
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: quickViewSku.colorHex }}
                        />
                      )}
                      <span className="truncate">{quickViewSku.colorName || "Netral"}</span>
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-black/[0.06]">
                    <span className="block text-[10px] text-[#66635E]">Gender</span>
                    <span className="font-medium text-[#141414]">{getGenderLabel(quickViewSku.gender)}</span>
                  </div>
                </div>

                <div className="text-[10px] font-mono text-[#66635E]">
                  ID Katalog / ASIN: {quickViewSku.id}
                </div>
              </div>

              {/* Primary CTA Buttons */}
              <div className="flex flex-col gap-2 pt-2">
                <div className="flex flex-col sm:flex-row items-stretch gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleToggleCompare(quickViewSku);
                      setQuickViewSku(null);
                    }}
                    className="flex-1 h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {isInCompare(quickViewSku.id) ? "Hapus dari Bandingkan" : "Bandingkan Sejenis"}
                    </span>
                  </button>
                  <Link
                    href={`/studio?sku=${encodeURIComponent(quickViewSku.id)}`}
                    className="flex-1 h-10 px-4 rounded-xl bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Layers className="w-3.5 h-3.5" aria-hidden="true" />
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
                    className="h-9 px-4 rounded-xl bg-white border border-black/15 hover:border-[#141414] text-[#141414] text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors"
                  >
                    <span>Lihat Sumber Amazon</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <BackToTopButton />
    </section>
  );
}
