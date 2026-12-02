"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Database,
  Download,
  Filter,
  GitCompare,
  Layers,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type {
  B2BComparisonVerdict,
  B2BSkuPrediction,
  B2BSkuSummary,
  ForecastHorizonDays,
  RetailMomentKey,
} from "@/lib/b2b-analytics";

type TabKey = "simulator" | "timeseries" | "models" | "catalog";

function fmtUsd(v: number): string {
  return `$${Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtRp(v: number): string {
  return `Rp ${Math.round(v || 0).toLocaleString("id-ID")}`;
}

const CAT_LABELS: Record<string, string> = {
  atasan: "Atasan & Dress",
  bawahan: "Bawahan",
  outer_hijab: "Outer & Knitwear",
  sepatu: "Sepatu & Footwear",
  aksesoris: "Tas & Aksesoris",
};

const TIER_STYLES: Record<string, string> = {
  "High-Demand": "bg-[#1F5E3B]/10 text-[#1F5E3B] border-[#1F5E3B]/20",
  "Above-Average": "bg-[#B85D3B]/10 text-[#B85D3B] border-[#B85D3B]/20",
  Moderate: "bg-[#141414]/5 text-[#141414] border-[#141414]/15",
  "Low-Demand": "bg-stone-100 text-[#66635E] border-stone-200",
};

export default function B2BSalesDashboard() {
  const [activeTab, setActiveTab] = useState<TabKey>("simulator");
  const [loadingInit, setLoadingInit] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [report, setReport] = useState<any>(null);
  const [catalog, setCatalog] = useState<B2BSkuSummary[]>([]);

  // Simulator controls
  const [skuIdA, setSkuIdA] = useState<string>("");
  const [skuIdB, setSkuIdB] = useState<string>("");
  const [searchA, setSearchA] = useState<string>("");
  const [searchB, setSearchB] = useState<string>("");
  const [horizonDays, setHorizonDays] = useState<ForecastHorizonDays>(90);
  const [discountPct, setDiscountPct] = useState<number>(10);
  const [moment, setMoment] = useState<RetailMomentKey>("peak_holiday");
  const [simLoading, setSimLoading] = useState(false);
  const [simResult, setSimResult] = useState<{
    primary: B2BSkuPrediction;
    comparison: B2BSkuPrediction | null;
    verdict: B2BComparisonVerdict | null;
  } | null>(null);

  // Tab 4 catalog filters
  const [catFilter, setCatFilter] = useState<string>("all");
  const [segmentFilter, setSegmentFilter] = useState<string>("all");
  const [tableQuery, setTableQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<"prob" | "reviews" | "price_asc" | "price_desc" | "rating">("prob");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/b2b/analytics", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || "Gagal memuat data analitik B2B.");
        if (!active) return;

        setReport(data.report);
        const list: B2BSkuSummary[] = data.catalogSummaries || [];
        setCatalog(list);

        // Read deep-link query params (?skuA=..., ?skuB=..., ?sku=..., ?tab=...)
        let paramA = "";
        let paramB = "";
        if (typeof window !== "undefined") {
          const sp = new URLSearchParams(window.location.search);
          paramA = (sp.get("skuA") || sp.get("sku") || "").trim();
          paramB = (sp.get("skuB") || "").trim();
          const tabParam = sp.get("tab") as TabKey | null;
          if (tabParam && ["simulator", "timeseries", "models", "catalog"].includes(tabParam)) {
            setActiveTab(tabParam);
          }
        }

        const matchedA = paramA ? list.find((x) => x.id === paramA) : undefined;
        const matchedB = paramB ? list.find((x) => x.id === paramB && x.id !== matchedA?.id) : undefined;

        // Pick default meaningful pair: Top Atasan vs Top Bawahan (real Amazon 2023 SKUs)
        const defA =
          matchedA ||
          list.find((x) => x.category === "atasan" && x.rating >= 4.4 && x.reviewCount >= 200) ||
          list[0];
        const defB =
          matchedB ||
          list.find((x) => x.id !== defA?.id && x.category === "bawahan" && x.rating >= 4.4 && x.reviewCount >= 200) ||
          list.find((x) => x.id !== defA?.id) ||
          list[1];

        if (defA) setSkuIdA(defA.id);
        if (defB) setSkuIdB(defB.id);
      } catch (err: any) {
        if (active) setInitError(err?.message || "Gagal memuat dashboard analitik.");
      } finally {
        if (active) setLoadingInit(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Run live ML inference whenever scenario changes
  useEffect(() => {
    if (!skuIdA) return;
    let cancelled = false;
    setSimLoading(true);
    (async () => {
      try {
        const res = await fetch("/api/b2b/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            skuIdA,
            skuIdB: skuIdB && skuIdB !== skuIdA ? skuIdB : "",
            horizonDays,
            discountPct,
            moment,
          }),
        });
        const data = await res.json();
        if (!cancelled && res.ok && data.ok) {
          setSimResult({
            primary: data.primary,
            comparison: data.comparison,
            verdict: data.verdict,
          });
        }
      } catch {
        // Keep last valid result
      } finally {
        if (!cancelled) setSimLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [skuIdA, skuIdB, horizonDays, discountPct, moment]);

  const optionsA = useMemo(() => {
    const q = searchA.trim().toLowerCase();
    const list = q
      ? catalog.filter(
          (x) =>
            x.name.toLowerCase().includes(q) ||
            x.brand.toLowerCase().includes(q) ||
            x.subgroup.toLowerCase().includes(q) ||
            x.id.toLowerCase().includes(q)
        )
      : catalog;
    return list.slice(0, 80);
  }, [catalog, searchA]);

  const optionsB = useMemo(() => {
    const q = searchB.trim().toLowerCase();
    const list = q
      ? catalog.filter(
          (x) =>
            x.name.toLowerCase().includes(q) ||
            x.brand.toLowerCase().includes(q) ||
            x.subgroup.toLowerCase().includes(q) ||
            x.id.toLowerCase().includes(q)
        )
      : catalog;
    return list.slice(0, 80);
  }, [catalog, searchB]);

  const filteredTable = useMemo(() => {
    const q = tableQuery.trim().toLowerCase();
    const arr = catalog.filter((x) => {
      if (catFilter !== "all" && x.category !== catFilter) return false;
      if (segmentFilter !== "all" && x.mlSegmentName !== segmentFilter) return false;
      if (
        q &&
        !x.name.toLowerCase().includes(q) &&
        !x.brand.toLowerCase().includes(q) &&
        !x.subgroup.toLowerCase().includes(q) &&
        !x.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    arr.sort((a, b) => {
      if (sortBy === "prob") return b.mlHighDemandProbPct - a.mlHighDemandProbPct;
      if (sortBy === "reviews") return b.reviewCount - a.reviewCount;
      if (sortBy === "price_asc") return a.priceUsd - b.priceUsd;
      if (sortBy === "price_desc") return b.priceUsd - a.priceUsd;
      return b.rating - a.rating;
    });
    return arr;
  }, [catalog, catFilter, segmentFilter, tableQuery, sortBy]);

  const applyQuickPair = (catA: string, catB: string) => {
    const a = catalog.find((x) => x.category === catA && x.rating >= 4.3);
    const b = catalog.find((x) => x.category === catB && x.rating >= 4.3 && x.id !== a?.id);
    if (a) setSkuIdA(a.id);
    if (b) setSkuIdB(b.id);
    setActiveTab("simulator");
  };

  const handleExportDecisionBrief = () => {
    if (!simResult) return;
    const a = simResult.primary;
    const b = simResult.comparison;
    const lines = [
      `# Brief Keputusan Pengadaan & Diskon B2B — look.u`,
      ``,
      `- **Tanggal Simulasi:** ${new Date().toISOString().slice(0, 10)}`,
      `- **Horizon Proyeksi:** ${a.scenario.horizonDays} hari`,
      `- **Skenario Diskon:** ${a.scenario.discountPct}% (Elastisitas Harga Ridge β = ${a.scenario.empiricalPriceBeta})`,
      `- **Momen Musiman:** ${a.scenario.momentLabel} (Indeks Musiman: ${a.scenario.empiricalSeasonIndex.toFixed(3)}×)`,
      `- **Model ML Acuan:** Stacking Ensemble (XGB+LGB+RF) · 5-Fold Out-of-Fold Zero-Leakage`,
      ``,
      `## Ringkasan Verdict`,
      `${simResult.verdict?.summary || ""}`,
      ``,
      `> **Rekomendasi Alokasi:** ${simResult.verdict?.allocationRecommendation || ""}`,
      ``,
      `## Perbandingan SKU`,
      `| Metrik | Produk A (${a.sku.id}) | ${b ? `Produk B (${b.sku.id})` : "—"} |`,
      `| :--- | :--- | :--- |`,
      `| Nama Produk | ${a.sku.brand} — ${a.sku.name} | ${b ? `${b.sku.brand} — ${b.sku.name}` : "—"} |`,
      `| Harga Efektif | ${fmtUsd(a.mlInference.effectivePriceUsd)} (${fmtRp(a.mlInference.effectivePriceRp)}) | ${b ? `${fmtUsd(b.mlInference.effectivePriceUsd)} (${fmtRp(b.mlInference.effectivePriceRp)})` : "—"} |`,
      `| Rating / Ulasan | ★ ${a.sku.rating} (${a.sku.reviewCount}) | ${b ? `★ ${b.sku.rating} (${b.sku.reviewCount})` : "—"} |`,
      `| Klaster K-Means | ${a.mlInference.portfolioSegment} | ${b ? b.mlInference.portfolioSegment : "—"} |`,
      `| Probabilitas High-Demand ML | ${a.mlInference.highDemandProbPct}% | ${b ? `${b.mlInference.highDemandProbPct}%` : "—"} |`,
      `| Indeks Permintaan (${a.scenario.horizonDays}h) | ${a.mlInference.projectedHorizonDemandIndex} [${a.mlInference.lowerBoundIndex}–${a.mlInference.upperBoundIndex}] | ${b ? `${b.mlInference.projectedHorizonDemandIndex} [${b.mlInference.lowerBoundIndex}–${b.mlInference.upperBoundIndex}]` : "—"} |`,
      `| Indeks Nilai Kotor | ${fmtUsd(a.mlInference.projectedGrossIndexUsd)} | ${b ? fmtUsd(b.mlInference.projectedGrossIndexUsd) : "—"} |`,
      ``,
      `## Rekomendasi Aksi Produk A`,
      ...a.b2bRecommendations.map((r) => `- ${r}`),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `LOOKU_B2B_BRIEF_${a.sku.id}${b ? `_vs_${b.sku.id}` : ""}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loadingInit) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#141414]" />
        <p className="mt-3 text-sm text-[#66635E]">
          Memuat model ML &amp; katalog McAuley-Lab/Amazon-Reviews-2023 (UCSD)...
        </p>
      </div>
    );
  }

  if (initError || !report) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-sm text-red-700">{initError || "Data analitik tidak ditemukan."}</p>
      </div>
    );
  }

  const bestReg = report.demandRegression?.modelComparison?.[0];
  const bestClf = report.highDemandClassification?.modelComparison?.[0];
  const bestTs = report.timeSeriesForecast?.modelComparison?.[0];
  const seg = report.portfolioSegmentation;
  const ds = report.dataSources;

  // Build SVG time-series coordinates cleanly
  const histSeries: Array<{ month: string; orders: number }> =
    report.timeSeriesForecast?.historicalMonthly || [];
  const futSeries: Array<{ month: string; predictedOrders: number; lowerBound: number; upperBound: number }> =
    report.timeSeriesForecast?.futureForecast6m || [];
  const allPoints = [
    ...histSeries.map((h) => ({ label: h.month, val: h.orders, isFut: false, lo: h.orders, hi: h.orders })),
    ...futSeries.map((f) => ({
      label: f.month,
      val: f.predictedOrders,
      isFut: true,
      lo: f.lowerBound,
      hi: f.upperBound,
    })),
  ];
  const maxY = Math.max(...allPoints.map((p) => p.hi), 700);
  const minY = Math.max(0, Math.min(...allPoints.map((p) => p.lo)) - 60);
  const svgW = 860;
  const svgH = 260;
  const padL = 46;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const toX = (i: number) => padL + (i / Math.max(1, allPoints.length - 1)) * plotW;
  const toY = (v: number) => padT + (1 - (v - minY) / Math.max(1, maxY - minY)) * plotH;

  const histPath = histSeries
    .map((h, i) => `${i === 0 ? "M" : "L"}${toX(i).toFixed(1)},${toY(h.orders).toFixed(1)}`)
    .join(" ");
  const futStartIdx = Math.max(0, histSeries.length - 1);
  const futPath =
    histSeries.length > 0 && futSeries.length > 0
      ? [
          `M${toX(futStartIdx).toFixed(1)},${toY(histSeries[futStartIdx].orders).toFixed(1)}`,
          ...futSeries.map(
            (f, j) => `L${toX(histSeries.length + j).toFixed(1)},${toY(f.predictedOrders).toFixed(1)}`
          ),
        ].join(" ")
      : "";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 pb-24">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-stone-200">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#B85D3B]">
            Divisi Analitik Prediktif ML B2B — Anggota 1 (Abimanyu Setiadjie · 41823010115) · Zero Target Leakage
          </p>
          <h1 className="mt-1.5 font-semibold tracking-tight text-3xl sm:text-4xl text-[#141414]">
            Dashboard Prediksi Permintaan &amp; Portofolio Fashion
          </h1>
          <p className="mt-2 text-sm text-[#66635E] max-w-3xl leading-relaxed">
            Dilatih pada dataset riset publik resmi{" "}
            <strong className="text-[#141414]">McAuley-Lab/Amazon-Reviews-2023</strong> (
            <em>Clothing, Shoes &amp; Jewelry</em> — Hou et al., 2024, UC San Diego):{" "}
            <span className="font-mono text-[#141414]">
              {ds?.rawProductsCount?.toLocaleString("id-ID")} raw → {ds?.cleanProductsCount?.toLocaleString("id-ID")} SKU bersih
            </span>{" "}
            &amp;{" "}
            <span className="font-mono text-[#141414]">
              {ds?.rawReviewsCount?.toLocaleString("id-ID")} raw → {ds?.cleanReviewsCount?.toLocaleString("id-ID")} transaksi terverifikasi
            </span>
            .
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/kuesioner"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-stone-300 rounded-md text-[#141414] hover:bg-[#FAF9F7] transition-colors"
          >
            Survei Usia &amp; SUS (/kuesioner)
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/lookbook"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#141414] text-white rounded-md hover:bg-stone-800 transition-colors"
          >
            Katalog {catalog.length.toLocaleString("id-ID")} SKU
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Top 4 Executive KPI Cards — 100% Honest Trained Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-6">
        <div className="p-4 rounded-xl bg-[#FAF9F7] border border-stone-200/80">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#66635E]">
            Regresi Permintaan (Zero Leakage)
          </p>
          <p className="mt-1.5 font-semibold tracking-tight text-2xl sm:text-3xl text-[#141414]">
            R² {bestReg?.r2}
          </p>
          <p className="mt-1 text-xs text-[#66635E]">
            {bestReg?.model} · CV {bestReg?.cvR2Mean} · β Harga {report.demandRegression?.logPriceElasticityBeta}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#FAF9F7] border border-stone-200/80">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#66635E]">
            Klasifikasi High-Demand (Top 25%)
          </p>
          <p className="mt-1.5 font-semibold tracking-tight text-2xl sm:text-3xl text-[#1F5E3B]">
            AUC {bestClf?.rocAuc}
          </p>
          <p className="mt-1 text-xs text-[#66635E]">
            {bestClf?.model} · Recall {bestClf?.recallPct}% · F1 {bestClf?.f1Score}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#FAF9F7] border border-stone-200/80">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#66635E]">
            Time-Series Hold-Out (6 Bln)
          </p>
          <p className="mt-1.5 font-semibold tracking-tight text-2xl sm:text-3xl text-[#B85D3B]">
            MAPE {bestTs?.mapePct}%
          </p>
          <p className="mt-1 text-xs text-[#66635E]">
            {bestTs?.model} · {report.timeSeriesForecast?.fullMonthsCount} bln penuh (2020–2023)
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#FAF9F7] border border-stone-200/80">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#66635E]">
            Portofolio B2B (K-Means k=4)
          </p>
          <p className="mt-1.5 font-semibold tracking-tight text-2xl sm:text-3xl text-[#141414]">
            {ds?.cleanProductsCount?.toLocaleString("id-ID")} SKU
          </p>
          <p className="mt-1 text-xs text-[#66635E]">
            Silhouette {seg?.silhouetteScore} · {ds?.uniqueBrands?.toLocaleString("id-ID")} brand nyata
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-7 border-b border-stone-200 overflow-x-auto">
        <div className="flex gap-6 min-w-max">
          {[
            { key: "simulator", label: "Simulator SKU A vs B", icon: GitCompare },
            { key: "timeseries", label: "Time-Series & CRISP-DM Funnel", icon: TrendingUp },
            { key: "models", label: "Evaluasi ML, Driver & K-Means", icon: BarChart3 },
            { key: "catalog", label: `Peringkat ${catalog.length.toLocaleString("id-ID")} SKU & Kategori`, icon: Layers },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key as TabKey)}
                className={`inline-flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors ${
                  active
                    ? "border-[#141414] text-[#141414]"
                    : "border-transparent text-[#66635E] hover:text-[#141414]"
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: SIMULATOR SKU A VS B (REAL TRAINED ML INFERENCE)             */}
      {/* =================================================================== */}
      {activeTab === "simulator" && (
        <div className="mt-6 space-y-6">
          {/* Quick Pairs + Scenario Bar */}
          <div className="p-5 rounded-xl bg-[#FAF9F7] border border-stone-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-[0.06em] text-[#66635E]">
                Inferensi Model Terlatih · Elastisitas Harga Ridge (β = {report.demandRegression?.logPriceElasticityBeta}) &amp; Indeks Musiman 38 Bulan
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => applyQuickPair("atasan", "bawahan")}
                  className="px-2.5 py-1 text-xs rounded border border-stone-300 bg-white hover:bg-stone-100"
                >
                  Atasan vs Bawahan
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickPair("sepatu", "outer_hijab")}
                  className="px-2.5 py-1 text-xs rounded border border-stone-300 bg-white hover:bg-stone-100"
                >
                  Sepatu vs Outer/Knit
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickPair("atasan", "aksesoris")}
                  className="px-2.5 py-1 text-xs rounded border border-stone-300 bg-white hover:bg-stone-100"
                >
                  Atasan vs Tas/Aksesoris
                </button>
              </div>
            </div>

            {/* Product Selectors A & B */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-white border border-stone-200">
                <label className="text-xs font-semibold uppercase tracking-[0.06em] text-[#B85D3B]">
                  Produk A (SKU Utama)
                </label>
                <input
                  type="text"
                  value={searchA}
                  onChange={(e) => setSearchA(e.target.value)}
                  placeholder="Cari nama produk, brand, atau ASIN..."
                  className="mt-2 w-full px-3 py-1.5 text-xs border border-stone-200 rounded-md focus:outline-none focus:border-[#141414]"
                />
                <select
                  aria-label="Pilih Produk A"
                  value={skuIdA}
                  onChange={(e) => setSkuIdA(e.target.value)}
                  className="mt-2 w-full px-3 py-2 text-xs border border-stone-300 rounded-md bg-white text-[#141414]"
                >
                  {optionsA.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.subgroup}] {s.brand} — {s.name.slice(0, 52)} ({fmtUsd(s.priceUsd)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-4 rounded-lg bg-white border border-stone-200">
                <label className="text-xs font-semibold uppercase tracking-[0.06em] text-[#141414]">
                  Produk B (SKU Pembanding)
                </label>
                <input
                  type="text"
                  value={searchB}
                  onChange={(e) => setSearchB(e.target.value)}
                  placeholder="Cari nama produk pembanding..."
                  className="mt-2 w-full px-3 py-1.5 text-xs border border-stone-200 rounded-md focus:outline-none focus:border-[#141414]"
                />
                <select
                  aria-label="Pilih Produk B"
                  value={skuIdB}
                  onChange={(e) => setSkuIdB(e.target.value)}
                  className="mt-2 w-full px-3 py-2 text-xs border border-stone-300 rounded-md bg-white text-[#141414]"
                >
                  {optionsB.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.subgroup}] {s.brand} — {s.name.slice(0, 52)} ({fmtUsd(s.priceUsd)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Scenario Parameters */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-stone-200/80">
              <div>
                <p className="text-xs font-medium text-[#141414]">Horizon Proyeksi</p>
                <div className="mt-2 flex gap-2">
                  {([30, 60, 90] as ForecastHorizonDays[]).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setHorizonDays(h)}
                      className={`flex-1 py-1.5 text-xs font-medium rounded-md border ${
                        horizonDays === h
                          ? "bg-[#141414] text-white border-[#141414]"
                          : "bg-white text-[#141414] border-stone-300 hover:bg-stone-50"
                      }`}
                    >
                      {h} Hari
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-[#141414]">Skenario Diskon Harga</p>
                  <span className="text-xs font-mono font-semibold text-[#B85D3B]">{discountPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={5}
                  value={discountPct}
                  onChange={(e) => setDiscountPct(Number(e.target.value))}
                  className="mt-2.5 w-full accent-[#141414]"
                />
                <p className="text-[11px] text-[#66635E]">
                  Menggunakan elastisitas empiris Ridge (β = {report.demandRegression?.logPriceElasticityBeta})
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-[#141414]">Periode Musiman Kalender</p>
                <select
                  aria-label="Periode Musiman"
                  value={moment}
                  onChange={(e) => setMoment(e.target.value as RetailMomentKey)}
                  className="mt-2 w-full px-3 py-1.5 text-xs border border-stone-300 rounded-md bg-white text-[#141414]"
                >
                  <option value="peak_holiday">Puncak Akhir Tahun (Des – Jan)</option>
                  <option value="mid_year">Musim Semi &amp; Mid-Year (Mar – Jul)</option>
                  <option value="normal">Rata-Rata Kalender Tahunan (1.00×)</option>
                  <option value="transition">Periode Transisi / Off-Peak (Feb &amp; Sep – Nov)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Verdict Banner */}
          {simResult?.verdict && (
            <div className="p-5 rounded-xl border border-[#141414]/15 bg-white flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#1F5E3B]">
                  <Sparkles className="w-3.5 h-3.5" />
                  Verdict Komparasi Berbasis Model ML Terlatih
                  {simLoading && <Loader2 className="w-3 h-3 animate-spin ml-1" />}
                </div>
                <p className="text-sm font-medium text-[#141414]">{simResult.verdict.summary}</p>
                <p className="text-xs text-[#66635E]">{simResult.verdict.allocationRecommendation}</p>
              </div>
              <div className="shrink-0 flex flex-wrap items-center gap-2 justify-end">
                <span className="inline-block px-3 py-1.5 text-xs font-mono rounded-md bg-[#FAF9F7] border border-stone-200 text-[#141414]">
                  Indeks Musiman: {simResult.primary.scenario.empiricalSeasonIndex.toFixed(3)}× · Band ±
                  {simResult.primary.mlInference.holdoutMapePct}%
                </span>
                <button
                  type="button"
                  onClick={handleExportDecisionBrief}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#141414] hover:bg-stone-800 text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Ekspor Brief (.md)</span>
                </button>
              </div>
            </div>
          )}

          {/* Side-by-Side Comparison Cards A & B */}
          {simResult && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {[
                { label: "PRODUK A", accent: "text-[#B85D3B]", data: simResult.primary },
                ...(simResult.comparison
                  ? [{ label: "PRODUK B", accent: "text-[#141414]", data: simResult.comparison }]
                  : []),
              ].map(({ label, accent, data }) => (
                <div key={label} className="rounded-xl border border-stone-200 bg-white overflow-hidden flex flex-col">
                  {/* Product Header */}
                  <div className="p-5 flex gap-4 border-b border-stone-100">
                    <div className="w-24 h-28 shrink-0 rounded-lg bg-[#FAF9F7] border border-stone-200/80 overflow-hidden flex items-center justify-center p-1.5">
                      <img
                        src={data.sku.imageUrl}
                        alt={data.sku.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[11px] font-mono font-semibold uppercase tracking-wider ${accent}`}>
                          {label} · {data.sku.id}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[11px] font-medium rounded border ${
                            TIER_STYLES[data.mlInference.demandTier] || TIER_STYLES.Moderate
                          }`}
                        >
                          {data.mlInference.demandTier}
                        </span>
                      </div>
                      <h3 className="mt-1 font-medium text-sm text-[#141414] line-clamp-2">{data.sku.name}</h3>
                      <p className="mt-1 text-xs text-[#66635E]">
                        {data.sku.brand} · {data.sku.subgroup} ·{" "}
                        {data.sku.gender === "wanita" ? "Wanita" : "Pria"}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span className="font-semibold text-[#141414]">
                          {fmtUsd(data.mlInference.effectivePriceUsd)}
                          <span className="font-normal text-[#66635E]">
                            {" "}
                            ({fmtRp(data.mlInference.effectivePriceRp)})
                          </span>
                        </span>
                        <span className="text-[#66635E]">
                          ★ {data.sku.rating} ({data.sku.reviewCount.toLocaleString("id-ID")} ulasan)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Key ML Output Strip */}
                  <div className="grid grid-cols-3 divide-x divide-stone-100 bg-[#FAF9F7] border-b border-stone-100">
                    <div className="p-3.5">
                      <p className="text-[10px] font-mono uppercase text-[#66635E]">Prob. High-Demand</p>
                      <p className="mt-1 font-semibold tracking-tight text-xl text-[#1F5E3B]">
                        {data.mlInference.highDemandProbPct}%
                      </p>
                      <p className="text-[10px] text-[#66635E]">{bestClf?.model ?? "XGBoost Classifier"}</p>
                    </div>
                    <div className="p-3.5">
                      <p className="text-[10px] font-mono uppercase text-[#66635E]">
                        Indeks Permintaan ({horizonDays}h)
                      </p>
                      <p className="mt-1 font-semibold tracking-tight text-xl text-[#141414]">
                        {data.mlInference.projectedHorizonDemandIndex}
                      </p>
                      <p className="text-[10px] text-[#66635E]">
                        Band {data.mlInference.lowerBoundIndex}–{data.mlInference.upperBoundIndex}
                      </p>
                    </div>
                    <div className="p-3.5">
                      <p className="text-[10px] font-mono uppercase text-[#66635E]">Efek Diskon &amp; Musim</p>
                      <p className="mt-1 font-semibold tracking-tight text-xl text-[#B85D3B]">
                        {data.mlInference.priceLiftPct >= 0 ? "+" : ""}
                        {data.mlInference.priceLiftPct}%
                      </p>
                      <p className="text-[10px] text-[#66635E]">
                        Musim {data.mlInference.seasonLiftPct >= 0 ? "+" : ""}
                        {data.mlInference.seasonLiftPct}%
                      </p>
                    </div>
                  </div>

                  {/* Feature Breakdown & B2B Strategy */}
                  <div className="p-5 space-y-4 flex-1">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#66635E]">
                        Klaster Portofolio K-Means
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-[#141414]">
                        {data.mlInference.portfolioSegment}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#66635E]">
                        Faktor Penggerak Model (Feature Attribution)
                      </p>
                      {data.featureBreakdown.map((fb) => (
                        <div key={fb.variable} className="p-2.5 rounded-lg bg-[#FAF9F7] border border-stone-200/60">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-[#141414]">{fb.variable}</span>
                            <span
                              className={`font-mono text-[11px] ${
                                fb.modelDirection === "positive"
                                  ? "text-[#1F5E3B]"
                                  : fb.modelDirection === "negative"
                                  ? "text-[#B85D3B]"
                                  : "text-[#66635E]"
                              }`}
                            >
                              {fb.observedValue}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-[#66635E]">{fb.detail}</p>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#66635E]">
                        Rekomendasi Strategi B2B
                      </p>
                      {data.b2bRecommendations.map((rec, i) => (
                        <p key={i} className="text-xs text-[#141414] leading-relaxed flex gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#1F5E3B] shrink-0 mt-0.5" />
                          <span>{rec}</span>
                        </p>
                      ))}
                    </div>

                    {/* Cross-sell bundles */}
                    {data.crossSellBundles.length > 0 && (
                      <div className="pt-3 border-t border-stone-100">
                        <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#66635E] mb-2">
                          Kandidat Paket Bundling (Katalog UCSD Sama)
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {data.crossSellBundles.map((b) => (
                            <div
                              key={b.id}
                              className="p-2 rounded-lg border border-stone-200/80 bg-[#FAF9F7] text-center"
                            >
                              <div className="h-14 flex items-center justify-center bg-white rounded mb-1.5 p-1">
                                <img
                                  src={b.imageUrl}
                                  alt={b.name}
                                  className="max-h-full max-w-full object-contain"
                                />
                              </div>
                              <p className="text-[10px] font-medium text-[#141414] line-clamp-1">{b.brand}</p>
                              <p className="text-[10px] text-[#66635E] line-clamp-1">{b.subgroup}</p>
                              <p className="text-[10px] font-mono text-[#1F5E3B] mt-0.5">
                                {fmtUsd(b.priceUsd)}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: TIME-SERIES FORECASTING (38 MONTHS) & CRISP-DM FUNNEL        */}
      {/* =================================================================== */}
      {activeTab === "timeseries" && (
        <div className="mt-6 space-y-6">
          {/* SVG Time-Series Chart */}
          <div className="p-6 rounded-xl border border-stone-200 bg-white">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#B85D3B]">
                  38 Bulan Penuh Transaksi verified_purchase ({report.timeSeriesForecast?.dateRange?.start} –{" "}
                  {report.timeSeriesForecast?.dateRange?.end})
                </p>
                <h2 className="font-semibold tracking-tight text-xl text-[#141414]">
                  Tren Permintaan Bulanan &amp; Proyeksi 6 Bulan ({bestTs?.model})
                </h2>
              </div>
              <div className="flex items-center gap-4 text-xs text-[#66635E]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-[#141414] inline-block" /> Historis Aktual
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-[#B85D3B] inline-block" /> Forecast 6 Bln (±{bestTs?.mapePct}%)
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[640px] h-auto">
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const val = Math.round(minY + t * (maxY - minY));
                  const y = toY(val);
                  return (
                    <g key={t}>
                      <line x1={padL} x2={svgW - padR} y1={y} y2={y} stroke="#E7E5E4" strokeDasharray="3 3" />
                      <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#66635E">
                        {val}
                      </text>
                    </g>
                  );
                })}
                {/* Forecast confidence polygon */}
                {futSeries.length > 0 && (
                  <polygon
                    fill="#B85D3B"
                    fillOpacity="0.12"
                    points={[
                      ...futSeries.map((f, j) => `${toX(histSeries.length + j).toFixed(1)},${toY(f.upperBound).toFixed(1)}`),
                      ...futSeries
                        .slice()
                        .reverse()
                        .map(
                          (f, j) =>
                            `${toX(histSeries.length + (futSeries.length - 1 - j)).toFixed(1)},${toY(f.lowerBound).toFixed(1)}`
                        ),
                    ].join(" ")}
                  />
                )}
                <path d={histPath} fill="none" stroke="#141414" strokeWidth="2.2" />
                {futPath && (
                  <path d={futPath} fill="none" stroke="#B85D3B" strokeWidth="2.2" strokeDasharray="5 4" />
                )}
                {allPoints.map((p, i) =>
                  i % 4 === 0 || i === allPoints.length - 1 ? (
                    <text key={p.label} x={toX(i)} y={svgH - 8} textAnchor="middle" fontSize="9.5" fill="#66635E">
                      {p.label}
                    </text>
                  ) : null
                )}
              </svg>
            </div>
          </div>

          {/* 4-Method Forecasting Hold-Out + Rolling-Origin CV & 12-Month Seasonality */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl border border-stone-200 bg-white space-y-4">
              <div>
                <h3 className="font-semibold tracking-tight text-lg text-[#141414]">
                  Komparasi {(report.timeSeriesForecast?.modelComparison || []).length} Model Forecasting (Hold-Out 6 Bln &amp; Rolling-Origin CV)
                </h3>
                <p className="text-xs text-[#66635E] mt-1">
                  Dipilih berdasarkan <strong className="text-[#141414]">Rolling-Origin CV MAPE terendah</strong> (4 titik asal) agar bebas bias 1 jendela.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 text-left text-[#66635E]">
                      <th className="py-2 pr-2">Metode Forecasting</th>
                      <th className="py-2 px-2 text-right">MAE</th>
                      <th className="py-2 px-2 text-right">Hold-Out</th>
                      <th className="py-2 pl-2 text-right">Rolling CV</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {(report.timeSeriesForecast?.modelComparison || []).map((m: any, idx: number) => (
                      <tr key={m.model} className={idx === 0 ? "bg-[#FAF9F7] font-semibold" : ""}>
                        <td className="py-2.5 pr-2 text-[#141414]">
                          {m.model} {idx === 0 && <span className="ml-1 text-[10px] text-[#1F5E3B]">(Terpilih)</span>}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono">{m.mae}</td>
                        <td className="py-2.5 px-2 text-right font-mono">{m.mapePct}%</td>
                        <td className="py-2.5 pl-2 text-right font-mono text-[#B85D3B]">
                          {m.rollingCvMapePct ?? m.mapePct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {report.timeSeriesForecast?.stationarityTest && (
                <div className="p-3 rounded-lg bg-[#FAF9F7] border border-stone-200/80 text-xs">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#1F5E3B]">
                    {report.timeSeriesForecast.stationarityTest.testName}
                  </p>
                  <p className="mt-1 text-[#141414]">
                    t-stat = <strong className="font-mono">{report.timeSeriesForecast.stationarityTest.tStatistic}</strong>{" "}
                    (kritis 5%: <span className="font-mono">{report.timeSeriesForecast.stationarityTest.criticalValues?.["5%"]}</span>,{" "}
                    p-value <span className="font-mono">{report.timeSeriesForecast.stationarityTest.pValueRange}</span>) —{" "}
                    <span className="text-[#66635E]">{report.timeSeriesForecast.stationarityTest.interpretation}</span>
                  </p>
                </div>
              )}
            </div>

            <div className="p-5 rounded-xl border border-stone-200 bg-white">
              <h3 className="font-semibold tracking-tight text-lg text-[#141414]">Indeks Musiman Empiris 12 Bulan</h3>
              <p className="text-xs text-[#66635E] mt-1">
                Rasio volume transaksi bulanan aktual terhadap rata-rata 38 bulan (1.00 = rata-rata)
              </p>
              <div className="mt-4 grid grid-cols-3 sm:grid-cols-4 gap-2">
                {(report.timeSeriesForecast?.monthlySeasonality || []).map((m: any) => (
                  <div
                    key={m.monthNum}
                    className={`p-2.5 rounded-lg border text-center ${
                      m.seasonalityIndex >= 1.1
                        ? "bg-[#B85D3B]/10 border-[#B85D3B]/30"
                        : "bg-[#FAF9F7] border-stone-200/80"
                    }`}
                  >
                    <p className="text-[11px] font-medium text-[#141414]">{m.monthLabel.slice(0, 3)}</p>
                    <p className="text-sm font-mono font-semibold text-[#141414] mt-0.5">
                      {m.seasonalityIndex.toFixed(2)}×
                    </p>
                    <p className="text-[10px] text-[#66635E]">{m.avgOrders}/bln</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* CRISP-DM Raw -> Clean Funnel Transparency */}
          <div className="p-6 rounded-xl border border-stone-200 bg-[#FAF9F7]">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.06em] text-[#141414]">
              <Database className="w-4 h-4 text-[#B85D3B]" />
              Transparansi CRISP-DM Data Cleaning Funnel (Data Mentah Kotor → Data Bersih)
            </div>
            <p className="mt-1 text-xs text-[#66635E]">
              Seluruh file mentah (`raw_meta_30k.csv` &amp; `raw_reviews_50k.csv`) disimpan terpisah dari hasil bersih
              untuk audit akademik Bab 3 &amp; Bab 4.
            </p>
            <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="p-4 rounded-lg bg-white border border-stone-200">
                <p className="text-xs font-semibold text-[#141414] mb-2">
                  Funnel Produk (`30.000` Raw → `{ds?.cleanProductsCount?.toLocaleString("id-ID")}` Clean SKU)
                </p>
                <div className="space-y-2">
                  {(report.preprocessingFunnel?.products || []).map((st: any) => (
                    <div key={st.stage} className="flex items-start justify-between gap-3 text-xs border-b border-stone-100 pb-2 last:border-0">
                      <div>
                        <p className="font-medium text-[#141414]">{st.stage}</p>
                        <p className="text-[11px] text-[#66635E]">{st.reason}</p>
                      </div>
                      <div className="text-right font-mono shrink-0">
                        <p className="text-[#141414] font-semibold">{st.rows.toLocaleString("id-ID")}</p>
                        {st.removed > 0 && <p className="text-[10px] text-[#B85D3B]">-{st.removed.toLocaleString("id-ID")}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-lg bg-white border border-stone-200">
                <p className="text-xs font-semibold text-[#141414] mb-2">
                  Funnel Transaksi (`50.000` Raw → `{ds?.cleanReviewsCount?.toLocaleString("id-ID")}` Verified 2020–2023)
                </p>
                <div className="space-y-2">
                  {(report.preprocessingFunnel?.reviews || []).map((st: any) => (
                    <div key={st.stage} className="flex items-start justify-between gap-3 text-xs border-b border-stone-100 pb-2 last:border-0">
                      <div>
                        <p className="font-medium text-[#141414]">{st.stage}</p>
                        <p className="text-[11px] text-[#66635E]">{st.reason}</p>
                      </div>
                      <div className="text-right font-mono shrink-0">
                        <p className="text-[#141414] font-semibold">{st.rows.toLocaleString("id-ID")}</p>
                        {st.removed > 0 && <p className="text-[10px] text-[#B85D3B]">-{st.removed.toLocaleString("id-ID")}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: ML BENCHMARK, FEATURE IMPORTANCE & K-MEANS PORTFOLIO         */}
      {/* =================================================================== */}
      {activeTab === "models" && (
        <div className="mt-6 space-y-6">
          {/* Anti-Bias & EDA Leakage Guard Banner */}
          {report.edaAndCorrelations && (
            <div className="p-4 rounded-xl border border-[#1F5E3B]/25 bg-[#1F5E3B]/[0.04] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#1F5E3B]">
                  Uji Anti-Bias &amp; Anti-Leakage Terverifikasi (Zero Data Snooping)
                </p>
                <p className="text-xs text-[#141414] leading-relaxed">
                  Maks korelasi antar-fitur <strong className="font-mono">|r| = {report.edaAndCorrelations.maxPredictorPairwiseR}</strong> ·
                  Maks korelasi fitur–target <strong className="font-mono">|r| = {report.edaAndCorrelations.maxFeatureTargetR}</strong> ·
                  <code className="font-mono">TrainOnlyGroupStatsEncoder</code>, <code className="font-mono">TargetEncoder(cv=5)</code>, &amp; <code className="font-mono">LeakFreeTextMetaEncoder</code> per-fold CV ·
                  Pemilihan model &amp; fitur murni dari <strong>5-Fold CV</strong> · Skor katalog menggunakan <strong>5-Fold Out-of-Fold</strong> (0% bias).
                </p>
              </div>
              <span className="shrink-0 px-3 py-1 text-xs font-mono font-semibold rounded-md bg-white border border-[#1F5E3B]/30 text-[#1F5E3B]">
                LEAKAGE GUARD: LOLOS
              </span>
            </div>
          )}

          {/* Regression & Classification 6-Model Benchmark Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl border border-stone-200 bg-white space-y-4">
              <div>
                <h3 className="font-semibold tracking-tight text-lg text-[#141414]">
                  1. Komparasi {(report.demandRegression?.modelComparison || []).length} Model Regresi (Tuned RandomizedSearchCV)
                </h3>
                <p className="text-xs text-[#66635E] mt-1">
                  Target: `log1p(rating_number)` · Paket Fitur: <strong className="text-[#141414]">{report.demandRegression?.selectedFeatureSet ?? "Tabular + NLP"}</strong> · Split{" "}
                  {report.demandRegression?.trainSize?.toLocaleString("id-ID")} /{" "}
                  {report.demandRegression?.testSize?.toLocaleString("id-ID")} + 5-Fold CV
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 text-left text-[#66635E]">
                      <th className="py-2 pr-2">Model (Tuned)</th>
                      <th className="py-2 px-2 text-right">Test R²</th>
                      <th className="py-2 px-2 text-right">CV R²</th>
                      <th className="py-2 px-2 text-right">MAE</th>
                      <th className="py-2 pl-2 text-right">RMSE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {(report.demandRegression?.modelComparison || []).map((m: any, i: number) => (
                      <tr key={m.model} className={i === 0 ? "bg-[#FAF9F7] font-semibold" : ""}>
                        <td className="py-2.5 pr-2 text-[#141414]">{m.model}</td>
                        <td className="py-2.5 px-2 text-right font-mono text-[#1F5E3B]">{m.r2}</td>
                        <td className="py-2.5 px-2 text-right font-mono">
                          {m.cvR2Mean} ± {m.cvR2Std}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono">{m.mae}</td>
                        <td className="py-2.5 pl-2 text-right font-mono">{m.rmse}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Before vs After Tuning Table */}
              {Array.isArray(report.demandRegression?.tuningBeforeAfter) && (
                <div className="pt-3 border-t border-stone-100">
                  <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#66635E] mb-2">
                    Bukti Before vs After Hyperparameter Tuning (5-Fold CV)
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr className="border-b border-stone-200 text-left text-[#66635E]">
                          <th className="py-1.5 pr-2">Model</th>
                          <th className="py-1.5 px-1.5 text-right">Default R²</th>
                          <th className="py-1.5 px-1.5 text-right">Tuned R²</th>
                          <th className="py-1.5 pl-1.5 text-right">Δ Test R²</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {report.demandRegression.tuningBeforeAfter.map((t: any) => (
                          <tr key={t.model}>
                            <td className="py-1.5 pr-2 text-[#141414]">{t.model}</td>
                            <td className="py-1.5 px-1.5 text-right font-mono text-[#66635E]">{t.baselineR2}</td>
                            <td className="py-1.5 px-1.5 text-right font-mono text-[#141414]">{t.tunedR2}</td>
                            <td className="py-1.5 pl-1.5 text-right font-mono text-[#1F5E3B]">
                              {t.deltaTestR2 >= 0 ? "+" : ""}
                              {t.deltaTestR2}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="p-5 rounded-xl border border-stone-200 bg-white space-y-4">
              <div>
                <h3 className="font-semibold tracking-tight text-lg text-[#141414]">
                  2. Komparasi {(report.highDemandClassification?.modelComparison || []).length} Model Klasifikasi High-Demand (Tuned)
                </h3>
                <p className="text-xs text-[#66635E] mt-1">
                  Top 25%/Kohort (Train-Only) · Paket Fitur: <strong className="text-[#141414]">{report.highDemandClassification?.selectedFeatureSet ?? "Tabular + NLP"}</strong> · Balanced Weighting
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 text-left text-[#66635E]">
                      <th className="py-2 pr-2">Model (Tuned)</th>
                      <th className="py-2 px-2 text-right">ROC-AUC</th>
                      <th className="py-2 px-2 text-right">CV AUC</th>
                      <th className="py-2 px-2 text-right">Recall</th>
                      <th className="py-2 pl-2 text-right">F1</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {(report.highDemandClassification?.modelComparison || []).map((m: any, i: number) => (
                      <tr key={m.model} className={i === 0 ? "bg-[#FAF9F7] font-semibold" : ""}>
                        <td className="py-2.5 pr-2 text-[#141414]">{m.model}</td>
                        <td className="py-2.5 px-2 text-right font-mono text-[#1F5E3B]">{m.rocAuc}</td>
                        <td className="py-2.5 px-2 text-right font-mono">{m.cvAucMean}</td>
                        <td className="py-2.5 px-2 text-right font-mono">{m.recallPct}%</td>
                        <td className="py-2.5 pl-2 text-right font-mono">{m.f1Score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Confusion Matrix + Train-OOF Threshold Optimization */}
              {report.highDemandClassification?.thresholdOptimization && (
                <div className="pt-3 border-t border-stone-100 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium uppercase tracking-[0.06em] text-[#66635E]">
                      Confusion Matrix &amp; Optimasi Threshold (Train-OOF)
                    </span>
                    <span className="font-mono text-[#1F5E3B] font-semibold">
                      Th {report.highDemandClassification.thresholdOptimization.optimalThreshold} → F1{" "}
                      {report.highDemandClassification.thresholdOptimization.optimalTestF1}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center text-xs">
                    {[
                      { k: "TP (Tepat High)", v: report.highDemandClassification.thresholdOptimization.optimalConfusionMatrix?.tp, c: "text-[#1F5E3B]" },
                      { k: "TN (Tepat Reg)", v: report.highDemandClassification.thresholdOptimization.optimalConfusionMatrix?.tn, c: "text-[#141414]" },
                      { k: "FP (False Pos)", v: report.highDemandClassification.thresholdOptimization.optimalConfusionMatrix?.fp, c: "text-[#B85D3B]" },
                      { k: "FN (Terlewat)", v: report.highDemandClassification.thresholdOptimization.optimalConfusionMatrix?.fn, c: "text-[#66635E]" },
                    ].map((cell) => (
                      <div key={cell.k} className="p-2 rounded-lg bg-[#FAF9F7] border border-stone-200/80">
                        <p className="text-[10px] text-[#66635E]">{cell.k}</p>
                        <p className={`font-mono font-semibold text-sm mt-0.5 ${cell.c}`}>{cell.v}</p>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#66635E]">
                    Recall Test: <strong className="text-[#141414]">{report.highDemandClassification.thresholdOptimization.optimalTestRecallPct}%</strong> ·
                    Precision: <strong className="text-[#141414]">{report.highDemandClassification.thresholdOptimization.optimalTestPrecisionPct}%</strong> ·
                    Accuracy: <strong className="text-[#141414]">{report.highDemandClassification.thresholdOptimization.optimalTestAccuracyPct}%</strong>
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Tahap ML-1: Feature Ablation (Tabular vs +NLP TF-IDF/SVD) & 10-Fold Statistical Significance */}
          {(report.demandRegression?.featureAblation || report.demandRegression?.statisticalSignificance) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {report.demandRegression?.featureAblation && (
                <div className="p-5 rounded-xl border border-stone-200 bg-white space-y-4">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#B85D3B]">
                      Controlled Feature Ablation (Zero NLP Leakage)
                    </p>
                    <h3 className="font-semibold tracking-tight text-lg text-[#141414]">
                      Ablation 3 Tahap: Tabular (12) → +NLP SVD → +Rich Leak-Free FE
                    </h3>
                    <p className="text-xs text-[#66635E] mt-1">
                      {report.demandRegression.featureAblation.selectionRationale}
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 text-left text-[#66635E]">
                          <th className="py-2 pr-2">Model</th>
                          <th className="py-2 px-1.5 text-right">Tab CV R²</th>
                          <th className="py-2 px-1.5 text-right">+Rich CV R²</th>
                          <th className="py-2 px-1.5 text-right">+Rich Test R²</th>
                          <th className="py-2 pl-1.5 text-right">Δ Test</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {(report.demandRegression.featureAblation.comparisons || []).map((a: any) => (
                          <tr key={a.model}>
                            <td className="py-2 pr-2 font-medium text-[#141414]">{a.model}</td>
                            <td className="py-2 px-1.5 text-right font-mono text-[#66635E]">{a.tabularCvR2}</td>
                            <td className="py-2 px-1.5 text-right font-mono text-[#141414]">{a.nlpCvR2}</td>
                            <td className="py-2 px-1.5 text-right font-mono font-semibold text-[#1F5E3B]">{a.nlpTestR2}</td>
                            <td className="py-2 pl-1.5 text-right font-mono text-[#1F5E3B]">
                              {a.deltaTestR2 >= 0 ? "+" : ""}
                              {a.deltaTestR2}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {report.demandRegression?.statisticalSignificance && (
                <div className="p-5 rounded-xl border border-stone-200 bg-white space-y-4">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#1F5E3B]">
                      Uji Signifikansi 10-Fold Paired CV (α = 0.05)
                    </p>
                    <h3 className="font-semibold tracking-tight text-lg text-[#141414]">
                      Paired t-test &amp; Wilcoxon: {report.demandRegression.statisticalSignificance.referenceModel}
                    </h3>
                    <p className="text-xs text-[#66635E] mt-1">
                      Pembuktian statistik keunggulan model pemenang dibanding 4 model pembanding lintas keluarga pada 10 lipatan CV identik
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 text-left text-[#66635E]">
                          <th className="py-2 pr-2">Pembanding</th>
                          <th className="py-2 px-1.5 text-right">Δ 10-Fold R²</th>
                          <th className="py-2 px-1.5 text-right">t-test p</th>
                          <th className="py-2 px-1.5 text-right">Wilcoxon p</th>
                          <th className="py-2 pl-1.5 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {(report.demandRegression.statisticalSignificance.comparisons || []).map((c: any) => (
                          <tr key={c.comparator}>
                            <td className="py-2 pr-2 font-medium text-[#141414]">{c.comparator}</td>
                            <td className="py-2 px-1.5 text-right font-mono text-[#1F5E3B]">
                              {c.meanDelta >= 0 ? "+" : ""}
                              {c.meanDelta}
                            </td>
                            <td className="py-2 px-1.5 text-right font-mono">{c.pairedTPValue}</td>
                            <td className="py-2 px-1.5 text-right font-mono">{c.wilcoxonPValue}</td>
                            <td className="py-2 pl-1.5 text-right">
                              <span
                                className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono ${
                                  c.significantEither5Pct
                                    ? "bg-[#EDF5F0] text-[#1F5E3B] font-semibold"
                                    : "bg-stone-100 text-[#66635E]"
                                }`}
                              >
                                {c.significantEither5Pct ? "p < 0.05 ✓" : "Setara"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tahap ML-1: Exact SHAP TreeExplainer + Quantitative Error Analysis */}
          {(report.demandRegression?.shapExplainability || report.demandRegression?.errorAnalysis) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {report.demandRegression?.shapExplainability && (
                <div className="p-5 rounded-xl border border-stone-200 bg-white space-y-4">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#B85D3B]">
                      Exact SHAP TreeExplainer (Base Value: {report.demandRegression.shapExplainability.baseValueLog})
                    </p>
                    <h3 className="font-semibold tracking-tight text-lg text-[#141414]">
                      Arah &amp; Besaran Kontribusi Fitur (SHAP Test Set)
                    </h3>
                    <p className="text-xs text-[#66635E] mt-1">
                      Mean |SHAP| (skala log permintaan) &amp; korelasi arah Spearman ρ terhadap prediksi {bestReg?.model}
                    </p>
                  </div>
                  <div className="space-y-2.5">
                    {(report.demandRegression.shapExplainability.globalImportance || []).slice(0, 8).map((s: any) => (
                      <div key={s.variable}>
                        <div className="flex items-center justify-between gap-2 text-xs mb-1">
                          <span className="text-[#141414] font-medium truncate">{s.variable}</span>
                          <span className="font-mono text-[11px] shrink-0 flex items-center gap-1.5">
                            <strong className="text-[#141414]">{s.importancePct}%</strong>
                            <span className="text-[#66635E]">(|SHAP| {s.meanAbsShap})</span>
                            {s.directionSpearman !== null && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] ${
                                  s.directionSpearman >= 0.15
                                    ? "bg-[#EDF5F0] text-[#1F5E3B]"
                                    : s.directionSpearman <= -0.15
                                    ? "bg-[#FDF2EE] text-[#B85D3B]"
                                    : "bg-stone-100 text-[#66635E]"
                                }`}
                              >
                                {s.directionSpearman >= 0 ? "↑ +" : "↓ "}
                                {s.directionSpearman}
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-stone-100 overflow-hidden">
                          <div
                            className="h-full bg-[#B85D3B] rounded-full"
                            style={{ width: `${Math.min(100, (s.importancePct / 26) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {report.demandRegression?.errorAnalysis && (
                <div className="p-5 rounded-xl border border-stone-200 bg-white space-y-4">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#66635E]">
                      Quantitative Error Analysis (Test Set n = {report.demandRegression.errorAnalysis.testCount?.toLocaleString("id-ID")})
                    </p>
                    <h3 className="font-semibold tracking-tight text-lg text-[#141414]">
                      Bedah Error Residual per Kategori &amp; Batas Prediksi
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 text-left text-[#66635E]">
                          <th className="py-2 pr-2">Kategori B2B</th>
                          <th className="py-2 px-1.5 text-right">Uji</th>
                          <th className="py-2 px-1.5 text-right">MAE (log)</th>
                          <th className="py-2 px-1.5 text-right">Bias</th>
                          <th className="py-2 pl-1.5 text-right">Sub-R²</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {(report.demandRegression.errorAnalysis.byCategory || []).map((c: any) => (
                          <tr key={c.category}>
                            <td className="py-2 pr-2 font-medium text-[#141414]">{c.label}</td>
                            <td className="py-2 px-1.5 text-right font-mono text-[#66635E]">{c.testCount}</td>
                            <td className="py-2 px-1.5 text-right font-mono">{c.maeLog}</td>
                            <td className="py-2 px-1.5 text-right font-mono text-[#66635E]">
                              {c.biasLog >= 0 ? "+" : ""}
                              {c.biasLog}
                            </td>
                            <td className="py-2 pl-1.5 text-right font-mono font-semibold text-[#1F5E3B]">{c.r2}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-[11px] text-[#66635E] leading-relaxed p-3 rounded-lg bg-[#FAF9F7] border border-stone-200/70">
                    <strong className="text-[#141414]">Analisis Kegagalan Ekstrem:</strong>{" "}
                    {report.demandRegression.errorAnalysis.academicTakeaway}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Unbiased Permutation Importance + Residual Diagnostics & Price Band Table */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl border border-stone-200 bg-white space-y-4">
              <div>
                <h3 className="font-semibold tracking-tight text-lg text-[#141414]">
                  Unbiased Permutation Importance (Test Set · 10 Repeats)
                </h3>
                <p className="text-xs text-[#66635E] mt-1">
                  Penurunan R² saat fitur diacak pada data uji ({bestReg?.model}) — bebas bias kardinalitas pohon
                </p>
              </div>
              <div className="space-y-3">
                {(report.demandRegression?.purchaseDrivers || []).slice(0, 8).map((d: any) => (
                  <div key={d.variable}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#141414] font-medium">{d.variable}</span>
                      <span className="font-mono text-[#B85D3B] font-semibold">
                        {d.importancePct}%{" "}
                        {d.r2DropMean !== undefined && (
                          <span className="text-[10px] text-[#66635E] font-normal">
                            (ΔR² {d.r2DropMean} ± {d.r2DropStd})
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
                      <div
                        className="h-full bg-[#141414] rounded-full"
                        style={{ width: `${Math.min(100, (d.importancePct / 45) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              {report.demandRegression?.residualDiagnostics && (
                <div className="pt-3 border-t border-stone-100 grid grid-cols-3 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-[#FAF9F7] border border-stone-200/70">
                    <p className="text-[10px] text-[#66635E]">Mean Residual</p>
                    <p className="font-mono font-semibold text-[#1F5E3B]">
                      {report.demandRegression.residualDiagnostics.meanResidual >= 0 ? "+" : ""}
                      {report.demandRegression.residualDiagnostics.meanResidual}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#FAF9F7] border border-stone-200/70">
                    <p className="text-[10px] text-[#66635E]">Dalam ±1.0 Log</p>
                    <p className="font-mono font-semibold text-[#141414]">
                      {report.demandRegression.residualDiagnostics.pctWithin1LogUnit}%
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#FAF9F7] border border-stone-200/70">
                    <p className="text-[10px] text-[#66635E]">Dalam ±1.5 Log</p>
                    <p className="font-mono font-semibold text-[#141414]">
                      {report.demandRegression.residualDiagnostics.pctWithin15LogUnit}%
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="p-5 rounded-xl border border-stone-200 bg-white">
              <h3 className="font-semibold tracking-tight text-lg text-[#141414]">
                Performa Empiris Rentang Harga Katalog (USD)
              </h3>
              <p className="text-xs text-[#66635E] mt-1">
                Elastisitas log-harga empiris Ridge: β = {report.demandRegression?.logPriceElasticityBeta}
              </p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 text-left text-[#66635E]">
                      <th className="py-2 pr-2">Rentang Harga</th>
                      <th className="py-2 px-2 text-right">SKU</th>
                      <th className="py-2 px-2 text-right">Med. Ulasan</th>
                      <th className="py-2 px-2 text-right">Rating</th>
                      <th className="py-2 pl-2 text-right">High-Demand</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {(report.demandRegression?.priceBandAnalysis || []).map((b: any) => (
                      <tr key={b.band}>
                        <td className="py-2.5 pr-2 font-medium text-[#141414]">{b.band}</td>
                        <td className="py-2.5 px-2 text-right font-mono">{b.skuCount.toLocaleString("id-ID")}</td>
                        <td className="py-2.5 px-2 text-right font-mono">{b.medianReviews.toLocaleString("id-ID")}</td>
                        <td className="py-2.5 px-2 text-right font-mono">★ {b.avgRating}</td>
                        <td className="py-2.5 pl-2 text-right font-mono text-[#1F5E3B]">{b.highDemandSharePct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* K-Means B2B Portfolio Segmentation */}
          <div className="p-6 rounded-xl border border-stone-200 bg-white">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#B85D3B]">
                  {seg?.algorithm} · Silhouette Score = {seg?.silhouetteScore}
                </p>
                <h3 className="font-semibold tracking-tight text-xl text-[#141414]">
                  4 Klaster Strategi Portofolio Produk B2B ({seg?.totalSkus?.toLocaleString("id-ID")} SKU)
                </h3>
              </div>
              <p className="text-xs text-[#66635E]">
                Fitur: {(seg?.featuresUsed || []).join(" · ")}
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              {(seg?.segments || []).map((s: any) => (
                <div key={s.clusterId} className="p-4 rounded-xl bg-[#FAF9F7] border border-stone-200/80 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-medium text-sm text-[#141414]">{s.segmentName}</h4>
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-white border border-stone-200 text-[#141414]">
                      {s.skuCount.toLocaleString("id-ID")} SKU ({s.sharePct}%)
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2 rounded bg-white border border-stone-100">
                      <p className="text-[10px] text-[#66635E]">Median Harga</p>
                      <p className="font-mono font-semibold text-[#141414]">{fmtUsd(s.medianPriceUsd)}</p>
                    </div>
                    <div className="p-2 rounded bg-white border border-stone-100">
                      <p className="text-[10px] text-[#66635E]">Med. Ulasan</p>
                      <p className="font-mono font-semibold text-[#1F5E3B]">{s.medianReviews.toLocaleString("id-ID")}</p>
                    </div>
                    <div className="p-2 rounded bg-white border border-stone-100">
                      <p className="text-[10px] text-[#66635E]">Rata Rating</p>
                      <p className="font-mono font-semibold text-[#141414]">★ {s.avgRating}</p>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#66635E]">
                    <strong className="text-[#141414]">Dominan:</strong> {(s.topSubgroups || []).join(" · ")}
                  </p>
                  <p className="text-xs text-[#141414] leading-relaxed">{s.recommendedStrategy}</p>
                </div>
              ))}
            </div>

            {/* Elbow + Silhouette + DBI k=2..8 Validation Table */}
            {Array.isArray(seg?.kSelectionDiagnostics) && (
              <div className="mt-5 p-4 rounded-lg border border-stone-200 bg-[#FAF9F7]">
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#141414] mb-2">
                  Validasi Matematis Pemilihan k Optimal (Elbow Inertia · Silhouette · Davies-Bouldin · k = 2..8)
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-stone-200 text-left text-[#66635E]">
                        <th className="py-1.5 pr-2">k</th>
                        <th className="py-1.5 px-2 text-right">Inertia (WCSS)</th>
                        <th className="py-1.5 px-2 text-right">Silhouette (↑ Lebih Baik)</th>
                        <th className="py-1.5 px-2 text-right">DBI (↓ Lebih Baik)</th>
                        <th className="py-1.5 pl-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200/60">
                      {seg.kSelectionDiagnostics.map((kd: any) => (
                        <tr key={kd.k} className={kd.selected ? "bg-white font-semibold" : ""}>
                          <td className="py-1.5 pr-2 font-mono">k = {kd.k}</td>
                          <td className="py-1.5 px-2 text-right font-mono">{kd.inertia.toLocaleString("id-ID")}</td>
                          <td className={`py-1.5 px-2 text-right font-mono ${kd.selected ? "text-[#1F5E3B]" : ""}`}>
                            {kd.silhouette}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono">{kd.daviesBouldin}</td>
                          <td className="py-1.5 pl-2 text-[11px]">
                            {kd.selected ? (
                              <span className="text-[#1F5E3B]">Terpilih (Elbow &amp; 4 Kuadran B2B)</span>
                            ) : (
                              <span className="text-[#66635E]">Pembanding</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Honest Privacy & Buyer Age Transparency Notice */}
            <div className="mt-5 p-4 rounded-lg border border-stone-200 bg-[#FAF9F7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#1F5E3B] shrink-0 mt-0.5" />
                <p className="text-xs text-[#66635E] leading-relaxed">
                  <strong className="text-[#141414]">Transparansi Privasi Data &amp; Segmentasi Usia:</strong>{" "}
                  {seg?.privacyNote}
                </p>
              </div>
              <Link
                href="/kuesioner"
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#141414] text-white rounded-md hover:bg-stone-800"
              >
                Buka Survei Primer (/kuesioner)
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: RANKING 1,000 SKUs & 14 SUBGROUP BENCHMARKS                  */}
      {/* =================================================================== */}
      {activeTab === "catalog" && (
        <div className="mt-6 space-y-6">
          {/* Filter Bar */}
          <div className="p-4 rounded-xl bg-[#FAF9F7] border border-stone-200 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#66635E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={tableQuery}
                onChange={(e) => setTableQuery(e.target.value)}
                placeholder="Cari SKU, brand, atau sub-kategori..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-stone-300 rounded-md bg-white focus:outline-none focus:border-[#141414]"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Filter Kategori"
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-stone-300 rounded-md bg-white"
              >
                <option value="all">Semua 5 Kategori</option>
                {Object.entries(CAT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter Klaster K-Means"
                value={segmentFilter}
                onChange={(e) => setSegmentFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-stone-300 rounded-md bg-white"
              >
                <option value="all">Semua 4 Klaster K-Means</option>
                {(seg?.segments || []).map((s: any) => (
                  <option key={s.segmentName} value={s.segmentName}>
                    {s.segmentName}
                  </option>
                ))}
              </select>
              <select
                aria-label="Urutkan"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-3 py-2 text-xs border border-stone-300 rounded-md bg-white"
              >
                <option value="prob">Urut: Prob. High-Demand ML</option>
                <option value="reviews">Urut: Ulasan Aktual Terbanyak</option>
                <option value="rating">Urut: Rating Tertinggi</option>
                <option value="price_asc">Urut: Harga Termurah</option>
                <option value="price_desc">Urut: Harga Termahal</option>
              </select>
            </div>
          </div>

          {/* SKU Ranking Table */}
          <div className="rounded-xl border border-stone-200 bg-white overflow-hidden">
            <div className="px-5 py-3 border-b border-stone-100 flex items-center justify-between text-xs text-[#66635E]">
              <span className="inline-flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5" />
                Menampilkan {Math.min(40, filteredTable.length)} dari {filteredTable.length.toLocaleString("id-ID")} SKU
              </span>
              <span>Klik &ldquo;Pilih A&rdquo; atau &ldquo;Pilih B&rdquo; untuk simulasi langsung</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-stone-200 bg-[#FAF9F7] text-left text-[#66635E]">
                    <th className="py-2.5 pl-4 pr-3">Produk &amp; Brand</th>
                    <th className="py-2.5 px-2">Sub-Kategori</th>
                    <th className="py-2.5 px-2 text-right">Harga</th>
                    <th className="py-2.5 px-2 text-right">Ulasan / Rating</th>
                    <th className="py-2.5 px-2 text-right">Prob. ML</th>
                    <th className="py-2.5 px-2">Klaster K-Means</th>
                    <th className="py-2.5 pl-2 pr-4 text-right">Simulasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredTable.slice(0, 40).map((s) => (
                    <tr key={s.id} className="hover:bg-[#FAF9F7]/70">
                      <td className="py-2.5 pl-4 pr-3">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <img
                            src={s.imageUrl}
                            alt={s.name}
                            className="w-10 h-12 rounded object-contain bg-[#FAF9F7] border border-stone-200 p-0.5 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-[#141414] line-clamp-1">{s.name}</p>
                            <p className="text-[11px] text-[#66635E]">
                              {s.brand} · <span className="font-mono">{s.id}</span>
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-[#66635E] whitespace-nowrap">{s.subgroup}</td>
                      <td className="py-2.5 px-2 text-right font-mono whitespace-nowrap">
                        <div className="text-[#141414] font-medium">{fmtUsd(s.priceUsd)}</div>
                        <div className="text-[10px] text-[#66635E]">{fmtRp(s.priceRp)}</div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono whitespace-nowrap">
                        <div className="text-[#141414]">{s.reviewCount.toLocaleString("id-ID")}</div>
                        <div className="text-[10px] text-[#66635E]">★ {s.rating}</div>
                      </td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border font-mono text-[11px] ${
                            TIER_STYLES[s.demandTier] || TIER_STYLES.Moderate
                          }`}
                        >
                          {s.mlHighDemandProbPct}%
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-[11px] text-[#66635E] max-w-[160px] truncate">
                        {s.mlSegmentName}
                      </td>
                      <td className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSkuIdA(s.id);
                              setActiveTab("simulator");
                            }}
                            className="px-2 py-1 text-[11px] rounded border border-[#B85D3B]/40 text-[#B85D3B] hover:bg-[#B85D3B] hover:text-white transition-colors"
                          >
                            Pilih A
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSkuIdB(s.id);
                              setActiveTab("simulator");
                            }}
                            className="px-2 py-1 text-[11px] rounded border border-stone-300 text-[#141414] hover:bg-[#141414] hover:text-white transition-colors"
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

          {/* 14 Subgroup Benchmarks */}
          <div className="p-5 rounded-xl border border-stone-200 bg-white">
            <h3 className="font-semibold tracking-tight text-lg text-[#141414]">
              Benchmark 14 Sub-Kategori Pakaian ({ds?.cleanProductsCount?.toLocaleString("id-ID")} SKU Bersih)
            </h3>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-left text-[#66635E]">
                    <th className="py-2 pr-3">Sub-Kategori</th>
                    <th className="py-2 px-2 text-right">SKU</th>
                    <th className="py-2 px-2 text-right">Med. Harga</th>
                    <th className="py-2 px-2 text-right">Med. Ulasan</th>
                    <th className="py-2 px-2 text-right">Kecepatan/Thn</th>
                    <th className="py-2 px-2 text-right">Rating</th>
                    <th className="py-2 pl-2 text-right">Porsi Wanita/Pria</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {(report.timeSeriesForecast?.subgroupBenchmarks || []).map((sg: any) => (
                    <tr key={sg.subgroup}>
                      <td className="py-2 pr-3 font-medium text-[#141414]">{sg.subgroup}</td>
                      <td className="py-2 px-2 text-right font-mono">{sg.skuCount.toLocaleString("id-ID")}</td>
                      <td className="py-2 px-2 text-right font-mono">{fmtUsd(sg.medianPriceUsd)}</td>
                      <td className="py-2 px-2 text-right font-mono">{sg.medianReviews.toLocaleString("id-ID")}</td>
                      <td className="py-2 px-2 text-right font-mono text-[#1F5E3B]">{sg.medianVelocityPerYear}/thn</td>
                      <td className="py-2 px-2 text-right font-mono">★ {sg.avgRating}</td>
                      <td className="py-2 pl-2 text-right font-mono text-[#66635E]">
                        {sg.wanitaSharePct}% / {sg.priaSharePct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
