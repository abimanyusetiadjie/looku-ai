"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Search, ArrowUpRight, X, RotateCcw } from "lucide-react";
import type { RagCatalogSku } from "@/lib/rag-types";
import { trackAffiliateClick } from "@/lib/affiliate";

const CATEGORIES = [
  { id: "all", label: "Semua" },
  { id: "atasan", label: "Atasan" },
  { id: "bawahan", label: "Bawahan" },
  { id: "outer_hijab", label: "Hijab & Outer" },
  { id: "sepatu", label: "Sepatu" },
  { id: "aksesoris", label: "Tas" },
];

const PAGE_LIMIT = 24;

export default function CatalogExplorerPanel() {
  const [items, setItems] = useState<RagCatalogSku[]>([]);
  const [totalCatalog, setTotalCatalog] = useState<number>(913);
  const [brandsList, setBrandsList] = useState<string[]>([]);
  const [matchedCount, setMatchedCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [category, setCategory] = useState("all");
  const [genderMode, setGenderMode] = useState<"all" | "hijab" | "wanita" | "pria">("all");
  const [brandFilter, setBrandFilter] = useState("all");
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
        if (maxPrice > 0) params.set("maxPrice", String(maxPrice));
        params.set("limit", String(PAGE_LIMIT));
        params.set("offset", String(nextOffset));

        const res = await fetch(`/api/catalog?${params.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        setTotalCatalog(data.totalCatalog ?? 913);
        setMatchedCount(data.matchedCount ?? 0);
        if (Array.isArray(data.brands) && data.brands.length > 0) setBrandsList(data.brands);
        setItems((prev) => (append ? [...prev, ...(data.items || [])] : data.items || []));
      } finally {
        setLoading(false);
      }
    },
    [debouncedQ, category, genderMode, brandFilter, maxPrice]
  );

  useEffect(() => {
    setOffset(0);
    void fetchCatalog(0, false);
  }, [fetchCatalog]);

  const hasFilter = Boolean(
    debouncedQ || category !== "all" || genderMode !== "all" || brandFilter !== "all" || maxPrice > 0
  );

  return (
    <section className="w-full max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 pt-8 pb-24 space-y-8">
      {/* COS-Style Calm Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-black/[0.08]">
        <div className="space-y-1.5">
          <div className="text-[11px] uppercase tracking-[0.18em] text-[#8E8A84]">
            {brandsList.length || 17} Brand Resmi Indonesia · 100% Packshot Murni
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#141414] tracking-tight">
            Katalog ({totalCatalog} SKU)
          </h1>
        </div>

        {/* Minimal Search + Direct Studio Link */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#8E8A84] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari produk, warna, brand..."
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
            Buka Studio Flat-Lay
          </Link>
        </div>
      </div>

      {/* Single-Row Clean Filter Ribbon */}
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
                  ? "text-[#141414] font-medium border-[#141414]"
                  : "text-[#8E8A84] border-transparent hover:text-[#141414]"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Gender + Brand + Price Dropdowns */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="flex items-center gap-3 mr-1">
            {(
              [
                { id: "all", label: "Semua" },
                { id: "hijab", label: "Hijab" },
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
            aria-label="Filter brand resmi Indonesia"
            className="h-8 px-2.5 rounded-lg bg-white border border-black/12 text-xs text-[#141414] outline-none cursor-pointer"
          >
            <option value="all">Semua Brand ({brandsList.length || 17})</option>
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
            <option value={200000}>≤ Rp 200rb</option>
            <option value={350000}>≤ Rp 350rb</option>
            <option value={500000}>≤ Rp 500rb</option>
            <option value={1000000}>≤ Rp 1jt</option>
          </select>

          {hasFilter && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                setCategory("all");
                setGenderMode("all");
                setBrandFilter("all");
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
      <div className="text-[11px] font-mono text-[#8E8A84]">
        Menampilkan {items.length} dari {matchedCount} produk
      </div>

      {/* COS × SSENSE Airy 4-Column Gallery (ZERO Badges Covering Photos!) */}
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
          <p className="font-serif text-xl text-[#141414]">Tidak ada produk yang cocok</p>
          <p className="text-xs text-[#8E8A84]">Coba ubah filter atau kata kunci pencarian.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-10">
          {items.map((sku) => (
            <article key={sku.id} className="group flex flex-col justify-between space-y-3">
              {/* Pure Uncluttered Packshot Card */}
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

                {/* Clean 3-Line COS Typography Hierarchy */}
                <div className="space-y-1 px-0.5">
                  <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-[#8E8A84]">
                    <span className="truncate">{sku.brand}</span>
                    {sku.hijabFriendly && sku.gender !== "pria" && (
                      <span className="text-[9px] text-[#66635E] shrink-0">Modest</span>
                    )}
                  </div>

                  <h3 className="text-xs sm:text-sm text-[#141414] line-clamp-1 leading-snug">
                    {sku.name}
                  </h3>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="font-mono text-xs text-[#141414]">
                      Rp {sku.priceRp.toLocaleString("id-ID")}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] text-[#8E8A84] truncate max-w-[95px]">
                      <span
                        className="w-2 h-2 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: sku.colorHex }}
                      />
                      <span className="truncate">{sku.colorName}</span>
                    </span>
                  </div>
                </div>
              </Link>

              {/* Quiet Single-Line Footer Actions */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/[0.06] px-0.5">
                <Link
                  href={`/studio?sku=${encodeURIComponent(sku.id)}`}
                  className="text-[11px] font-medium text-[#141414] hover:text-[#8C5A3C] transition-colors"
                >
                  Pasang di Studio →
                </Link>

                <div className="flex items-center gap-2.5 text-[10px] text-[#8E8A84]">
                  {sku.productUrl && !sku.productUrl.includes("shopee.co.id") && (
                    <a
                      href={sku.productUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[#141414] inline-flex items-center gap-0.5 transition-colors"
                    >
                      <span>Toko</span>
                      <ArrowUpRight className="w-2.5 h-2.5" />
                    </a>
                  )}
                  <a
                    href={sku.shopeeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackAffiliateClick(
                        "shopee",
                        sku.shopeeQuery || `${sku.brand} ${sku.name}`,
                        "outfit_card"
                      )
                    }
                    className="hover:text-[#141414] inline-flex items-center gap-0.5 transition-colors"
                  >
                    <span>Shopee</span>
                    <ArrowUpRight className="w-2.5 h-2.5" />
                  </a>
                </div>
              </div>
            </article>
          ))}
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
              : `Muat Lebih Banyak (${items.length} / ${matchedCount})`}
          </button>
        </div>
      )}
    </section>
  );
}
