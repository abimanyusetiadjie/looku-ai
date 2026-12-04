"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { Search, ArrowUpRight, X, RotateCcw, Eye, Layers, Star } from "lucide-react";
import type { RagCatalogSku } from "@/lib/rag-types";
import { trackAffiliateClick } from "@/lib/affiliate";
import BackToTopButton from "@/components/BackToTopButton";

const CATEGORIES = [
  { id: "all", label: "Semua" },
  { id: "atasan", label: "Atasan" },
  { id: "bawahan", label: "Bawahan" },
  { id: "outer_hijab", label: "Outer & Knitwear" },
  { id: "sepatu", label: "Sepatu" },
  { id: "aksesoris", label: "Tas & Aksesoris" },
];

const CATEGORY_LABEL_MAP: Record<string, string> = {
  atasan: "Atasan",
  bawahan: "Bawahan",
  outer_hijab: "Outer & Knitwear",
  sepatu: "Sepatu",
  aksesoris: "Tas & Aksesoris",
};

const PRICE_LABEL_MAP: Record<number, string> = {
  320000: "≤ Rp 320rb",
  640000: "≤ Rp 640rb",
  1000000: "≤ Rp 1jt",
  1600000: "≤ Rp 1,6jt",
};

const PAGE_LIMIT = 24;

function getSegmentBadgeStyle(seg?: string): { short: string; cls: string } {
  if (!seg) return { short: "Katalog", cls: "bg-[#FAF9F7] text-[#66635E] border-black/10" };
  const lower = seg.toLowerCase();
  if (lower.includes("flagship")) {
    return { short: "Flagship", cls: "bg-[#EDF5F0] text-[#1F5E3B] border-[#1F5E3B]/20" };
  }
  if (lower.includes("premium")) {
    return { short: "Premium", cls: "bg-[#141414]/5 text-[#141414] border-black/15" };
  }
  if (lower.includes("quality-risk") || lower.includes("risk")) {
    return { short: "Quality-Risk", cls: "bg-[#FDF2EE] text-[#B85D3B] border-[#B85D3B]/25" };
  }
  return { short: "Value & Emerging", cls: "bg-[#FAF9F7] text-[#66635E] border-black/10" };
}

export default function CatalogExplorerPanel() {
  const [items, setItems] = useState<RagCatalogSku[]>([]);
  const [totalCatalog, setTotalCatalog] = useState<number>(1000);
  const [brandsList, setBrandsList] = useState<string[]>([]);
  const [segmentsList, setSegmentsList] = useState<string[]>([]);
  const [segmentCounts, setSegmentCounts] = useState<Record<string, number>>({});
  const [matchedCount, setMatchedCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [quickViewSku, setQuickViewSku] = useState<RagCatalogSku | null>(null);

  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [category, setCategory] = useState("all");
  const [genderMode, setGenderMode] = useState<"all" | "wanita" | "pria">("all");
  const [brandFilter, setBrandFilter] = useState("all");
  const [segmentFilter, setSegmentFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"high_demand" | "reviews" | "rating" | "price_asc" | "price_desc">("high_demand");
  const [maxPrice, setMaxPrice] = useState<number>(0);
  const [offset, setOffset] = useState<number>(0);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 220);
    return () => clearTimeout(t);
  }, [q]);

  // Global keyboard shortcuts: '/' focuses search, 'Escape' closes Quick View modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && quickViewSku) {
        setQuickViewSku(null);
        return;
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
  }, [quickViewSku]);

  const fetchCatalog = useCallback(
    async (nextOffset: number, append: boolean) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (debouncedQ) params.set("q", debouncedQ);
        if (category !== "all") params.set("category", category);
        if (genderMode !== "all") {
          params.set("gender", genderMode);
        }
        if (brandFilter !== "all") params.set("brand", brandFilter);
        if (segmentFilter !== "all") params.set("segment", segmentFilter);
        params.set("sort", sortBy);
        if (maxPrice > 0) params.set("maxPrice", String(maxPrice));
        params.set("limit", String(PAGE_LIMIT));
        params.set("offset", String(nextOffset));

        const res = await fetch(`/api/catalog?${params.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        setTotalCatalog(data.totalCatalog ?? 1000);
        setMatchedCount(data.matchedCount ?? 0);
        if (Array.isArray(data.brands) && data.brands.length > 0) setBrandsList(data.brands);
        if (Array.isArray(data.segments) && data.segments.length > 0) setSegmentsList(data.segments);
        if (data.segmentCounts) setSegmentCounts(data.segmentCounts);
        setItems((prev) => (append ? [...prev, ...(data.items || [])] : data.items || []));
      } finally {
        setLoading(false);
      }
    },
    [debouncedQ, category, genderMode, brandFilter, segmentFilter, sortBy, maxPrice]
  );

  useEffect(() => {
    setOffset(0);
    void fetchCatalog(0, false);
  }, [fetchCatalog]);

  const resetAllFilters = () => {
    setQ("");
    setCategory("all");
    setGenderMode("all");
    setBrandFilter("all");
    setSegmentFilter("all");
    setSortBy("high_demand");
    setMaxPrice(0);
  };

  const hasFilter = Boolean(
    debouncedQ ||
      category !== "all" ||
      genderMode !== "all" ||
      brandFilter !== "all" ||
      segmentFilter !== "all" ||
      maxPrice > 0 ||
      sortBy !== "high_demand"
  );

  const activeChips: Array<{ id: string; label: string; onClear: () => void }> = [];
  if (debouncedQ) activeChips.push({ id: "q", label: `Cari: "${debouncedQ}"`, onClear: () => setQ("") });
  if (category !== "all") {
    activeChips.push({
      id: "cat",
      label: `Kategori: ${CATEGORY_LABEL_MAP[category] || category}`,
      onClear: () => setCategory("all"),
    });
  }
  if (genderMode !== "all") {
    activeChips.push({
      id: "gender",
      label: `Gender: ${genderMode === "pria" ? "Pria" : "Wanita"}`,
      onClear: () => setGenderMode("all"),
    });
  }
  if (brandFilter !== "all") {
    activeChips.push({
      id: "brand",
      label: `Brand: ${brandFilter}`,
      onClear: () => setBrandFilter("all"),
    });
  }
  if (segmentFilter !== "all") {
    activeChips.push({
      id: "seg",
      label: `Klaster: ${getSegmentBadgeStyle(segmentFilter).short}`,
      onClear: () => setSegmentFilter("all"),
    });
  }
  if (maxPrice > 0) {
    activeChips.push({
      id: "price",
      label: `Harga: ${PRICE_LABEL_MAP[maxPrice] || `≤ Rp ${maxPrice.toLocaleString("id-ID")}`}`,
      onClear: () => setMaxPrice(0),
    });
  }

  return (
    <section className="w-full max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 pt-8 pb-16 space-y-6">
      {/* Calm Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-black/[0.08]">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-[#66635E]">
            {brandsList.length > 0 ? `${brandsList.length} Brand Terkurasi` : "732 Brand Terkurasi"} · 100% Packshot Murni (McAuley-Lab/Amazon-Reviews-2023)
          </div>
          <h1 className="font-semibold tracking-[-0.025em] text-3xl sm:text-4xl text-[#141414]">
            Katalog Fashion ({totalCatalog.toLocaleString("id-ID")} SKU)
          </h1>
          <p className="text-xs sm:text-sm text-[#66635E] max-w-2xl">
            Jelajahi 1.000 produk packshot murni dari ratusan brand resmi, klik kartu untuk pratinjau cepat (Quick View),
            atau langsung pasang ke Studio Flat-Lay 4-Slot.
          </p>
        </div>

        {/* Search (with '/' shortcut) + Direct Action Links */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-[#8E8A84] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari produk, ASIN, brand..."
              aria-label="Cari produk katalog (tekan garis miring untuk fokus)"
              className="w-full h-9 pl-9 pr-12 rounded-lg bg-white border border-black/12 focus:border-[#141414] text-xs text-[#141414] outline-none transition-colors"
            />
            {q ? (
              <button
                type="button"
                onClick={() => setQ("")}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E8A84] hover:text-[#141414] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd
                aria-hidden="true"
                title="Tekan / untuk langsung mencari"
                className="hidden sm:inline-flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[#FAF9F7] border border-black/12 text-[10px] font-mono text-[#66635E] pointer-events-none"
              >
                /
              </kbd>
            )}
          </div>

          <Link
            href="/studio"
            className="h-9 px-4 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center justify-center transition-colors whitespace-nowrap"
          >
            Buka Studio Bundling
          </Link>
        </div>
      </div>

      {/* K-Means Quick Cluster Filter Strip */}
      {segmentsList.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSegmentFilter("all")}
            className={`h-8 px-3 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
              segmentFilter === "all"
                ? "bg-[#141414] text-white border-[#141414]"
                : "bg-white text-[#66635E] border-black/10 hover:border-black/30 hover:text-[#141414]"
            }`}
          >
            Semua Klaster ({totalCatalog.toLocaleString("id-ID")})
          </button>
          {segmentsList.map((seg) => {
            const active = segmentFilter === seg;
            const badge = getSegmentBadgeStyle(seg);
            return (
              <button
                key={seg}
                type="button"
                onClick={() => setSegmentFilter(active ? "all" : seg)}
                className={`h-8 px-3 rounded-full text-xs font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? "bg-[#141414] text-white border-[#141414]"
                    : "bg-white text-[#66635E] border-black/10 hover:border-black/30 hover:text-[#141414]"
                }`}
              >
                <span>{badge.short}</span>
                <span className={`font-mono text-[11px] tabular-nums ${active ? "text-white/75" : "text-[#8E8A84]"}`}>
                  {segmentCounts[seg] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Clean Filter Ribbon */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Underline Category Tabs */}
        <div className="flex items-center gap-6 overflow-x-auto no-scrollbar border-b border-black/[0.06] lg:border-b-0">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`shrink-0 pb-1.5 text-xs transition-colors cursor-pointer border-b-[1.5px] ${
                category === c.id
                  ? "text-[#141414] font-semibold border-[#141414]"
                  : "text-[#66635E] border-transparent hover:text-[#141414]"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Gender + Brand + Price + ML Sort Dropdowns */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-3 mr-1">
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
                className={`text-xs transition-colors cursor-pointer ${
                  genderMode === g.id
                    ? "text-[#141414] font-semibold underline underline-offset-4"
                    : "text-[#66635E] hover:text-[#141414]"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            aria-label="Filter brand katalog"
            className="h-8 px-2.5 rounded-lg bg-white border border-black/12 text-xs text-[#141414] outline-none cursor-pointer max-w-[165px]"
          >
            <option value="all">
              Semua Brand{brandsList.length > 0 ? ` (${brandsList.length})` : ""}
            </option>
            {brandsList.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            aria-label="Filter harga maksimal"
            className="h-8 px-2.5 rounded-lg bg-white border border-black/12 text-xs text-[#141414] outline-none cursor-pointer"
          >
            <option value={0}>Semua Harga</option>
            <option value={320000}>≤ $20 (Rp 320rb)</option>
            <option value={640000}>≤ $40 (Rp 640rb)</option>
            <option value={1000000}>≤ $62 (Rp 1jt)</option>
            <option value={1600000}>≤ $100 (Rp 1,6jt)</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Urutkan katalog"
            className="h-8 px-2.5 rounded-lg bg-white border border-black/12 text-xs text-[#141414] outline-none cursor-pointer"
          >
            <option value="high_demand">Urut: High-Demand ML</option>
            <option value="reviews">Urut: Ulasan Terbanyak</option>
            <option value="rating">Urut: Rating Tertinggi</option>
            <option value="price_asc">Urut: Harga Termurah</option>
            <option value="price_desc">Urut: Harga Termahal</option>
          </select>

          {hasFilter && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="h-8 px-2.5 rounded-lg border border-black/12 text-xs text-[#66635E] hover:text-[#141414] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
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
              className="h-7 px-2.5 rounded-full bg-[#EDF5F0] text-[#1F5E3B] border border-[#1F5E3B]/20 hover:bg-[#1F5E3B] hover:text-white text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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

      {/* Accessible Result Count Line (aria-live="polite") */}
      <div className="flex items-center justify-between text-xs text-[#66635E]">
        <span
          role="status"
          aria-live="polite"
          className="font-mono text-[11px] tabular-nums text-[#66635E]"
        >
          {loading && items.length === 0
            ? "Memuat katalog produk..."
            : `Menampilkan ${items.length} dari ${matchedCount.toLocaleString("id-ID")} produk`}
        </span>
        <Link
          href="/studio"
          className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-[#141414] hover:text-[#B85D3B] transition-colors"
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
          <p className="text-xs text-[#66635E]">Coba ubah filter klaster, rentang harga, atau kata kunci pencarian.</p>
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
            const segBadge = getSegmentBadgeStyle(sku.mlSegmentName);

            return (
              <article key={sku.id} className="group flex flex-col justify-between space-y-3">
                {/* Pure Uncluttered Packshot Card (Zero Overlay) — Click Opens Quick View */}
                <button
                  type="button"
                  onClick={() => setQuickViewSku(sku)}
                  aria-label={`Pratinjau cepat ${sku.name} oleh ${sku.brand}`}
                  className="text-left space-y-3 cursor-pointer"
                >
                  <div className="relative aspect-[4/5] w-full rounded-xl bg-white border border-black/[0.07] group-hover:border-black/25 overflow-hidden transition-colors">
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

                  {/* Clean Metadata Hierarchy Below Photo */}
                  <div className="space-y-1.5 px-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-medium uppercase tracking-wider text-[#66635E] truncate">
                        {sku.brand}
                      </span>
                      <span
                        className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-medium border ${segBadge.cls}`}
                      >
                        {segBadge.short}
                      </span>
                    </div>

                    <h3 className="text-xs sm:text-sm font-medium text-[#141414] line-clamp-1 leading-snug group-hover:text-[#B85D3B] transition-colors">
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

                {/* Action Footer: Quick View + Studio + Amazon Source */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/[0.06] px-0.5 text-[11px]">
                  <Link
                    href={`/studio?sku=${encodeURIComponent(sku.id)}`}
                    className="font-medium text-[#141414] hover:text-[#B85D3B] transition-colors"
                  >
                    Pasang di Studio →
                  </Link>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setQuickViewSku(sku)}
                      className="text-[#66635E] hover:text-[#141414] inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3 h-3" aria-hidden="true" />
                      <span>Detail</span>
                    </button>
                    {sku.productUrl && (
                      <a
                        href={sku.productUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackAffiliateClick(
                            "amazon",
                            sku.shopeeQuery || `${sku.brand} ${sku.name}`,
                            "outfit_card"
                          )
                        }
                        className="text-[#66635E] hover:text-[#141414] inline-flex items-center gap-0.5 transition-colors"
                      >
                        <span>Amazon</span>
                        <ArrowUpRight className="w-2.5 h-2.5" aria-hidden="true" />
                      </a>
                    )}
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

      {/* Quick View SKU Modal (Escape / Backdrop Closable) */}
      {quickViewSku && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quickview-sku-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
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
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B85D3B]">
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
                      <Star className="w-3.5 h-3.5 fill-[#B85D3B] text-[#B85D3B]" aria-hidden="true" />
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
                    <span className="block text-[10px] text-[#66635E]">Kategori</span>
                    <span className="font-medium text-[#141414]">
                      {CATEGORY_LABEL_MAP[quickViewSku.category] || quickViewSku.category}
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
                    <span className="font-medium text-[#141414] capitalize">{quickViewSku.gender}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-black/[0.06]">
                    <span className="block text-[10px] text-[#66635E]">Klaster Portofolio</span>
                    <span className="font-medium text-[#1F5E3B]">
                      {getSegmentBadgeStyle(quickViewSku.mlSegmentName).short}
                    </span>
                  </div>
                </div>

                <div className="text-[10px] font-mono text-[#66635E]">
                  ID Katalog / ASIN: {quickViewSku.id}
                </div>
              </div>

              {/* Primary CTA Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch gap-2 pt-2">
                <Link
                  href={`/studio?sku=${encodeURIComponent(quickViewSku.id)}`}
                  className="flex-1 h-10 px-4 rounded-xl bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Coba di Studio 4-Slot</span>
                </Link>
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
                    className="h-10 px-4 rounded-xl bg-white border border-black/15 hover:border-[#141414] text-[#141414] text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors"
                  >
                    <span>Sumber Amazon</span>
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
