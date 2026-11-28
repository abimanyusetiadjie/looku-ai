"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  Sparkles,
  ArrowUpRight,
  Database,
  ShieldCheck,
  X,
  RotateCcw,
  Wand2,
} from "lucide-react";
import type { RagCatalogSku } from "@/lib/rag-types";
import { trackAffiliateClick } from "@/lib/affiliate";

const CATEGORIES = [
  { id: "all", label: "Semua" },
  { id: "atasan", label: "Atasan" },
  { id: "bawahan", label: "Bawahan" },
  { id: "outer_hijab", label: "Hijab & Outer" },
  { id: "sepatu", label: "Sepatu" },
  { id: "aksesoris", label: "Tas & Aksesoris" },
];

const PAGE_LIMIT = 24;

export default function CatalogExplorerPanel() {
  const [items, setItems] = useState<RagCatalogSku[]>([]);
  const [totalCatalog, setTotalCatalog] = useState<number>(888);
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
        setTotalCatalog(data.totalCatalog ?? 888);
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
    <section className="w-full max-w-[1400px] mx-auto px-4 sm:px-8 pt-6 pb-20 space-y-5">
      {/* Header & Knowledge Base Stats */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#181A18]/10 pb-5">
        <div className="space-y-1.5">
          <div className="inline-flex flex-wrap items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-wider">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>24 Brand Resmi Indonesia (2025/2026) · 0% Gambar AI</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[#181A18]/65">
              <Database className="w-3.5 h-3.5 text-[#8C5A3C]" />
              <span>{totalCatalog} SKU Basis Data Hybrid RAG</span>
            </span>
          </div>
          <h1 className="font-serif text-2xl sm:text-4xl font-normal text-[#181A18] tracking-tight">
            Katalog Kepingan Resmi ({totalCatalog} SKU)
          </h1>
          <p className="text-xs sm:text-sm text-[#181A18]/65 max-w-2xl">
            Setiap kartu adalah <strong>1 produk nyata</strong> dari 24 brand resmi Indonesia
            lengkap dengan harga Rupiah riil &amp; link Toko Resmi. Klik{" "}
            <strong>&ldquo;Pasang di Studio&rdquo;</strong> pada item mana pun untuk langsung Mix
            &amp; Match, Acak Serasi AI, dan uji Personal Color Nusantara.
          </p>
        </div>

        {/* Search Input + Quick Jump to Studio */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#181A18]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari brand, warna, bahan, item..."
              className="w-full h-10 pl-10 pr-9 rounded-full bg-white border border-[#181A18]/15 focus:border-[#181A18] text-xs text-[#181A18] outline-none"
            />
            {q && (
              <button
                type="button"
                onClick={() => setQ("")}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#EFECE6] flex items-center justify-center text-[#181A18] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <Link
            href="/studio"
            className="h-10 px-4 rounded-full bg-[#181A18] hover:bg-[#8C5A3C] text-[#FAF8F5] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Wand2 className="w-3.5 h-3.5 text-[#E6B39A]" />
            <span>Buka Studio Mix</span>
          </Link>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                category === c.id
                  ? "bg-[#181A18] text-white border-[#181A18]"
                  : "bg-white text-[#181A18]/75 border-[#181A18]/15 hover:border-[#181A18]"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Gender + Brand + Budget + Counter */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={genderMode}
            onChange={(e) => setGenderMode(e.target.value as "all" | "hijab" | "wanita" | "pria")}
            aria-label="Filter Gender"
            className="h-9 px-3 rounded-xl bg-white border border-[#181A18]/20 text-xs font-medium text-[#181A18] outline-none cursor-pointer"
          >
            <option value="all">Semua Gender</option>
            <option value="hijab">Hijab / Modest</option>
            <option value="wanita">Wanita</option>
            <option value="pria">Pria</option>
          </select>

          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            aria-label="Filter Brand Resmi Indonesia"
            className="h-9 px-3 rounded-xl bg-white border border-[#181A18]/20 text-xs font-medium text-[#181A18] outline-none cursor-pointer max-w-[165px]"
          >
            <option value="all">Semua Brand ({brandsList.length || 24})</option>
            {brandsList.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            aria-label="Filter Harga Maksimal"
            className="h-9 px-3 rounded-xl bg-white border border-[#181A18]/20 text-xs font-medium text-[#181A18] outline-none cursor-pointer"
          >
            <option value={0}>Semua Harga</option>
            <option value={200000}>≤ Rp 200.000</option>
            <option value={350000}>≤ Rp 350.000</option>
            <option value={600000}>≤ Rp 600.000</option>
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
              className="h-9 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}

          <span className="text-[11px] font-mono text-[#181A18]/55 ml-auto lg:ml-1">
            Menampilkan <strong>{items.length}</strong> / <strong>{matchedCount}</strong> SKU
          </span>
        </div>
      </div>

      {/* Product Grid */}
      {loading && items.length === 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-2xl bg-white border border-[#181A18]/10 p-3 space-y-2.5 animate-pulse">
              <div className="aspect-[4/5] rounded-xl bg-[#EFECE6]" />
              <div className="h-3 w-1/2 bg-[#EFECE6] rounded" />
              <div className="h-4 w-5/6 bg-[#EFECE6] rounded" />
              <div className="h-3 w-1/3 bg-[#EFECE6] rounded" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="py-16 text-center bg-white border border-[#181A18]/10 rounded-2xl space-y-2">
          <p className="font-serif text-xl text-[#181A18]">Tidak ada SKU yang cocok</p>
          <p className="text-xs text-[#181A18]/60">Coba ubah kata kunci pencarian atau longgarkan filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {items.map((sku) => {
            const isShoeOrBag = sku.category === "sepatu" || sku.category === "aksesoris";
            const mixPrompt = encodeURIComponent(
              `Aku sudah punya ${sku.brand} ${sku.name} (${sku.colorName}), carikan pasangan outfit yang serasi untuk ${
                sku.gender === "pria" ? "pria" : sku.hijabFriendly ? "hijab modest" : "wanita"
              }`
            );
            return (
              <article
                key={sku.id}
                className="group bg-white border border-[#181A18]/10 hover:border-[#181A18]/35 rounded-2xl overflow-hidden flex flex-col justify-between transition-all shadow-2xs hover:shadow-md"
              >
                <div>
                  <div className="relative aspect-[4/5] w-full bg-[#F7F5F0] overflow-hidden border-b border-[#181A18]/6">
                    <img
                      src={sku.imageUrl || "/fallback-garment.svg"}
                      alt={sku.name}
                      loading="lazy"
                      decoding="async"
                      className={`absolute inset-0 w-full h-full ${
                        isShoeOrBag ? "object-contain p-3 bg-white" : "object-cover object-top"
                      } group-hover:scale-[1.03] transition-transform duration-500`}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "/fallback-garment.svg";
                      }}
                    />
                    <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-full bg-[#181A18]/85 text-[#FAF8F5] text-[9px] font-mono font-bold uppercase tracking-wider max-w-[130px] truncate">
                      {sku.brand}
                    </span>
                    {sku.hijabFriendly && sku.gender !== "pria" && (
                      <span className="absolute top-2 right-2 z-10 px-2 py-0.5 rounded-full bg-emerald-900/85 text-emerald-50 text-[8px] font-mono font-bold uppercase">
                        Hijab OK
                      </span>
                    )}
                  </div>

                  <div className="p-3 space-y-1">
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-[#181A18]/55 uppercase">
                      <span>{sku.category.replace("_", " / ")}</span>
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="w-2.5 h-2.5 rounded-full ring-1 ring-black/15"
                          style={{ backgroundColor: sku.colorHex }}
                        />
                        <span className="truncate max-w-[85px]">{sku.colorName}</span>
                      </span>
                    </div>

                    <h3 className="text-xs sm:text-sm font-semibold text-[#181A18] line-clamp-2 leading-snug">
                      {sku.name}
                    </h3>

                    <p className="text-[11px] text-[#181A18]/55 line-clamp-1">{sku.material}</p>

                    <div className="pt-1 flex items-center justify-between">
                      <span className="font-mono text-xs sm:text-sm font-bold text-[#181A18]">
                        Rp {sku.priceRp.toLocaleString("id-ID")}
                      </span>
                      <span className="text-[10px] font-mono text-[#8C5A3C]">
                        ★ {sku.rating.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Footer: Pasang di Studio + Mix AI + Official Store + Shopee */}
                <div className="p-3 pt-0 flex flex-col gap-1.5">
                  <Link
                    href={`/studio?sku=${encodeURIComponent(sku.id)}`}
                    className="w-full h-8 px-2.5 rounded-xl bg-[#181A18] hover:bg-[#8C5A3C] text-[#FAF8F5] text-[10px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Wand2 className="w-3 h-3 text-[#E6B39A]" />
                    <span>Pasang di Studio</span>
                  </Link>
                  <div className="flex items-center gap-1">
                    <Link
                      href={`/?q=${mixPrompt}`}
                      title="Tanya Mix & Match di Chat AI"
                      className="h-7 px-2 rounded-lg bg-[#EFECE6] hover:bg-[#181A18] text-[#181A18] hover:text-white text-[10px] font-bold inline-flex items-center justify-center gap-0.5 transition-colors"
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      <span>AI</span>
                    </Link>
                    {sku.productUrl && !sku.productUrl.includes("shopee.co.id") && (
                      <a
                        href={sku.productUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 h-7 px-2 rounded-lg bg-[#FAF8F5] hover:bg-[#181A18] text-[#181A18] hover:text-white border border-[#181A18]/15 text-[10px] font-mono font-bold inline-flex items-center justify-center gap-0.5 transition-colors"
                      >
                        <span>Toko</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </a>
                    )}
                    <a
                      href={sku.shopeeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackAffiliateClick("shopee", sku.shopeeQuery || `${sku.brand} ${sku.name}`, "outfit_card")
                      }
                      className="flex-1 h-7 px-2 rounded-lg bg-orange-50 hover:bg-[#EE4D2D] text-[#EE4D2D] hover:text-white border border-orange-200 text-[10px] font-mono font-bold inline-flex items-center justify-center gap-0.5 transition-colors"
                    >
                      <span>Shopee</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Load More Pagination */}
      {items.length < matchedCount && (
        <div className="pt-4 flex justify-center">
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              const nextOffset = offset + PAGE_LIMIT;
              setOffset(nextOffset);
              void fetchCatalog(nextOffset, true);
            }}
            className="h-11 px-7 rounded-full bg-[#181A18] hover:bg-[#8C5A3C] disabled:opacity-50 text-[#FAF8F5] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
          >
            {loading ? "Memuat..." : `Muat Lebih Banyak (${items.length} / ${matchedCount} SKU)`}
          </button>
        </div>
      )}
    </section>
  );
}
