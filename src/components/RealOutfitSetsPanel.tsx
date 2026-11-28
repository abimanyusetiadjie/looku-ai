"use client";

import React, { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Sparkles,
  ShieldCheck,
  Wand2,
  Bookmark,
  CheckCircle2,
  ArrowUpRight,
  X,
  Layers,
  RotateCcw,
} from "lucide-react";
import type { OOTDRecommendation } from "@/lib/types";
import type { StudioItem } from "@/lib/studio-presets";
import { trackAffiliateClick } from "@/lib/affiliate";

const VirtualTryOnModal = dynamic(() => import("@/components/VirtualTryOnModal"), {
  ssr: false,
});

export interface RealLookbookPiece {
  id: string;
  category: "atasan" | "bawahan" | "outer_hijab" | "sepatu" | "aksesoris";
  name: string;
  brand: string;
  colorName: string;
  colorHex: string;
  material: string;
  priceRp: number;
  priceLabel: string;
  imageUrl: string;
  productUrl?: string;
  shopeeQuery?: string;
  shopeeUrl: string;
  source: string;
}

export interface RealLookbookSet {
  id: string;
  title: string;
  subtitle: string;
  gender: "pria" | "hijab" | "wanita";
  occasion: "kuliah" | "kantor" | "hangout" | "kondangan";
  vibe: string;
  skinTone: string;
  styleNote: string;
  totalPriceRp: number;
  priceLabel: string;
  swatches: Array<{ name: string; hex: string }>;
  heroImage: string;
  zeroAiImages: boolean;
  items: RealLookbookPiece[];
}

const CAT_LABELS: Record<string, string> = {
  atasan: "Atasan",
  bawahan: "Bawahan",
  outer_hijab: "Hijab / Outer",
  sepatu: "Sepatu",
  aksesoris: "Aksesoris",
};

function mapPiecesToStudioItems(
  items: RealLookbookPiece[],
  genderMode: "hijab" | "nonhijab" | "pria"
): StudioItem[] {
  return items.map((it, idx) => ({
    id: it.id,
    category:
      it.category === "atasan"
        ? "top"
        : it.category === "bawahan"
        ? "bottom"
        : it.category === "sepatu"
        ? "shoes"
        : "outer",
    categoryLabel: CAT_LABELS[it.category] || it.category,
    categoryOrder: idx + 1,
    pinNumber: idx + 1,
    brand: it.brand,
    dupeBrand: it.brand,
    officialUrl: it.productUrl || it.shopeeUrl || "https://shopee.co.id",
    officialPriceStr: it.priceLabel,
    name: it.name,
    material: it.material,
    breathability: 92,
    colorName: it.colorName,
    colorHex: it.colorHex,
    price: it.priceRp,
    priceStr: it.priceLabel,
    imageUrl: it.imageUrl,
    shopeeQuery: it.shopeeQuery || `${it.brand} ${it.name}`,
    tokopediaQuery: it.shopeeQuery || `${it.brand} ${it.name}`,
    note: `${it.brand} · ${it.material}`,
    gender: genderMode === "pria" ? "male" : "female",
    modest: genderMode === "hijab",
    isHijab: genderMode === "hijab" && it.category === "outer_hijab",
    suitableWeather: ["hot", "ac", "mild"],
  }));
}

export default function RealOutfitSetsPanel() {
  const [sets, setSets] = useState<RealLookbookSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [genderFilter, setGenderFilter] = useState<"all" | "pria" | "hijab" | "wanita">("all");
  const [occasionFilter, setOccasionFilter] = useState<"all" | "kuliah" | "kantor" | "hangout" | "kondangan">("all");
  const [maxBudget, setMaxBudget] = useState<number>(0);
  const [activeSet, setActiveSet] = useState<RealLookbookSet | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [tryOnSet, setTryOnSet] = useState<RealLookbookSet | null>(null);

  useEffect(() => {
    fetch("/api/lookbook-sets")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.sets)) setSets(d.sets);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return sets.filter((s) => {
      if (genderFilter !== "all" && s.gender !== genderFilter) return false;
      if (occasionFilter !== "all" && s.occasion !== occasionFilter) return false;
      if (maxBudget > 0 && s.totalPriceRp > maxBudget) return false;
      return true;
    });
  }, [sets, genderFilter, occasionFilter, maxBudget]);

  const counts = useMemo(() => {
    return {
      all: sets.length,
      pria: sets.filter((s) => s.gender === "pria").length,
      hijab: sets.filter((s) => s.gender === "hijab").length,
      wanita: sets.filter((s) => s.gender === "wanita").length,
    };
  }, [sets]);

  const handleSaveSet = (s: RealLookbookSet) => {
    const rec: OOTDRecommendation = {
      id: s.id,
      title: s.title,
      tagline: s.styleNote,
      overallVibe: s.vibe,
      comfortRating: 4.9,
      affordabilityRating: 4.9,
      modestFriendly: s.gender === "hijab",
      skinToneMatch: s.skinTone,
      whyItWorks: s.styleNote,
      stylingTip: `Total setelan nyata: ${s.priceLabel} (${s.items.length} kepingan asli).`,
      colorPalette: s.swatches,
      createdAt: new Date().toISOString(),
      heroImage: s.heroImage,
      shopeeUrl: s.items[0]?.shopeeUrl,
      items: s.items.map((it) => ({
        category: it.category,
        skuId: it.id,
        name: it.name,
        brand: it.brand,
        material: it.material,
        color: it.colorName,
        colorHex: it.colorHex,
        estimatedPrice: it.priceLabel,
        shopeeQuery: `${it.brand} ${it.name}`,
        shopeeUrl: it.shopeeUrl,
        imageUrl: it.imageUrl,
      })),
    };
    try {
      const prevRaw = localStorage.getItem("looku_saved_outfits");
      const prev: OOTDRecommendation[] = prevRaw ? JSON.parse(prevRaw) : [];
      const next = [rec, ...prev.filter((x) => x.id !== rec.id)].slice(0, 40);
      localStorage.setItem("looku_saved_outfits", JSON.stringify(next));
      window.dispatchEvent(new Event("looku_saved_updated"));
      setSavedIds((p) => ({ ...p, [s.id]: true }));
    } catch {}
  };

  const hasFilter = genderFilter !== "all" || occasionFilter !== "all" || maxBudget > 0;

  return (
    <section className="w-full max-w-[1400px] mx-auto px-4 sm:px-8 pt-6 pb-24 space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#181A18]/10 pb-5">
        <div className="space-y-1.5">
          <div className="inline-flex flex-wrap items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-wider">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>24 Brand Resmi Indonesia · 0% Gambar AI</span>
            </span>
            <span className="text-[#181A18]/50">
              · {sets.length} Setelan Modern 2025/2026 &amp; Link Toko Resmi
            </span>
          </div>
          <h1 className="font-serif text-2xl sm:text-4xl font-normal text-[#181A18] tracking-tight">
            Lookbook Setelan Brand Indonesia ({filtered.length} Set)
          </h1>
          <p className="text-xs sm:text-sm text-[#181A18]/65 max-w-2xl">
            Setiap setelan dikurasi dari katalog resmi brand Indonesia modern (Livehaf, Thenblank, The Executive, Manzone, Lozy Hijab, Cottonink, This Is April, Cloxvox, Prabu, dll.) dengan foto asli, harga Rupiah riil, dan tautan langsung ke Toko Resmi maupun Shopee Indonesia.
          </p>
        </div>

        <Link
          href="/"
          className="h-10 px-4 rounded-full bg-[#181A18] hover:bg-[#8C5A3C] text-[#FAF8F5] text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#E6B39A]" />
          <span>Racik Custom di Chat AI</span>
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Gender Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
          {(
            [
              { id: "all", label: `Semua (${counts.all})` },
              { id: "pria", label: `Pria (${counts.pria})` },
              { id: "hijab", label: `Hijab / Modest (${counts.hijab})` },
              { id: "wanita", label: `Wanita (${counts.wanita})` },
            ] as const
          ).map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGenderFilter(g.id)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                genderFilter === g.id
                  ? "bg-[#181A18] text-white border-[#181A18]"
                  : "bg-white text-[#181A18]/75 border-[#181A18]/15 hover:border-[#181A18]"
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        {/* Occasion + Budget */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={occasionFilter}
            onChange={(e) => setOccasionFilter(e.target.value as any)}
            aria-label="Filter Acara"
            className="h-9 px-3 rounded-xl bg-white border border-[#181A18]/20 text-xs font-medium text-[#181A18] outline-none cursor-pointer"
          >
            <option value="all">Semua Acara</option>
            <option value="kuliah">Kuliah / Kampus</option>
            <option value="kantor">Kantor / Interview</option>
            <option value="hangout">Hangout / Kafe</option>
            <option value="kondangan">Kondangan / Formal</option>
          </select>

          <select
            value={maxBudget}
            onChange={(e) => setMaxBudget(Number(e.target.value))}
            aria-label="Filter Budget Set"
            className="h-9 px-3 rounded-xl bg-white border border-[#181A18]/20 text-xs font-medium text-[#181A18] outline-none cursor-pointer"
          >
            <option value={0}>Semua Budget Set</option>
            <option value={800000}>≤ Rp 800.000 / Set</option>
            <option value={1500000}>≤ Rp 1.500.000 / Set</option>
            <option value={2500000}>≤ Rp 2.500.000 / Set</option>
          </select>

          {hasFilter && (
            <button
              type="button"
              onClick={() => {
                setGenderFilter("all");
                setOccasionFilter("all");
                setMaxBudget(0);
              }}
              className="h-9 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Outfit Set Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-2xl bg-white border border-[#181A18]/10 p-4 space-y-3 animate-pulse">
              <div className="aspect-[4/3] rounded-xl bg-[#EFECE6]" />
              <div className="h-4 w-2/3 bg-[#EFECE6] rounded" />
              <div className="h-3 w-full bg-[#EFECE6] rounded" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center bg-white border border-[#181A18]/10 rounded-2xl space-y-2">
          <p className="font-serif text-xl text-[#181A18]">Belum ada setelan di kombinasi filter ini</p>
          <p className="text-xs text-[#181A18]/60">Longgarkan batas budget atau ganti filter acara.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((set) => {
            const pieces = set.items;
            const mixPrompt = encodeURIComponent(
              `Buatkan variasi dari setelan "${set.title}" untuk ${
                set.gender === "hijab" ? "hijab modest" : set.gender
              } acara ${set.occasion} dengan budget maksimal ${Math.ceil(set.totalPriceRp / 10000) * 10}rb`
            );

            const heroPiece = pieces[0];
            const sidePieces = pieces.slice(1, 4);
            const uniqueBrands = Array.from(new Set(pieces.map((x) => x.brand)));

            return (
              <article
                key={set.id}
                className="group bg-white border border-[#181A18]/10 hover:border-[#181A18]/40 rounded-3xl overflow-hidden flex flex-col justify-between transition-all shadow-2xs hover:shadow-md"
              >
                {/* Asymmetric Editorial Multi-Piece Bento Collage (0% AI!) */}
                <div>
                  <button
                    type="button"
                    onClick={() => setActiveSet(set)}
                    className="w-full text-left block cursor-pointer"
                  >
                    <div className="relative bg-[#F5F2EB] p-2.5 border-b border-[#181A18]/8 overflow-hidden">
                      <div className="grid grid-cols-12 grid-rows-1 gap-2 h-[285px] overflow-hidden">
                        {/* Tall Left Main Editorial Hero Piece */}
                        {heroPiece && (
                          <div className="col-span-7 relative h-full min-h-0 rounded-2xl bg-white border border-[#181A18]/8 overflow-hidden">
                            <img
                              src={heroPiece.imageUrl}
                              alt={heroPiece.name}
                              loading="lazy"
                              decoding="async"
                              className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = "/fallback-garment.svg";
                              }}
                            />
                            <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-full bg-emerald-900/90 text-emerald-50 text-[8px] font-mono font-bold uppercase tracking-wider shadow-xs">
                              {pieces.length} Item Nyata
                            </span>
                            <span className="absolute bottom-2 left-2 z-10 px-2 py-0.5 rounded-md bg-[#181A18]/85 text-white text-[9px] font-mono font-semibold uppercase">
                              {heroPiece.brand}
                            </span>
                          </div>
                        )}

                        {/* Stacked Right Companion Pieces */}
                        <div className="col-span-5 h-full min-h-0 flex flex-col gap-2 overflow-hidden">
                          {sidePieces.map((p) => {
                            const isAccessoryOrShoe = p.category === "sepatu" || p.category === "aksesoris";
                            const slotLabel =
                              p.category === "outer_hijab"
                                ? set.gender === "hijab"
                                  ? "Hijab"
                                  : "Outer"
                                : CAT_LABELS[p.category] || p.category;
                            return (
                              <div
                                key={p.id}
                                className="relative flex-1 min-h-0 w-full rounded-xl bg-white border border-[#181A18]/8 overflow-hidden"
                              >
                                <img
                                  src={p.imageUrl}
                                  alt={p.name}
                                  loading="lazy"
                                  decoding="async"
                                  className={`absolute inset-0 w-full h-full ${
                                    isAccessoryOrShoe ? "object-contain p-1.5" : "object-cover object-top"
                                  } group-hover:scale-[1.03] transition-transform duration-500`}
                                  onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src = "/fallback-garment.svg";
                                  }}
                                />
                                <span className="absolute bottom-1 left-1 z-10 px-1.5 py-0.5 rounded bg-[#181A18]/80 text-white text-[8px] font-mono uppercase">
                                  {slotLabel}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </button>

                  {/* Card Info */}
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8C5A3C]">
                        {set.subtitle}
                      </span>
                      <div className="flex items-center gap-1">
                        {set.swatches.map((sw, i) => (
                          <span
                            key={i}
                            title={sw.name}
                            className="w-3 h-3 rounded-full ring-1 ring-black/15"
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveSet(set)}
                      className="text-left block w-full cursor-pointer"
                    >
                      <h2 className="font-serif text-lg font-semibold text-[#181A18] group-hover:text-[#8C5A3C] transition-colors leading-snug">
                        {set.title}
                      </h2>
                    </button>

                    <p className="text-xs text-[#181A18]/65 line-clamp-2 leading-relaxed">
                      {set.styleNote}
                    </p>

                    <div className="pt-1.5 flex items-baseline justify-between border-t border-[#181A18]/8">
                      <div className="min-w-0 pr-2">
                        <span className="text-[10px] font-mono text-[#181A18]/50 block truncate">
                          {uniqueBrands.join(" · ")}
                        </span>
                        <span className="font-mono text-base font-bold text-[#181A18]">
                          {set.priceLabel}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveSet(set)}
                        className="text-xs font-semibold text-[#8C5A3C] hover:text-[#181A18] underline underline-offset-2 cursor-pointer shrink-0"
                      >
                        Lihat {pieces.length} Item →
                      </button>
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="px-4 pb-4 pt-1 flex items-center gap-2">
                  <Link
                    href={`/?q=${mixPrompt}`}
                    className="flex-1 h-9 rounded-xl bg-[#181A18] hover:bg-[#8C5A3C] text-[#FAF8F5] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#E6B39A]" />
                    <span>Modifikasi di Chat AI</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setTryOnSet(set)}
                    title="Coba pakaian nyata ini di Virtual Try-On"
                    className="h-9 px-3 rounded-xl bg-[#EFECE6] hover:bg-[#181A18] hover:text-white text-[#181A18] text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Try-On</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Modal for Selected Real Outfit Set */}
      {activeSet && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={() => setActiveSet(null)}
        >
          <div
            className="w-full max-w-2xl bg-[#FAF8F5] rounded-3xl border border-[#181A18]/15 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-4 bg-white border-b border-[#181A18]/10 flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono font-bold uppercase text-[#8C5A3C]">
                  <span>{activeSet.subtitle}</span>
                  <span>·</span>
                  <span className="text-emerald-700">0% Gambar AI</span>
                </div>
                <h3 className="font-serif text-xl font-bold text-[#181A18] mt-0.5">
                  {activeSet.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveSet(null)}
                aria-label="Tutup detail setelan"
                className="w-8 h-8 rounded-full bg-[#EFECE6] hover:bg-[#181A18] hover:text-white flex items-center justify-center text-[#181A18] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <p className="text-xs sm:text-sm text-[#181A18]/75 leading-relaxed bg-white p-3.5 rounded-2xl border border-[#181A18]/10">
                {activeSet.styleNote} <strong className="text-[#181A18]">Rekomendasi Kulit:</strong> {activeSet.skinTone}.
              </p>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-mono uppercase font-bold text-[#181A18]/55">
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    <span>Rincian {activeSet.items.length} Kepingan Produk Nyata</span>
                  </span>
                  <span className="text-[#181A18] text-sm">Total: {activeSet.priceLabel}</span>
                </div>

                {activeSet.items.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-2xl bg-white border border-[#181A18]/10 flex items-center gap-3.5"
                  >
                    <div
                      className={`w-16 h-20 rounded-xl bg-white border border-[#181A18]/10 overflow-hidden shrink-0 flex items-center justify-center ${
                        item.category === "sepatu" || item.category === "aksesoris" ? "p-1" : ""
                      }`}
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className={`w-full h-full ${
                          item.category === "sepatu" || item.category === "aksesoris"
                            ? "object-contain"
                            : "object-cover object-top"
                        }`}
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-mono font-bold uppercase text-[#8C5A3C]">
                          {CAT_LABELS[item.category] || item.category}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 rounded bg-[#EFECE6] text-[#181A18]/80 font-semibold">
                          {item.brand}
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-[#181A18] line-clamp-2">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-[#181A18]/60 flex flex-wrap items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full ring-1 ring-black/15 inline-block"
                          style={{ backgroundColor: item.colorHex }}
                        />
                        <span>{item.colorName}</span>
                        <span>·</span>
                        <span>{item.material}</span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span className="font-mono text-xs font-bold text-[#181A18]">
                        {item.priceLabel}
                      </span>
                      <div className="flex items-center gap-1">
                        {item.productUrl && !item.productUrl.includes("shopee.co.id") && (
                          <a
                            href={item.productUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-1 rounded-lg bg-[#181A18] hover:bg-[#8C5A3C] text-[#FAF8F5] text-[10px] font-mono font-bold inline-flex items-center gap-0.5 transition-colors"
                          >
                            <span>Toko Resmi</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </a>
                        )}
                        <a
                          href={item.shopeeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            trackAffiliateClick("shopee", item.shopeeQuery || `${item.brand} ${item.name}`, "outfit_card")
                          }
                          className="px-2 py-1 rounded-lg bg-orange-50 hover:bg-[#EE4D2D] text-[#EE4D2D] hover:text-white border border-orange-200 text-[10px] font-mono font-bold inline-flex items-center gap-0.5 transition-colors"
                        >
                          <span>Shopee</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="px-5 py-3.5 bg-white border-t border-[#181A18]/10 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setTryOnSet(activeSet);
                  setActiveSet(null);
                }}
                className="flex-1 min-w-[150px] h-10 px-4 rounded-xl bg-[#181A18] hover:bg-[#8C5A3C] text-[#FAF8F5] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Wand2 className="w-4 h-4" />
                <span>Coba Virtual Try-On</span>
              </button>

              <button
                type="button"
                onClick={() => handleSaveSet(activeSet)}
                className={`h-10 px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  savedIds[activeSet.id]
                    ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                    : "bg-white hover:bg-[#EFECE6] border-[#181A18]/20 text-[#181A18]"
                }`}
              >
                {savedIds[activeSet.id] ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Tersimpan</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-4 h-4" />
                    <span>Simpan Lemari</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Virtual Try-On Modal (receives the REAL primary garment packshot!) */}
      {tryOnSet && (
        <VirtualTryOnModal
          isOpen={true}
          onClose={() => setTryOnSet(null)}
          heroImage={tryOnSet.heroImage}
          lookTitle={tryOnSet.title}
          genderMode={tryOnSet.gender === "pria" ? "pria" : tryOnSet.gender === "hijab" ? "hijab" : "nonhijab"}
          items={mapPiecesToStudioItems(
            tryOnSet.items,
            tryOnSet.gender === "pria" ? "pria" : tryOnSet.gender === "hijab" ? "hijab" : "nonhijab"
          )}
        />
      )}
    </section>
  );
}
