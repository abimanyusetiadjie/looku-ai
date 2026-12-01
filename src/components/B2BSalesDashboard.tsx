"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Users,
  BarChart3,
  Package,
  SlidersHorizontal,
  ArrowUpRight,
  Search,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Layers,
  ShieldCheck,
  Target,
  Scale,
} from "lucide-react";
import type {
  B2BSkuSummary,
  B2BSkuPrediction,
  B2BComparisonVerdict,
  ForecastHorizonDays,
  RetailMomentKey,
} from "@/lib/b2b-analytics";

type DashboardTab = "simulator" | "forecast" | "demographics" | "ranking";

const CAT_FILTER_OPTIONS = [
  { id: "all", label: "Semua Kategori" },
  { id: "atasan", label: "Atasan" },
  { id: "bawahan", label: "Bawahan" },
  { id: "outer_hijab", label: "Outer & Hijab" },
  { id: "sepatu", label: "Sepatu" },
  { id: "aksesoris", label: "Aksesoris" },
];

const MOMENT_OPTIONS: Array<{ id: RetailMomentKey; label: string }> = [
  { id: "normal", label: "Bulan Normal" },
  { id: "back_to_campus", label: "Back-to-Campus" },
  { id: "lebaran", label: "Ramadan & Lebaran" },
  { id: "harbolnas", label: "Harbolnas / Akhir Tahun" },
];

function formatRp(amount: number): string {
  if (!Number.isFinite(amount)) return "Rp 0";
  return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
}

function formatRpCompact(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toFixed(2).replace(".", ",")} M`;
  }
  if (amount >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toFixed(1).replace(".", ",")} jt`;
  }
  return formatRp(amount);
}

function velocityBadgeClass(tier: string): string {
  switch (tier) {
    case "Best-Seller":
      return "bg-[#141414] text-white border-[#141414]";
    case "Fast-Moving":
      return "bg-[#FAF4EE] text-[#9A4929] border-[#E7CFC0]";
    case "Steady":
      return "bg-[#F4F3F0] text-[#4A4844] border-black/10";
    default:
      return "bg-white text-[#8E8A84] border-black/15";
  }
}

export default function B2BSalesDashboard() {
  const [activeTab, setActiveTab] = useState<DashboardTab>("simulator");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [report, setReport] = useState<any | null>(null);
  const [catalog, setCatalog] = useState<B2BSkuSummary[]>([]);

  // Simulator State (Produk A vs Produk B)
  const [skuIdA, setSkuIdA] = useState<string>("");
  const [skuIdB, setSkuIdB] = useState<string>("");
  const [compareMode, setCompareMode] = useState<boolean>(true);
  const [horizonDays, setHorizonDays] = useState<ForecastHorizonDays>(90);
  const [discountPct, setDiscountPct] = useState<number>(10);
  const [moment, setMoment] = useState<RetailMomentKey>("normal");
  const [catFilterA, setCatFilterA] = useState<string>("atasan");
  const [catFilterB, setCatFilterB] = useState<string>("bawahan");
  const [searchA, setSearchA] = useState<string>("");
  const [searchB, setSearchB] = useState<string>("");

  const [predicting, setPredicting] = useState<boolean>(false);
  const [predA, setPredA] = useState<B2BSkuPrediction | null>(null);
  const [predB, setPredB] = useState<B2BSkuPrediction | null>(null);
  const [verdict, setVerdict] = useState<B2BComparisonVerdict | null>(null);

  // Forecast Tab State
  const [forecastSeriesKey, setForecastSeriesKey] = useState<string>("total");

  // Ranking Tab State
  const [rankCategory, setRankCategory] = useState<string>("all");
  const [rankTier, setRankTier] = useState<string>("all");
  const [rankBrand, setRankBrand] = useState<string>("all");
  const [rankSearch, setRankSearch] = useState<string>("");
  const [rankSort, setRankSort] = useState<"units" | "revenue" | "price">("units");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/b2b/analytics");
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || "Gagal memuat analitik");
        if (cancelled) return;
        setReport(data.report);
        const list: B2BSkuSummary[] = data.catalogSummaries || [];
        setCatalog(list);

        // Pre-pick a crisp real Atasan (Baju A) and real Bawahan (Celana B) so page loads ready
        const defaultTop =
          list.find((x) => x.category === "atasan" && (x.subCategory === "shirt" || x.subCategory === "tshirt")) ||
          list.find((x) => x.category === "atasan") ||
          list[0];
        const defaultBottom =
          list.find((x) => x.category === "bawahan" && (x.subCategory === "chino" || x.subCategory === "trousers")) ||
          list.find((x) => x.category === "bawahan") ||
          list[1];

        if (defaultTop) setSkuIdA(defaultTop.id);
        if (defaultBottom) setSkuIdB(defaultBottom.id);
      } catch (e: any) {
        if (!cancelled) setErrorMsg(e?.message || "Gagal memuat dashboard analitik B2B.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const runPrediction = useCallback(
    async (opts: {
      idA: string;
      idB: string;
      cmp: boolean;
      horizon: ForecastHorizonDays;
      disc: number;
      mom: RetailMomentKey;
    }) => {
      if (!opts.idA) return;
      setPredicting(true);
      try {
        const res = await fetch("/api/b2b/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            skuIdA: opts.idA,
            skuIdB: opts.cmp ? opts.idB : undefined,
            horizonDays: opts.horizon,
            discountPct: opts.disc,
            moment: opts.mom,
          }),
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          setPredA(data.primary);
          setPredB(data.comparison || null);
          setVerdict(data.verdict || null);
        }
      } catch {
      } finally {
        setPredicting(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!skuIdA) return;
    void runPrediction({
      idA: skuIdA,
      idB: skuIdB,
      cmp: compareMode,
      horizon: horizonDays,
      disc: discountPct,
      mom: moment,
    });
  }, [skuIdA, skuIdB, compareMode, horizonDays, discountPct, moment, runPrediction]);

  const optionsA = useMemo(() => {
    const q = searchA.trim().toLowerCase();
    const list = catalog
      .filter((x) => catFilterA === "all" || x.category === catFilterA)
      .filter((x) => !q || `${x.brand} ${x.name} ${x.subgroup} ${x.colorName}`.toLowerCase().includes(q))
      .slice(0, 150);
    if (skuIdA && !list.some((x) => x.id === skuIdA)) {
      const selected = catalog.find((x) => x.id === skuIdA);
      if (selected) return [selected, ...list];
    }
    return list;
  }, [catalog, catFilterA, searchA, skuIdA]);

  const optionsB = useMemo(() => {
    const q = searchB.trim().toLowerCase();
    const list = catalog
      .filter((x) => catFilterB === "all" || x.category === catFilterB)
      .filter((x) => !q || `${x.brand} ${x.name} ${x.subgroup} ${x.colorName}`.toLowerCase().includes(q))
      .slice(0, 150);
    if (skuIdB && !list.some((x) => x.id === skuIdB)) {
      const selected = catalog.find((x) => x.id === skuIdB);
      if (selected) return [selected, ...list];
    }
    return list;
  }, [catalog, catFilterB, searchB, skuIdB]);

  const applyPresetPair = (type: "kemeja_chino" | "tshirt_jeans" | "hijab_sneakers") => {
    setSearchA("");
    setSearchB("");
    setCompareMode(true);
    if (type === "kemeja_chino") {
      setCatFilterA("atasan");
      setCatFilterB("bawahan");
      const a = catalog.find((x) => x.subCategory === "shirt") || catalog.find((x) => x.category === "atasan");
      const b = catalog.find((x) => x.subCategory === "chino" || x.subCategory === "trousers") || catalog.find((x) => x.category === "bawahan");
      if (a) setSkuIdA(a.id);
      if (b) setSkuIdB(b.id);
    } else if (type === "tshirt_jeans") {
      setCatFilterA("atasan");
      setCatFilterB("bawahan");
      const a = catalog.find((x) => x.subCategory === "tshirt") || catalog.find((x) => x.category === "atasan");
      const b = catalog.find((x) => x.subCategory === "jeans" || x.subCategory === "cargo") || catalog.find((x) => x.category === "bawahan");
      if (a) setSkuIdA(a.id);
      if (b) setSkuIdB(b.id);
    } else {
      setCatFilterA("outer_hijab");
      setCatFilterB("sepatu");
      const a = catalog.find((x) => x.subCategory === "hijab" || x.category === "outer_hijab");
      const b = catalog.find((x) => x.subCategory === "sneakers" || x.category === "sepatu");
      if (a) setSkuIdA(a.id);
      if (b) setSkuIdB(b.id);
    }
  };

  const handleSimulateFromRanking = (sku: B2BSkuSummary, slot: "A" | "B") => {
    if (slot === "A") {
      setCatFilterA(sku.category);
      setSearchA("");
      setSkuIdA(sku.id);
    } else {
      setCompareMode(true);
      setCatFilterB(sku.category);
      setSearchB("");
      setSkuIdB(sku.id);
    }
    setActiveTab("simulator");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const uniqueBrands = useMemo(() => {
    return Array.from(new Set(catalog.map((x) => x.brand))).sort();
  }, [catalog]);

  const filteredRanking = useMemo(() => {
    const q = rankSearch.trim().toLowerCase();
    return catalog
      .filter((x) => rankCategory === "all" || x.category === rankCategory)
      .filter((x) => rankTier === "all" || x.velocityTier === rankTier)
      .filter((x) => rankBrand === "all" || x.brand === rankBrand)
      .filter((x) => !q || `${x.brand} ${x.name} ${x.subgroup} ${x.colorName}`.toLowerCase().includes(q))
      .sort((a, b) => {
        if (rankSort === "revenue") return b.projected90dRevenueRp - a.projected90dRevenueRp;
        if (rankSort === "price") return b.priceRp - a.priceRp;
        return b.predicted90dUnits - a.predicted90dUnits;
      });
  }, [catalog, rankCategory, rankTier, rankBrand, rankSearch, rankSort]);

  if (loading) {
    return (
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-14 space-y-6">
        <div className="h-8 w-80 bg-black/[0.06] rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-[#FAF9F7] border border-black/[0.07] animate-pulse" />
          ))}
        </div>
        <div className="h-96 rounded-2xl bg-[#FAF9F7] border border-black/[0.07] animate-pulse" />
      </div>
    );
  }

  if (errorMsg || !report) {
    return (
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-16 text-center">
        <p className="text-sm text-red-700">{errorMsg || "Data analitik tidak tersedia."}</p>
      </div>
    );
  }

  const revModel = report.revenueModel;
  const tsForecast = report.timeSeriesForecast;
  const demo = report.demographicsAndSegments;
  const catIntel = report.catalogIntelligence;
  const bestRev = revModel.modelComparison[0];
  const bestTs = tsForecast.modelComparison[0];
  const fastAndBestCount =
    (catIntel.velocityTierCounts["Best-Seller"] || 0) + (catIntel.velocityTierCounts["Fast-Moving"] || 0);

  return (
    <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-8 sm:py-10 space-y-8">
      {/* ================================================================ */}
      {/* 1. EDITORIAL HEADER & EXECUTIVE KPI STRIP                        */}
      {/* ================================================================ */}
      <header className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-black/[0.08] pb-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#8E8A84]">
              LookU B2B Commerce Intelligence · {catIntel.totalSkus} SKU · {catIntel.uniqueBrands} Brand Indonesia
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#141414] tracking-tight leading-tight">
              Dashboard Prediksi Penjualan &amp; Segmentasi Usia
            </h1>
            <p className="text-sm text-[#66635E] leading-relaxed">
              Pilih produk spesifik (mis. Baju A vs Celana B) untuk melihat proyeksi penjualan 30–90 hari, siapa pembelinya berdasarkan rentang usia &amp; gender, variabel pendorong pembelian, serta rekomendasi strategi stok B2B.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/studio"
              className="h-9 px-4 rounded-lg border border-black/12 bg-white hover:border-black/40 text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Studio Flat-Lay</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/sus"
              className="h-9 px-4 rounded-lg border border-black/12 bg-white hover:border-black/40 text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Dashboard SUS</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/kuesioner"
              className="h-9 px-4 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Isi Kuesioner SUS</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* 4 Minimalist Executive KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#8E8A84]">
              <span>Proyeksi 90 Hari</span>
              <TrendingUp className="w-4 h-4 text-[#B85D3B]" />
            </div>
            <p className="font-serif text-2xl sm:text-[26px] text-[#141414]">
              {catIntel.totalProjected90dUnits.toLocaleString("id-ID")} unit
            </p>
            <p className="text-xs text-[#66635E]">
              Estimasi omset {formatRpCompact(catIntel.totalProjected90dRevenueRp)}
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#8E8A84]">
              <span>Akurasi Model ML</span>
              <ShieldCheck className="w-4 h-4 text-[#141414]" />
            </div>
            <p className="font-serif text-2xl sm:text-[26px] text-[#141414]">
              R² {bestRev.r2.toFixed(3)} · MAPE {bestTs.mapePct}%
            </p>
            <p className="text-xs text-[#66635E]">
              {bestRev.model} &amp; {bestTs.model}
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#8E8A84]">
              <span>Produk Cepat Laku</span>
              <Package className="w-4 h-4 text-[#141414]" />
            </div>
            <p className="font-serif text-2xl sm:text-[26px] text-[#141414]">
              {fastAndBestCount} / {catIntel.totalSkus} SKU
            </p>
            <p className="text-xs text-[#66635E]">
              {catIntel.velocityTierCounts["Best-Seller"] || 0} Best-Seller · {catIntel.velocityTierCounts["Slow-Moving"] || 0} Slow-Moving
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#8E8A84]">
              <span>Margin &amp; Retur Fashion</span>
              <Users className="w-4 h-4 text-[#B85D3B]" />
            </div>
            <p className="font-serif text-2xl sm:text-[26px] text-[#141414]">
              {revModel.avgProfitMarginPct}% · {revModel.returnRatePct}%
            </p>
            <p className="text-xs text-[#66635E]">
              K-Means 4 Segmen (Silhouette {demo.kmeansSilhouetteScore})
            </p>
          </div>
        </div>
      </header>

      {/* ================================================================ */}
      {/* 2. CLEAN UNDERLINE NAVIGATION TABS                               */}
      {/* ================================================================ */}
      <div className="border-b border-black/[0.08] flex items-center gap-6 overflow-x-auto no-scrollbar">
        {[
          { id: "simulator" as const, label: "Simulator Produk (A vs B)", icon: Scale },
          { id: "forecast" as const, label: "Prediksi Tren & Evaluasi ML", icon: TrendingUp },
          { id: "demographics" as const, label: "Pembeli, Usia & Variabel", icon: Users },
          { id: "ranking" as const, label: `Baju Paling Laku (${catIntel.totalSkus} SKU)`, icon: BarChart3 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 pb-3.5 text-xs sm:text-[13px] inline-flex items-center gap-2 border-b-[2px] cursor-pointer ${
                active
                  ? "border-[#141414] text-[#141414] font-semibold"
                  : "border-transparent text-[#8E8A84] hover:text-[#141414]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================================================================ */}
      {/* TAB 1: INTERACTIVE SKU SIMULATOR (BAJU A vs CELANA B)            */}
      {/* ================================================================ */}
      {activeTab === "simulator" && (
        <section className="space-y-6">
          {/* Scenario Control Bar */}
          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#141414]">
                <SlidersHorizontal className="w-4 h-4 text-[#B85D3B]" />
                <span>Skenario Prediksi &amp; Pemilihan Produk</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-[#8E8A84] mr-1">Contoh cepat:</span>
                <button
                  type="button"
                  onClick={() => applyPresetPair("kemeja_chino")}
                  className="px-3 py-1.5 rounded-full bg-white border border-black/12 hover:border-black/40 text-[11px] text-[#141414] cursor-pointer transition-colors"
                >
                  Kemeja vs Celana Chino
                </button>
                <button
                  type="button"
                  onClick={() => applyPresetPair("tshirt_jeans")}
                  className="px-3 py-1.5 rounded-full bg-white border border-black/12 hover:border-black/40 text-[11px] text-[#141414] cursor-pointer transition-colors"
                >
                  T-Shirt vs Jeans/Cargo
                </button>
                <button
                  type="button"
                  onClick={() => applyPresetPair("hijab_sneakers")}
                  className="px-3 py-1.5 rounded-full bg-white border border-black/12 hover:border-black/40 text-[11px] text-[#141414] cursor-pointer transition-colors"
                >
                  Hijab/Outer vs Sneakers
                </button>
              </div>
            </div>

            {/* Scenario Controls: Horizon, Discount, Moment, Compare Toggle */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-[#66635E]">Periode Prediksi</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {([30, 60, 90] as ForecastHorizonDays[]).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setHorizonDays(h)}
                      className={`h-9 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        horizonDays === h
                          ? "bg-[#141414] text-white border-[#141414]"
                          : "bg-white text-[#141414] border-black/12 hover:border-black/35"
                      }`}
                    >
                      {h} Hari
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="b2b-discount" className="text-[11px] font-medium text-[#66635E] flex justify-between">
                  <span>Strategi Diskon / Promo</span>
                  <span className="font-mono font-semibold text-[#141414]">{discountPct}%</span>
                </label>
                <select
                  id="b2b-discount"
                  value={discountPct}
                  onChange={(e) => setDiscountPct(Number(e.target.value))}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-black/12 text-xs text-[#141414] outline-none cursor-pointer"
                >
                  {[0, 5, 10, 15, 20, 25].map((d) => (
                    <option key={d} value={d}>
                      {d === 0 ? "0% — Harga Normal (Margin Maksimal)" : `Diskon ${d}%`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="b2b-moment" className="text-[11px] font-medium text-[#66635E]">
                  Momen / Musim Penjualan
                </label>
                <select
                  id="b2b-moment"
                  value={moment}
                  onChange={(e) => setMoment(e.target.value as RetailMomentKey)}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-black/12 text-xs text-[#141414] outline-none cursor-pointer"
                >
                  {MOMENT_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[#66635E] block">Mode Analisis</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCompareMode(true)}
                    className={`h-9 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      compareMode
                        ? "bg-[#141414] text-white border-[#141414]"
                        : "bg-white text-[#141414] border-black/12 hover:border-black/35"
                    }`}
                  >
                    Bandingkan A vs B
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareMode(false)}
                    className={`h-9 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      !compareMode
                        ? "bg-[#141414] text-white border-[#141414]"
                        : "bg-white text-[#141414] border-black/12 hover:border-black/35"
                    }`}
                  >
                    1 Produk Detail
                  </button>
                </div>
              </div>
            </div>

            {/* Product Selectors A & B */}
            <div className={`grid grid-cols-1 ${compareMode ? "lg:grid-cols-2" : ""} gap-4 pt-2 border-t border-black/[0.06]`}>
              {/* Selector A */}
              <div className="rounded-xl bg-white border border-black/[0.08] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#B85D3B] font-semibold">
                    Produk A (Mis. Baju / Atasan)
                  </span>
                  <select
                    aria-label="Filter Kategori Produk A"
                    value={catFilterA}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      setCatFilterA(nextCat);
                      const first = catalog.find((x) => nextCat === "all" || x.category === nextCat);
                      if (first) setSkuIdA(first.id);
                    }}
                    className="h-7 px-2 rounded-md bg-[#FAF9F7] border border-black/10 text-[11px] text-[#141414] outline-none cursor-pointer"
                  >
                    {CAT_FILTER_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-5 relative">
                    <Search className="w-3.5 h-3.5 text-[#8E8A84] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchA}
                      onChange={(e) => setSearchA(e.target.value)}
                      placeholder="Cari brand / baju A..."
                      className="w-full h-9 pl-8 pr-2.5 rounded-lg bg-[#FAF9F7] border border-black/10 text-xs text-[#141414] outline-none focus:border-black/40"
                    />
                  </div>
                  <select
                    aria-label="Pilih Produk A"
                    value={skuIdA}
                    onChange={(e) => setSkuIdA(e.target.value)}
                    className="sm:col-span-7 h-9 px-2.5 rounded-lg bg-white border border-black/15 text-xs text-[#141414] outline-none cursor-pointer"
                  >
                    {optionsA.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.brand} — {it.name} ({formatRp(it.priceRp)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Selector B */}
              {compareMode && (
                <div className="rounded-xl bg-white border border-black/[0.08] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#141414] font-semibold">
                      Produk B (Mis. Celana / Pembanding)
                    </span>
                    <select
                      aria-label="Filter Kategori Produk B"
                      value={catFilterB}
                      onChange={(e) => {
                        const nextCat = e.target.value;
                        setCatFilterB(nextCat);
                        const first = catalog.find((x) => (nextCat === "all" || x.category === nextCat) && x.id !== skuIdA);
                        if (first) setSkuIdB(first.id);
                      }}
                      className="h-7 px-2 rounded-md bg-[#FAF9F7] border border-black/10 text-[11px] text-[#141414] outline-none cursor-pointer"
                    >
                      {CAT_FILTER_OPTIONS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-5 relative">
                      <Search className="w-3.5 h-3.5 text-[#8E8A84] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchB}
                        onChange={(e) => setSearchB(e.target.value)}
                        placeholder="Cari brand / celana B..."
                        className="w-full h-9 pl-8 pr-2.5 rounded-lg bg-[#FAF9F7] border border-black/10 text-xs text-[#141414] outline-none focus:border-black/40"
                      />
                    </div>
                    <select
                      aria-label="Pilih Produk B"
                      value={skuIdB}
                      onChange={(e) => setSkuIdB(e.target.value)}
                      className="sm:col-span-7 h-9 px-2.5 rounded-lg bg-white border border-black/15 text-xs text-[#141414] outline-none cursor-pointer"
                    >
                      {optionsB.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.brand} — {it.name} ({formatRp(it.priceRp)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Executive Comparison Verdict Banner */}
          {compareMode && verdict && predA && predB && (
            <div className="rounded-2xl bg-[#141414] text-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-3xl">
                <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.15em] text-[#E6B39A]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Kesimpulan Strategi B2B · Produk A vs Produk B</span>
                </div>
                <p className="text-sm sm:text-[15px] font-medium leading-relaxed">{verdict.summary}</p>
                <p className="text-xs text-white/70 leading-relaxed">{verdict.allocationRecommendation}</p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <div className="px-3.5 py-2 rounded-xl bg-white/10 text-xs">
                  <span className="text-white/60 block text-[10px] uppercase">Unggul Volume</span>
                  <span className="font-semibold">
                    {verdict.winnerUnits === "TIE" ? "Seimbang" : `Produk ${verdict.winnerUnits}`}
                  </span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-white/10 text-xs">
                  <span className="text-white/60 block text-[10px] uppercase">Unggul Omset</span>
                  <span className="font-semibold">
                    {verdict.winnerRevenue === "TIE" ? "Seimbang" : `Produk ${verdict.winnerRevenue}`}
                  </span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-white/10 text-xs">
                  <span className="text-white/60 block text-[10px] uppercase">Unggul Laba</span>
                  <span className="font-semibold">
                    {verdict.winnerProfit === "TIE" ? "Seimbang" : `Produk ${verdict.winnerProfit}`}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Side-by-Side Prediction Cards */}
          <div className={`grid grid-cols-1 ${compareMode && predB ? "xl:grid-cols-2" : ""} gap-6 ${predicting ? "opacity-70 transition-opacity" : ""}`}>
            {predA && <SkuPredictionCard label="Produk A" data={predA} accent="terracotta" />}
            {compareMode && predB && <SkuPredictionCard label="Produk B" data={predB} accent="ink" />}
          </div>
        </section>
      )}

      {/* ================================================================ */}
      {/* TAB 2: TIME-SERIES FORECASTING & ML MODEL COMPARISON (BAB 4)     */}
      {/* ================================================================ */}
      {activeTab === "forecast" && (
        <section className="space-y-6">
          {/* Monthly Trend & 3-Month Forecast SVG Chart */}
          <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8E8A84]">
                  Time-Series Demand Forecast · 12 Bulan Aktual + 3 Bulan Proyeksi
                </p>
                <h2 className="font-serif text-2xl text-[#141414]">
                  Tren &amp; Prediksi Penjualan Pakaian per Kategori
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "total", label: "Semua Fashion" },
                  { id: "atasan", label: "Atasan" },
                  { id: "bawahan", label: "Bawahan" },
                  { id: "outer_hijab", label: "Outer & Hijab" },
                  { id: "sepatu", label: "Sepatu" },
                  { id: "aksesoris", label: "Aksesoris" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setForecastSeriesKey(opt.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                      forecastSeriesKey === opt.id
                        ? "bg-[#141414] text-white border-[#141414]"
                        : "bg-[#FAF9F7] text-[#4A4844] border-black/10 hover:border-black/35"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <ForecastLineChart series={tsForecast.monthlySeries} categoryKey={forecastSeriesKey} />

            {/* 5 Category Forecast Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
              {tsForecast.categoryForecasts.map((cf: any) => (
                <div
                  key={cf.category}
                  className="rounded-xl bg-[#FAF9F7] border border-black/[0.07] p-4 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#141414]">{cf.label.split(" (")[0]}</span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                        cf.growthPct >= 0
                          ? "bg-[#EDF5F0] text-[#1F5E3B]"
                          : "bg-[#FDF0EC] text-[#9A4929]"
                      }`}
                    >
                      {cf.growthPct >= 0 ? "+" : ""}
                      {cf.growthPct}%
                    </span>
                  </div>
                  <p className="font-serif text-xl text-[#141414]">
                    {cf.forecast90dUnits.toLocaleString("id-ID")} unit
                  </p>
                  <p className="text-[11px] text-[#8E8A84]">
                    Porsi {cf.sharePct}% · Prev 90h: {cf.prev90dUnits}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 2 Academic ML Evaluation Comparison Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Revenue Regression Model Comparison */}
            <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8E8A84]">
                  Evaluasi Model Regresi (80/20 Split + 5-Fold CV · n={revModel.totalOrders.toLocaleString("id-ID")})
                </p>
                <h3 className="font-serif text-xl text-[#141414]">Komparasi 3 Model Prediksi Nilai Penjualan</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-black/10 text-[10px] uppercase tracking-wider text-[#8E8A84]">
                      <th className="py-2.5 pr-3">Model</th>
                      <th className="py-2.5 px-2 text-right">Test R²</th>
                      <th className="py-2.5 px-2 text-right">CV R²</th>
                      <th className="py-2.5 px-2 text-right">MAE</th>
                      <th className="py-2.5 pl-2 text-right">MAPE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {revModel.modelComparison.map((row: any, idx: number) => (
                      <tr key={row.model} className={idx === 0 ? "bg-[#FAF9F7] font-medium" : ""}>
                        <td className="py-3 pr-3 text-[#141414]">
                          {row.model}
                          {idx === 0 && (
                            <span className="ml-2 text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#141414] text-white">
                              Terbaik
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-2 text-right font-mono">{row.r2.toFixed(4)}</td>
                        <td className="py-3 px-2 text-right font-mono text-[#66635E]">
                          {row.cvR2Mean.toFixed(3)}
                        </td>
                        <td className="py-3 px-2 text-right font-mono">${row.mae}</td>
                        <td className="py-3 pl-2 text-right font-mono">{row.mapePct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Time-Series Holdout Comparison */}
            <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8E8A84]">
                  Hold-Out Test {tsForecast.holdoutMonths} Bulan Terakhir ({tsForecast.trainingMonths} Bln Latih)
                </p>
                <h3 className="font-serif text-xl text-[#141414]">Komparasi 3 Metode Forecasting</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-black/10 text-[10px] uppercase tracking-wider text-[#8E8A84]">
                      <th className="py-2.5 pr-3">Metode Forecasting</th>
                      <th className="py-2.5 px-2 text-right">MAE (Unit)</th>
                      <th className="py-2.5 px-2 text-right">RMSE (Unit)</th>
                      <th className="py-2.5 pl-2 text-right">MAPE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {tsForecast.modelComparison.map((row: any, idx: number) => (
                      <tr key={row.model} className={idx === 0 ? "bg-[#FAF9F7] font-medium" : ""}>
                        <td className="py-3 pr-3 text-[#141414]">
                          {row.model}
                          {idx === 0 && (
                            <span className="ml-2 text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#141414] text-white">
                              Terpilih
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-2 text-right font-mono">{row.mae}</td>
                        <td className="py-3 px-2 text-right font-mono">{row.rmse}</td>
                        <td className="py-3 pl-2 text-right font-mono">{row.mapePct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Discount Elasticity + Verified Data Sources */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8E8A84]">
                  Analisis Sensitivitas Harga &amp; Promo
                </p>
                <h3 className="font-serif text-xl text-[#141414]">Dampak Diskon terhadap Order, Margin &amp; Retur</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-black/10 text-[10px] uppercase tracking-wider text-[#8E8A84]">
                      <th className="py-2">Diskon</th>
                      <th className="py-2 text-right">Pesanan</th>
                      <th className="py-2 text-right">Rata Qty</th>
                      <th className="py-2 text-right">Rata Order</th>
                      <th className="py-2 text-right">Rata Margin</th>
                      <th className="py-2 text-right">Retur</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {revModel.discountElasticity.map((d: any) => (
                      <tr key={d.discountPct}>
                        <td className="py-2.5 font-mono font-semibold text-[#141414]">{d.discountPct}%</td>
                        <td className="py-2.5 text-right font-mono">{d.orders.toLocaleString("id-ID")}</td>
                        <td className="py-2.5 text-right font-mono">{d.avgQuantity}</td>
                        <td className="py-2.5 text-right font-mono">${d.avgOrderValueUsd}</td>
                        <td className="py-2.5 text-right font-mono text-[#1F5E3B]">${d.avgMarginUsd}</td>
                        <td className="py-2.5 text-right font-mono text-[#66635E]">{d.returnRatePct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 sm:p-6 space-y-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8E8A84]">
                  Transparansi Sumber Data
                </p>
                <h3 className="font-serif text-xl text-[#141414]">Arsitektur 3 Sumber Data</h3>
              </div>
              <div className="space-y-3">
                {report.dataSources.map((src: any) => (
                  <div key={src.id} className="rounded-xl bg-white border border-black/[0.07] p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#141414]">{src.name}</span>
                      <span className="text-[11px] font-mono text-[#B85D3B] shrink-0">
                        {src.rows.toLocaleString("id-ID")} baris
                      </span>
                    </div>
                    <p className="text-[11px] text-[#66635E] leading-relaxed">{src.role}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================ */}
      {/* TAB 3: DEMOGRAPHICS (WHO BUYS, WHAT AGE) & PURCHASE VARIABLES    */}
      {/* ================================================================ */}
      {activeTab === "demographics" && (
        <section className="space-y-6">
          {/* Age Group x 5 Categories Heatmap Matrix */}
          <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8E8A84]">
                  Matriks Segmentasi Demografi · n={demo.totalBuyerRecords.toLocaleString("id-ID")} Pembeli Nyata
                </p>
                <h2 className="font-serif text-2xl text-[#141414]">
                  Rentang Usia Mana yang Paling Banyak Membeli Kategori Apa?
                </h2>
              </div>
              <span className="text-xs text-[#66635E]">
                Gender Global Fashion: Pria {demo.overallGenderSplitPct.pria}% · Wanita {demo.overallGenderSplitPct.wanita}%
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/10 text-[10px] uppercase tracking-wider text-[#8E8A84]">
                    <th className="py-3 pr-4">Rentang Usia &amp; Profil</th>
                    <th className="py-3 px-2 text-center">Atasan</th>
                    <th className="py-3 px-2 text-center">Bawahan</th>
                    <th className="py-3 px-2 text-center">Outer/Hijab</th>
                    <th className="py-3 px-2 text-center">Sepatu</th>
                    <th className="py-3 px-2 text-center">Aksesoris</th>
                    <th className="py-3 pl-4">Produk Paling Dicari</th>
                    <th className="py-3 pl-3 text-right">Order/Thn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06]">
                  {demo.ageCategoryMatrix.map((row: any) => (
                    <tr key={row.ageGroup} className="hover:bg-[#FAF9F7]/70">
                      <td className="py-3.5 pr-4">
                        <div className="font-semibold text-[#141414]">{row.ageGroup} tahun</div>
                        <div className="text-[11px] text-[#8E8A84]">
                          {row.personaLabel} · {row.totalBuyers} pembeli ({row.overallSharePct}%)
                        </div>
                      </td>
                      {(["atasan", "bawahan", "outer_hijab", "sepatu", "aksesoris"] as const).map((catKey) => {
                        const cell = row.categories[catKey];
                        const pct = cell?.sharePct || 0;
                        const heatBg =
                          pct >= 28
                            ? "bg-[#141414] text-white"
                            : pct >= 20
                            ? "bg-[#EFE5DC] text-[#141414]"
                            : pct >= 14
                            ? "bg-[#FAF6F1] text-[#141414]"
                            : "bg-white text-[#66635E]";
                        return (
                          <td key={catKey} className="py-2.5 px-1.5 text-center">
                            <div className={`rounded-lg py-2 px-2 border border-black/[0.06] ${heatBg}`}>
                              <div className="font-mono font-semibold text-xs">{pct}%</div>
                              <div className="text-[10px] opacity-75">{cell?.count} trx</div>
                            </div>
                          </td>
                        );
                      })}
                      <td className="py-3.5 pl-4">
                        <div className="flex flex-wrap gap-1">
                          {row.topProducts.slice(0, 2).map((tp: any) => (
                            <span
                              key={tp.name}
                              className="px-2 py-0.5 rounded-full bg-[#FAF9F7] border border-black/10 text-[10px] text-[#141414]"
                            >
                              {tp.name} ({tp.sharePct}%)
                            </span>
                          ))}
                        </div>
                        <div className="text-[10px] text-[#8E8A84] mt-1">
                          Ukuran favorit: {row.topSizes.join(", ")} · Diskon: {row.discountAdoptionPct}%
                        </div>
                      </td>
                      <td className="py-3.5 pl-3 text-right font-mono font-semibold text-[#141414]">
                        {row.avgAnnualOrders}x
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Purchase Variables (Feature Importance) + K-Means 4 Buyer Personas */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Purchase Variables */}
            <div className="lg:col-span-5 rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-5">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8E8A84]">
                  Feature Importance · Model Tree Ensemble
                </p>
                <h3 className="font-serif text-xl text-[#141414]">Variabel Pembelian Terkuat</h3>
                <p className="text-xs text-[#66635E] mt-1">
                  Kontribusi tiap variabel terhadap nilai transaksi fashion (tanpa target leakage).
                </p>
              </div>
              <div className="space-y-3">
                {revModel.purchaseDrivers.slice(0, 8).map((drv: any) => (
                  <div key={drv.variable} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#141414] font-medium">{drv.variable}</span>
                      <span className="font-mono text-[#66635E]">{drv.importancePct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F2F0EC] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#141414]"
                        style={{ width: `${Math.max(2, Math.min(100, drv.importancePct))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="pt-3 border-t border-black/[0.06] space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E8A84]">
                  Distribusi Metode Pembayaran
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {revModel.paymentDistribution.map((pm: any) => (
                    <span
                      key={pm.method}
                      className="px-2.5 py-1 rounded-lg bg-[#FAF9F7] border border-black/[0.07] text-[11px] text-[#141414]"
                    >
                      {pm.method}: <span className="font-mono font-semibold">{pm.sharePct}%</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* 4 K-Means Buyer Personas */}
            <div className="lg:col-span-7 rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8E8A84]">
                    K-Means Clustering (k=4 · Silhouette {demo.kmeansSilhouetteScore})
                  </p>
                  <h3 className="font-serif text-xl text-[#141414]">4 Persona Pembeli &amp; Strategi Penjualan B2B</h3>
                </div>
                <Target className="w-5 h-5 text-[#B85D3B]" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {demo.buyerSegments.map((seg: any) => (
                  <div
                    key={seg.clusterId}
                    className="rounded-xl bg-white border border-black/[0.08] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-semibold text-[#141414] leading-snug">{seg.segmentName}</h4>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[#FAF9F7] border border-black/10 shrink-0">
                          {seg.sharePct}%
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                        <div className="rounded-lg bg-[#FAF9F7] p-2">
                          <span className="text-[#8E8A84] block text-[10px]">Rata Usia</span>
                          <span className="font-mono font-semibold text-[#141414]">{seg.avgAge} thn</span>
                        </div>
                        <div className="rounded-lg bg-[#FAF9F7] p-2">
                          <span className="text-[#8E8A84] block text-[10px]">Frekuensi</span>
                          <span className="font-mono font-semibold text-[#141414]">{seg.avgAnnualOrders}x/thn</span>
                        </div>
                        <div className="rounded-lg bg-[#FAF9F7] p-2">
                          <span className="text-[#8E8A84] block text-[10px]">Pakai Diskon</span>
                          <span className="font-mono font-semibold text-[#141414]">{seg.discountSensitivityPct}%</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#66635E] pt-1">
                        Favorit: <span className="font-medium text-[#141414]">{seg.topSubgroup}</span>
                      </p>
                    </div>
                    <p className="text-[11px] text-[#4A4844] bg-[#FAF9F7] rounded-lg p-2.5 border border-black/[0.05] leading-relaxed">
                      {seg.recommendedStrategy}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sub-Category Granular Table (Kemeja vs T-Shirt vs Celana vs Hijab vs Sneakers) */}
          <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8E8A84]">
                Detail per Jenis Pakaian
              </p>
              <h3 className="font-serif text-xl text-[#141414]">
                Profil Usia Dominan &amp; Puncak Musim per Sub-Kategori (Kemeja, T-Shirt, Celana, Hijab, Sepatu)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-black/10 text-[10px] uppercase tracking-wider text-[#8E8A84]">
                    <th className="py-2.5 pr-3">Jenis Pakaian</th>
                    <th className="py-2.5 px-2 text-right">Porsi Pasar</th>
                    <th className="py-2.5 px-2">Usia Dominan</th>
                    <th className="py-2.5 px-2">Puncak Musim</th>
                    <th className="py-2.5 px-2 text-right">Pakai Diskon</th>
                    <th className="py-2.5 pl-2">Warna Paling Laris</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06]">
                  {Object.values(demo.subgroupProfiles)
                    .filter((sg: any) => sg.subgroup !== "Aksesoris Pelengkap")
                    .sort((a: any, b: any) => b.demandSharePct - a.demandSharePct)
                    .map((sg: any) => (
                      <tr key={sg.subgroup} className="hover:bg-[#FAF9F7]/70">
                        <td className="py-2.5 pr-3 font-medium text-[#141414]">{sg.subgroup}</td>
                        <td className="py-2.5 px-2 text-right font-mono">{sg.demandSharePct}%</td>
                        <td className="py-2.5 px-2">
                          <span className="px-2 py-0.5 rounded-full bg-[#FAF4EE] text-[#9A4929] font-mono text-[11px]">
                            {sg.dominantAgeGroup} thn ({sg.ageDistributionPct[sg.dominantAgeGroup]}%)
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-[#4A4844]">{sg.peakSeason}</td>
                        <td className="py-2.5 px-2 text-right font-mono">{sg.discountUsagePct}%</td>
                        <td className="py-2.5 pl-2 text-[#66635E]">{sg.topColors.slice(0, 3).join(", ")}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================ */}
      {/* TAB 4: BEST-SELLER VS SLOW-MOVING RANKING (913 SKUs + 17 BRANDS) */}
      {/* ================================================================ */}
      {activeTab === "ranking" && (
        <section className="space-y-6">
          {/* Filter Bar */}
          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#8E8A84] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={rankSearch}
                onChange={(e) => setRankSearch(e.target.value)}
                placeholder="Cari nama produk, kemeja, celana, brand..."
                className="w-full h-9 pl-8 pr-3 rounded-lg bg-white border border-black/12 text-xs text-[#141414] outline-none focus:border-black/40"
              />
            </div>

            <select
              aria-label="Filter Kategori Peringkat"
              value={rankCategory}
              onChange={(e) => setRankCategory(e.target.value)}
              className="h-9 px-3 rounded-lg bg-white border border-black/12 text-xs text-[#141414] outline-none cursor-pointer"
            >
              {CAT_FILTER_OPTIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Status Kecepatan Jual"
              value={rankTier}
              onChange={(e) => setRankTier(e.target.value)}
              className="h-9 px-3 rounded-lg bg-white border border-black/12 text-xs text-[#141414] outline-none cursor-pointer"
            >
              <option value="all">Semua Status Laku</option>
              <option value="Best-Seller">Best-Seller</option>
              <option value="Fast-Moving">Fast-Moving</option>
              <option value="Steady">Steady</option>
              <option value="Slow-Moving">Slow-Moving (Watchlist)</option>
            </select>

            <select
              aria-label="Filter Brand"
              value={rankBrand}
              onChange={(e) => setRankBrand(e.target.value)}
              className="h-9 px-3 rounded-lg bg-white border border-black/12 text-xs text-[#141414] outline-none cursor-pointer"
            >
              <option value="all">Semua 17 Brand</option>
              {uniqueBrands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              aria-label="Urutkan Peringkat"
              value={rankSort}
              onChange={(e) => setRankSort(e.target.value as "units" | "revenue" | "price")}
              className="h-9 px-3 rounded-lg bg-white border border-black/12 text-xs text-[#141414] outline-none cursor-pointer"
            >
              <option value="units">Urut: Terlaris (Unit 90h)</option>
              <option value="revenue">Urut: Proyeksi Omset Tertinggi</option>
              <option value="price">Urut: Harga Tertinggi</option>
            </select>
          </div>

          {/* Product Ranking Table */}
          <div className="rounded-2xl bg-white border border-black/[0.08] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-black/[0.07] flex items-center justify-between text-xs text-[#66635E]">
              <span>
                Menampilkan <strong className="text-[#141414]">{Math.min(30, filteredRanking.length)}</strong> dari{" "}
                <strong className="text-[#141414]">{filteredRanking.length}</strong> produk
              </span>
              <span>Klik &ldquo;Pilih A&rdquo; atau &ldquo;Pilih B&rdquo; untuk simulasi perbandingan</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-black/[0.08] bg-[#FAF9F7] text-[10px] uppercase tracking-wider text-[#8E8A84]">
                    <th className="py-3 pl-5 pr-3">Produk</th>
                    <th className="py-3 px-2">Jenis</th>
                    <th className="py-3 px-2 text-right">Harga</th>
                    <th className="py-3 px-2 text-right">Prediksi 90h</th>
                    <th className="py-3 px-2 text-right">Proyeksi Omset</th>
                    <th className="py-3 px-2">Usia Dominan</th>
                    <th className="py-3 px-2">Status</th>
                    <th className="py-3 pl-2 pr-5 text-right">Simulasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06]">
                  {filteredRanking.slice(0, 30).map((sku) => (
                    <tr key={sku.id} className="hover:bg-[#FAF9F7]/60">
                      <td className="py-3 pl-5 pr-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={sku.imageUrl}
                            alt={sku.name}
                            loading="lazy"
                            className="w-11 h-11 rounded-lg object-contain bg-[#FAF9F7] border border-black/[0.06] shrink-0 p-1"
                          />
                          <div className="min-w-0">
                            <p className="text-[10px] font-mono uppercase tracking-wider text-[#8E8A84]">
                              {sku.brand}
                            </p>
                            <p className="font-medium text-[#141414] truncate max-w-[240px]">{sku.name}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-2 text-[#4A4844] whitespace-nowrap">{sku.subgroup}</td>
                      <td className="py-3 px-2 text-right font-mono whitespace-nowrap">{formatRp(sku.priceRp)}</td>
                      <td className="py-3 px-2 text-right font-mono font-semibold text-[#141414] whitespace-nowrap">
                        {sku.predicted90dUnits} unit
                      </td>
                      <td className="py-3 px-2 text-right font-mono whitespace-nowrap">
                        {formatRpCompact(sku.projected90dRevenueRp)}
                      </td>
                      <td className="py-3 px-2 whitespace-nowrap">
                        <span className="text-[11px] font-mono text-[#4A4844]">
                          {sku.dominantAgeGroup} ({sku.dominantAgeSharePct}%)
                        </span>
                      </td>
                      <td className="py-3 px-2 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium border ${velocityBadgeClass(
                            sku.velocityTier
                          )}`}
                        >
                          {sku.velocityTier}
                        </span>
                      </td>
                      <td className="py-3 pl-2 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSimulateFromRanking(sku, "A")}
                            className="px-2.5 py-1 rounded-md bg-[#141414] hover:bg-[#2F2F2F] text-white text-[10px] font-medium cursor-pointer transition-colors"
                          >
                            Pilih A
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSimulateFromRanking(sku, "B")}
                            className="px-2.5 py-1 rounded-md bg-white hover:border-black/40 border border-black/15 text-[#141414] text-[10px] font-medium cursor-pointer transition-colors"
                          >
                            Pilih B
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 17 Brand Performance Summary */}
          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8E8A84]">
                  Agregasi Performa Brand Lokal
                </p>
                <h3 className="font-serif text-xl text-[#141414]">Proyeksi 90 Hari — 17 Brand Resmi Indonesia</h3>
              </div>
              <Layers className="w-5 h-5 text-[#141414]" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {catIntel.brandRankings.slice(0, 9).map((b: any, i: number) => (
                <div
                  key={b.brand}
                  className="rounded-xl bg-white border border-black/[0.07] p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-[10px] font-mono text-[#8E8A84]">#{i + 1} · {b.skuCount} SKU</p>
                    <p className="text-sm font-semibold text-[#141414]">{b.brand}</p>
                    <p className="text-[11px] text-[#66635E]">Rata-rata {formatRp(b.avgPriceRp)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-semibold text-[#141414]">
                      {formatRpCompact(b.projected90dRevenueRp)}
                    </p>
                    <p className="text-[11px] font-mono text-[#B85D3B]">
                      {b.projected90dUnits.toLocaleString("id-ID")} unit
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

/* ========================================================================= */
/* SUB-COMPONENT: SINGLE SKU PREDICTION CARD (USED SIDE-BY-SIDE FOR A vs B)  */
/* ========================================================================= */
function SkuPredictionCard({
  label,
  data,
  accent,
}: {
  label: string;
  data: B2BSkuPrediction;
  accent: "terracotta" | "ink";
}) {
  const { sku, forecast, buyerProfile, variableImpacts, salesStrategy, crossSellBundles, scenario } = data;

  return (
    <article className="rounded-2xl bg-white border border-black/[0.09] overflow-hidden flex flex-col">
      {/* Top Product Identity Strip */}
      <div className="p-5 border-b border-black/[0.07] flex items-start gap-4 bg-[#FAF9F7]/60">
        <div className="w-24 h-28 rounded-xl bg-white border border-black/[0.07] p-2 shrink-0 flex items-center justify-center">
          <img
            src={sku.imageUrl}
            alt={sku.name}
            className="w-full h-full object-contain"
          />
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[10px] font-mono uppercase tracking-[0.14em] px-2 py-0.5 rounded-full font-semibold ${
                accent === "terracotta"
                  ? "bg-[#FAF0E8] text-[#9A4929]"
                  : "bg-[#141414] text-white"
              }`}
            >
              {label}
            </span>
            <span
              className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${velocityBadgeClass(
                forecast.velocityTier
              )}`}
            >
              {forecast.velocityTier} · Skor {forecast.demandScore}/100
            </span>
          </div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#8E8A84]">
            {sku.brand} · {sku.subgroup}
          </p>
          <h3 className="font-serif text-lg text-[#141414] leading-snug line-clamp-2">{sku.name}</h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#66635E] pt-0.5">
            <span className="font-semibold text-[#141414]">
              {formatRp(forecast.effectivePriceRp)}
              {scenario.discountPct > 0 && (
                <span className="ml-1.5 line-through text-[#8E8A84] font-normal text-[11px]">
                  {formatRp(sku.priceRp)}
                </span>
              )}
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/15"
                style={{ backgroundColor: sku.colorHex }}
              />
              {sku.colorName}
            </span>
            <span>★ {sku.rating.toFixed(1)}</span>
          </div>
        </div>
      </div>

      {/* Body Content */}
      <div className="p-5 space-y-5 flex-1">
        {/* 1. Forecast Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl bg-[#FAF9F7] border border-black/[0.06] p-3">
            <span className="text-[10px] uppercase tracking-wider text-[#8E8A84] block">
              Prediksi {scenario.horizonDays}h
            </span>
            <span className="font-serif text-xl text-[#141414] block mt-0.5">
              {forecast.predictedUnits.toLocaleString("id-ID")} unit
            </span>
            <span className="text-[10px] font-mono text-[#66635E]">
              {forecast.lowerBoundUnits}–{forecast.upperBoundUnits} unit
            </span>
          </div>
          <div className="rounded-xl bg-[#FAF9F7] border border-black/[0.06] p-3">
            <span className="text-[10px] uppercase tracking-wider text-[#8E8A84] block">Proyeksi Omset</span>
            <span className="font-serif text-xl text-[#141414] block mt-0.5">
              {formatRpCompact(forecast.projectedRevenueRp)}
            </span>
            <span className="text-[10px] font-mono text-[#66635E]">
              ~{forecast.dailyRunRate} unit/hari
            </span>
          </div>
          <div className="rounded-xl bg-[#FAF9F7] border border-black/[0.06] p-3">
            <span className="text-[10px] uppercase tracking-wider text-[#8E8A84] block">Estimasi Laba</span>
            <span className="font-serif text-xl text-[#1F5E3B] block mt-0.5">
              {formatRpCompact(forecast.projectedGrossProfitRp)}
            </span>
            <span className="text-[10px] font-mono text-[#66635E]">Margin {forecast.netMarginPct}%</span>
          </div>
          <div className="rounded-xl bg-[#FAF9F7] border border-black/[0.06] p-3">
            <span className="text-[10px] uppercase tracking-wider text-[#8E8A84] block">Target Restock</span>
            <span className="font-serif text-xl text-[#B85D3B] block mt-0.5">
              {forecast.recommendedRestockUnits} unit
            </span>
            <span className="text-[10px] font-mono text-[#66635E]">
              Risiko retur {forecast.returnRiskPct}%
            </span>
          </div>
        </div>

        {/* 2. Who Buys & What Age Bracket */}
        <div className="rounded-xl border border-black/[0.08] p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8E8A84]">
                Siapa Pembelinya &amp; Rentang Usia
              </p>
              <p className="text-sm font-semibold text-[#141414]">
                Dominan Usia {buyerProfile.dominantAgeGroup} Tahun ({buyerProfile.dominantAgeSharePct}%) —{" "}
                <span className="font-normal text-[#66635E]">{buyerProfile.dominantAgeLabel}</span>
              </p>
            </div>
            <span className="text-[11px] px-2.5 py-1 rounded-full bg-[#FAF9F7] border border-black/10 text-[#4A4844]">
              {buyerProfile.modestAppealLabel}
            </span>
          </div>

          {/* 5 Age Bars */}
          <div className="space-y-2">
            {buyerProfile.ageDistribution.map((ag) => {
              const isDom = ag.ageGroup === buyerProfile.dominantAgeGroup;
              return (
                <div key={ag.ageGroup} className="grid grid-cols-12 items-center gap-2 text-[11px]">
                  <span className={`col-span-3 font-mono ${isDom ? "font-semibold text-[#141414]" : "text-[#66635E]"}`}>
                    {ag.ageGroup} thn
                  </span>
                  <div className="col-span-7 h-2 rounded-full bg-[#F2F0EC] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isDom ? "bg-[#B85D3B]" : "bg-[#141414]/65"}`}
                      style={{ width: `${Math.min(100, ag.sharePct * 2.2)}%` }}
                    />
                  </div>
                  <span className={`col-span-2 text-right font-mono ${isDom ? "font-semibold text-[#B85D3B]" : "text-[#66635E]"}`}>
                    {ag.sharePct}%
                  </span>
                </div>
              );
            })}
          </div>

          {/* Gender + Sizes + Persona Footer */}
          <div className="pt-2.5 border-t border-black/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
            <div className="space-y-1">
              <span className="text-[#8E8A84] block">Proporsi Gender Pembeli</span>
              <div className="h-2 rounded-full overflow-hidden flex bg-[#F2F0EC]">
                <div className="bg-[#141414]" style={{ width: `${buyerProfile.genderSplit.priaPct}%` }} />
                <div className="bg-[#C86D51]" style={{ width: `${buyerProfile.genderSplit.wanitaPct}%` }} />
              </div>
              <div className="flex justify-between font-mono text-[10px] text-[#4A4844]">
                <span>Pria {buyerProfile.genderSplit.priaPct}%</span>
                <span>Wanita {buyerProfile.genderSplit.wanitaPct}%</span>
              </div>
            </div>
            <div className="space-y-1">
              <span className="text-[#8E8A84] block">Ukuran Terlaris &amp; Segmen Persona</span>
              <p className="text-[#141414] font-medium">
                {buyerProfile.topSizes.map((s) => `${s.size} (${s.sharePct}%)`).join(" · ")}
              </p>
              <p className="text-[10px] text-[#66635E]">
                Persona: <strong>{buyerProfile.matchedPersona.segmentName}</strong> ({buyerProfile.matchedPersona.avgAnnualOrders}x/thn)
              </p>
            </div>
          </div>
        </div>

        {/* 3. Variabel Pembelian Spesifik Produk */}
        <div className="space-y-2.5">
          <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8E8A84]">
            Variabel Pendorong Pembelian Produk Ini
          </p>
          <div className="divide-y divide-black/[0.06] border border-black/[0.07] rounded-xl overflow-hidden">
            {variableImpacts.map((v) => (
              <div key={v.variable} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs bg-white">
                <div className="min-w-0">
                  <p className="font-medium text-[#141414]">{v.variable}</p>
                  <p className="text-[11px] text-[#8E8A84] truncate">{v.detail}</p>
                </div>
                <span
                  className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                    v.direction === "positive"
                      ? "bg-[#EDF5F0] text-[#1F5E3B]"
                      : v.direction === "negative"
                      ? "bg-[#FDF0EC] text-[#9A4929]"
                      : "bg-[#F4F3F0] text-[#66635E]"
                  }`}
                >
                  {v.impactPct > 0 ? `+${v.impactPct}%` : `${v.impactPct}%`}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Strategi Penjualan B2B */}
        <div className="rounded-xl bg-[#FAF9F7] border border-black/[0.07] p-4 space-y-2.5">
          <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#141414] font-semibold">
            Rekomendasi Strategi Penjualan B2B
          </p>
          <ul className="space-y-2">
            {salesStrategy.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs text-[#4A4844] leading-relaxed">
                {tip.includes("Peringatan") ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-[#B85D3B] shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#141414] shrink-0 mt-0.5" />
                )}
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* 5. Cross-Sell Bundle Suggestions (AOV Uplift) */}
        {crossSellBundles.length > 0 && (
          <div className="space-y-2">
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8E8A84]">
              Rekomendasi Paket Cross-Sell (Kenaikan AOV)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {crossSellBundles.map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl border border-black/[0.07] p-2.5 flex items-center gap-2.5 bg-white"
                >
                  <img
                    src={b.imageUrl}
                    alt={b.name}
                    className="w-10 h-10 rounded-lg object-contain bg-[#FAF9F7] p-1 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[10px] font-mono text-[#8E8A84] truncate">{b.brand}</p>
                    <p className="text-[11px] font-medium text-[#141414] truncate">{b.name}</p>
                    <p className="text-[10px] font-mono text-[#1F5E3B]">
                      AOV +{b.aovUpliftPct}% ({formatRpCompact(b.combinedBundleRp)})
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

/* ========================================================================= */
/* SUB-COMPONENT: CLEAN RESPONSIVE SVG LINE & FORECAST CHART                 */
/* ========================================================================= */
function ForecastLineChart({
  series,
  categoryKey,
}: {
  series: Array<{
    month: string;
    label: string;
    isForecast: boolean;
    totalUnits: number;
    lowerBound: number;
    upperBound: number;
    byCategory: Record<string, number>;
  }>;
  categoryKey: string;
}) {
  const values = series.map((pt) =>
    categoryKey === "total" ? pt.totalUnits : pt.byCategory[categoryKey] ?? 0
  );
  const maxVal = Math.max(...values, 10) * 1.15;
  const minVal = Math.max(0, Math.min(...values) * 0.78);
  const span = Math.max(1, maxVal - minVal);

  const W = 900;
  const H = 260;
  const padL = 48;
  const padR = 24;
  const padT = 22;
  const padB = 42;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const getX = (i: number) => padL + (i / Math.max(1, series.length - 1)) * plotW;
  const getY = (v: number) => padT + plotH - ((v - minVal) / span) * plotH;

  const splitIdx = series.findIndex((s) => s.isForecast);
  const actualPoints = series
    .slice(0, splitIdx > 0 ? splitIdx : series.length)
    .map((_, i) => `${getX(i).toFixed(1)},${getY(values[i]).toFixed(1)}`)
    .join(" ");

  const forecastPoints =
    splitIdx > 0
      ? series
          .slice(splitIdx - 1)
          .map((_, idx) => {
            const i = splitIdx - 1 + idx;
            return `${getX(i).toFixed(1)},${getY(values[i]).toFixed(1)}`;
          })
          .join(" ")
      : "";

  // Confidence band polygon for total fashion forecast
  let ciPolygon = "";
  if (categoryKey === "total" && splitIdx > 0) {
    const upperPts = series.slice(splitIdx - 1).map((pt, idx) => {
      const i = splitIdx - 1 + idx;
      const v = pt.isForecast ? pt.upperBound : pt.totalUnits;
      return `${getX(i).toFixed(1)},${getY(v).toFixed(1)}`;
    });
    const lowerPts = [...series.slice(splitIdx - 1)].reverse().map((pt, revIdx) => {
      const i = series.length - 1 - revIdx;
      const v = pt.isForecast ? pt.lowerBound : pt.totalUnits;
      return `${getX(i).toFixed(1)},${getY(v).toFixed(1)}`;
    });
    ciPolygon = [...upperPts, ...lowerPts].join(" ");
  }

  const gridTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(minVal + t * span));

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[640px] h-auto select-none">
        {/* Horizontal Grid Lines */}
        {gridTicks.map((tick, idx) => {
          const y = getY(tick);
          return (
            <g key={idx}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(20,20,20,0.07)" strokeWidth="1" />
              <text x={padL - 8} y={y + 3.5} textAnchor="end" fontSize="10" fill="#8E8A84" fontFamily="monospace">
                {tick}
              </text>
            </g>
          );
        })}

        {/* Forecast Zone Shading */}
        {splitIdx > 0 && (
          <rect
            x={getX(splitIdx - 1)}
            y={padT}
            width={W - padR - getX(splitIdx - 1)}
            height={plotH}
            fill="rgba(184,93,59,0.05)"
          />
        )}

        {/* Confidence Interval Band */}
        {ciPolygon && <polygon points={ciPolygon} fill="rgba(184,93,59,0.14)" />}

        {/* Actual Line */}
        <polyline fill="none" stroke="#141414" strokeWidth="2.2" points={actualPoints} />

        {/* Forecast Dashed Line */}
        {forecastPoints && (
          <polyline
            fill="none"
            stroke="#B85D3B"
            strokeWidth="2.4"
            strokeDasharray="6 4"
            points={forecastPoints}
          />
        )}

        {/* Data Points + Labels */}
        {series.map((pt, i) => {
          const cx = getX(i);
          const cy = getY(values[i]);
          const shortLbl = pt.isForecast ? `+${i - splitIdx + 1} Bln` : pt.month.slice(2);
          return (
            <g key={pt.month}>
              <circle
                cx={cx}
                cy={cy}
                r={pt.isForecast ? 4.5 : 3.2}
                fill={pt.isForecast ? "#B85D3B" : "#141414"}
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
              {(pt.isForecast || i % 2 === 0 || i === splitIdx - 1) && (
                <text
                  x={cx}
                  y={cy - 9}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight={pt.isForecast ? "700" : "500"}
                  fill={pt.isForecast ? "#9A4929" : "#4A4844"}
                  fontFamily="monospace"
                >
                  {values[i]}
                </text>
              )}
              <text
                x={cx}
                y={H - 14}
                textAnchor="middle"
                fontSize="10"
                fill={pt.isForecast ? "#9A4929" : "#8E8A84"}
                fontWeight={pt.isForecast ? "600" : "400"}
                fontFamily="monospace"
              >
                {shortLbl}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center justify-end gap-5 text-[11px] text-[#66635E] pt-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-0.5 bg-[#141414]" /> Data Historis Aktual (12 Bulan)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-0.5 border-t-2 border-dashed border-[#B85D3B]" /> Proyeksi ML (+30 / +60 / +90 Hari)
        </span>
      </div>
    </div>
  );
}
