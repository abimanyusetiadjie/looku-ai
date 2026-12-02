"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Search, ArrowUpRight, X, RotateCcw, TrendingUp } from "lucide-react";
import type { RagCatalogSku } from "@/lib/rag-types";
import { trackAffiliateClick } from "@/lib/affiliate";

const CATEGORIES = [
  { id: "all", label: "Semua" },
  { id: "atasan", label: "Atasan" },
  { id: "bawahan", label: "Bawahan" },
  { id: "outer_hijab", label: "Outer & Hijab" },
  { id: "sepatu", label: "Sepatu" },
  { id: "aksesoris", label: "Tas & Aksesoris" },
];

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

  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [category, setCategory] = useState("all");
  const [genderMode, setGenderMode] = useState<"all" | "hijab" | "wanita" | "pria">("all");
  const [brandFilter, setBrandFilter] = useState("all");
  const [segmentFilter, setSegmentFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"high_demand" | "reviews" | "rating" | "price_asc" | "price_desc">("high_demand");
  const [maxPrice, setMaxPrice] = useState<number>(0);
  const [offset, setOffset] = useState<number>(0);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 220);
    return () => clearTimeout(t);
  }, [q]);

  const fetchCatalog = useCallback(
    async (nextOffset: number, append: boolean) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (debouncedQ) params.set("q", debouncedQ);
        if (category !== "all") params.set("category", category);
        if (genderMode === "hijab") {
          params.set("gender", "wanita");
          params.set("hijab", "true");
        } else if (genderMode !== "all") {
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

  const hasFilter = Boolean(
    debouncedQ ||
      category !== "all" ||
      genderMode !== "all" ||
      brandFilter !== "all" ||
      segmentFilter !== "all" ||
      maxPrice > 0 ||
      sortBy !== "high_demand"
  );

  return (
    <section className="w-full max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 pt-8 pb-16 space-y-7">
      {/* Calm B2B Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-black/[0.08]">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-[#66635E]">
            {brandsList.length > 0 ? `${brandsList.length} Brand Terkurasi` : "732 Brand Terkurasi"} · 100% Packshot Murni (McAuley-Lab/Amazon-Reviews-2023)
          </div>
          <h1 className="font-semibold tracking-[-0.025em] text-3xl sm:text-4xl text-[#141414]">
            Katalog B2B ({totalCatalog.toLocaleString("id-ID")} SKU)
          </h1>
          <p className="text-xs sm:text-sm text-[#66635E] max-w-2xl">
            Pisahkan produk <strong>Flagship</strong> vs <strong>Quality-Risk</strong> berdasarkan
            klaster K-Means &amp; probabilitas High-Demand ML, lalu kirim langsung ke Studio
            Bundling atau Simulator ML.
          </p>
        </div>

        {/* Search + Direct Action Links */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#8E8A84] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari produk, ASIN, brand..."
              className="w-full h-9 pl-9 pr-8 rounded-lg bg-white border border-black/12 focus:border-[#141414] text-xs text-[#141414] outline-none transition-colors"
            />
            {q && (
              <button
                type="button"
                onClick={() => setQ("")}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E8A84] hover:text-[#141414] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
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

      {/* B2B K-Means Quick Cluster Filter Strip */}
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
                  : "text-[#8E8A84] border-transparent hover:text-[#141414]"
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
                { id: "hijab", label: "Modest" },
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
                    : "text-[#8E8A84] hover:text-[#141414]"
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
            onChange={(e) => setSortBy(e.target.value as any)}
            aria-label="Urutkan katalog B2B"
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
              onClick={() => {
                setQ("");
                setCategory("all");
                setGenderMode("all");
                setBrandFilter("all");
                setSegmentFilter("all");
                setSortBy("high_demand");
                setMaxPrice(0);
              }}
              className="h-8 px-2.5 rounded-lg border border-black/12 text-xs text-[#66635E] hover:text-[#141414] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Subtle Count Line */}
      <div className="flex items-center justify-between text-xs text-[#66635E]">
        <span className="font-mono text-[11px] tabular-nums text-[#8E8A84]">
          Menampilkan {items.length} dari {matchedCount.toLocaleString("id-ID")} SKU
        </span>
        <Link
          href="/analytics"
          className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-[#141414] hover:text-[#B85D3B] transition-colors"
        >
          <TrendingUp className="w-3.5 h-3.5 text-[#B85D3B]" />
          <span>Lihat Tabel 1.000 SKU &amp; 4 Kuadran K-Means di /analytics</span>
        </Link>
      </div>

      {/* Zero-Overlay 4-Column Packshot Gallery (All B2B ML Metadata Strictly Below Photo) */}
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
        <div className="py-20 text-center bg-white border border-black/[0.08] rounded-2xl space-y-1.5">
          <p className="font-semibold tracking-tight text-xl text-[#141414]">Tidak ada produk yang cocok</p>
          <p className="text-xs text-[#8E8A84]">Coba ubah filter klaster K-Means atau kata kunci pencarian.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-10">
          {items.map((sku) => {
            const segBadge = getSegmentBadgeStyle(sku.mlSegmentName);
            const probPct =
              typeof sku.mlHighDemandProb === "number"
                ? Math.round(sku.mlHighDemandProb * 100)
                : null;

            return (
              <article key={sku.id} className="group flex flex-col justify-between space-y-3">
                {/* Pure Uncluttered Packshot Card (Zero Overlay) */}
                <Link href={`/studio?sku=${encodeURIComponent(sku.id)}`} className="space-y-3">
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
                      <span className="text-[10px] font-medium uppercase tracking-wider text-[#8E8A84] truncate">
                        {sku.brand}
                      </span>
                      <span
                        className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-medium border ${segBadge.cls}`}
                      >
                        {segBadge.short}
                      </span>
                    </div>

                    <h3 className="text-xs sm:text-sm font-medium text-[#141414] line-clamp-1 leading-snug">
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

                    {probPct !== null && (
                      <div className="flex items-center justify-between text-[11px] text-[#66635E]">
                        <span>Peluang High-Demand ML</span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            probPct >= 50 ? "text-[#1F5E3B]" : probPct >= 26 ? "text-[#B85D3B]" : "text-[#8E8A84]"
                          }`}
                        >
                          {probPct}%
                        </span>
                      </div>
                    )}
                  </div>
                </Link>

                {/* Action Footer: Studio + ML Simulator + Amazon Source */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/[0.06] px-0.5 text-[11px]">
                  <Link
                    href={`/studio?sku=${encodeURIComponent(sku.id)}`}
                    className="font-medium text-[#141414] hover:text-[#B85D3B] transition-colors"
                  >
                    Studio →
                  </Link>

                  <div className="flex items-center gap-2.5">
                    <Link
                      href={`/analytics?skuA=${encodeURIComponent(sku.id)}`}
                      className="font-medium text-[#1F5E3B] hover:text-[#141414] transition-colors"
                    >
                      Simulasi ML
                    </Link>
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
                        className="text-[#8E8A84] hover:text-[#141414] inline-flex items-center gap-0.5 transition-colors"
                      >
                        <span>Amazon</span>
                        <ArrowUpRight className="w-2.5 h-2.5" />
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
    </section>
  );
}
