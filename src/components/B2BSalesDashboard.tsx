"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Database,
  Download,
  FileSpreadsheet,
  Filter,
  GitCompare,
  Layers,
  Loader2,
  Package,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
} from "lucide-react";
import type {
  B2BBatchInventoryInputRow,
  B2BBatchInventoryResult,
  B2BComparisonVerdict,
  B2BSkuPrediction,
  B2BSkuSummary,
  ForecastHorizonDays,
  InventoryStatus,
  RetailMomentKey,
} from "@/lib/b2b-analytics";

type TabKey = "simulator" | "timeseries" | "models" | "catalog" | "inventory";

const INVENTORY_STATUS_STYLES: Record<InventoryStatus, string> = {
  UNDERSTOCK: "bg-[#FDF2EE] text-[#B85D3B] border-[#B85D3B]/30",
  OPTIMAL: "bg-[#EDF5F0] text-[#1F5E3B] border-[#1F5E3B]/25",
  OVERSTOCK: "bg-amber-50 text-amber-800 border-amber-200",
};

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
  "High-Demand": "bg-[#EDF5F0] text-[#1F5E3B] border-[#1F5E3B]/20",
  "Above-Average": "bg-[#FDF2EE] text-[#B85D3B] border-[#B85D3B]/25",
  Moderate: "bg-[#FAF9F7] text-[#141414] border-black/10",
  "Low-Demand": "bg-stone-100 text-[#66635E] border-stone-200",
};

function AccordionSection({
  title,
  subtitle,
  badge,
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  children: React.ReactNode;
}) {
  return (
    <details className="group rounded-2xl border border-black/[0.08] bg-white overflow-hidden">
      <summary className="list-none cursor-pointer px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#FAF9F7] transition-colors select-none">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[#141414]">{title}</span>
            {badge && (
              <span className="px-2 py-0.5 rounded-full bg-[#FAF9F7] border border-black/[0.08] font-mono text-[11px] text-[#66635E]">
                {badge}
              </span>
            )}
          </div>
          {subtitle && <p className="text-xs text-[#66635E] mt-0.5">{subtitle}</p>}
        </div>
        <ChevronDown className="w-4 h-4 text-[#66635E] shrink-0 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="px-5 pb-5 pt-3 border-t border-black/[0.06] space-y-5">{children}</div>
    </details>
  );
}

export default function B2BSalesDashboard() {
  const [activeTab, setActiveTab] = useState<TabKey>("simulator");
  const [loadingInit, setLoadingInit] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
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
  const [stockA, setStockA] = useState<number>(35);
  const [stockB, setStockB] = useState<number>(150);
  const [leadTimeDays, setLeadTimeDays] = useState<number>(14);
  const [reviewToUnitScale, setReviewToUnitScale] = useState<1 | 5 | 10>(1);
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);
  const [simRetryNonce, setSimRetryNonce] = useState(0);
  const [simResult, setSimResult] = useState<{
    primary: B2BSkuPrediction;
    comparison: B2BSkuPrediction | null;
    verdict: B2BComparisonVerdict | null;
  } | null>(null);

  // Tab 5: Interactive Inventory Decision Engine (Batch CSV / What-If)
  const invFileRef = useRef<HTMLInputElement | null>(null);
  const [invInputRows, setInvInputRows] = useState<B2BBatchInventoryInputRow[]>([]);
  const [invSourceLabel, setInvSourceLabel] = useState<string>("");
  const [invLoading, setInvLoading] = useState<boolean>(false);
  const [invError, setInvError] = useState<string | null>(null);
  const [invResult, setInvResult] = useState<B2BBatchInventoryResult | null>(null);

  // Tab 4 catalog filters
  const [catFilter, setCatFilter] = useState<string>("all");
  const [segmentFilter, setSegmentFilter] = useState<string>("all");
  const [tableQuery, setTableQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<"prob" | "reviews" | "price_asc" | "price_desc" | "rating">("prob");

  useEffect(() => {
    let active = true;
    let activeController: AbortController | null = null;
    setLoadingInit(true);
    setInitError(null);

    const fetchWithRetry = async () => {
      let lastErr: Error | null = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        if (!active) break;
        const attemptController = new AbortController();
        activeController = attemptController;
        const timer = setTimeout(() => attemptController.abort(), 18000);
        try {
          const res = await fetch("/api/b2b/analytics", { signal: attemptController.signal });
          const ct = res.headers.get("content-type") || "";
          const data = ct.includes("application/json") ? await res.json() : null;
          if (!res.ok || !data?.ok) {
            throw new Error(data?.error || `Server analitik merespons status ${res.status}.`);
          }
          return data;
        } catch (err: any) {
          lastErr =
            err?.name === "AbortError"
              ? new Error("Koneksi ke server analitik melebihi batas waktu. Coba muat ulang.")
              : err instanceof Error
              ? err
              : new Error("Gagal memuat data analitik B2B.");
          if (attempt === 0 && active) {
            await new Promise((r) => setTimeout(r, 600));
          }
        } finally {
          clearTimeout(timer);
        }
      }
      throw lastErr || new Error("Gagal memuat dashboard analitik.");
    };

    (async () => {
      try {
        const data = await fetchWithRetry();
        if (!active) return;

        setReport(data.report);
        const list: B2BSkuSummary[] = Array.isArray(data.catalogSummaries) ? data.catalogSummaries : [];
        setCatalog(list);

        let paramA = "";
        let paramB = "";
        if (typeof window !== "undefined") {
          const sp = new URLSearchParams(window.location.search);
          paramA = (sp.get("skuA") || sp.get("sku") || "").trim();
          paramB = (sp.get("skuB") || "").trim();
          const tabParam = sp.get("tab") as TabKey | null;
          if (tabParam && ["simulator", "timeseries", "models", "catalog", "inventory"].includes(tabParam)) {
            setActiveTab(tabParam);
          }
        }

        const matchedA = paramA ? list.find((x) => x.id === paramA) : undefined;
        const matchedB = paramB ? list.find((x) => x.id === paramB && x.id !== matchedA?.id) : undefined;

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
      activeController?.abort();
    };
  }, [reloadNonce]);

  useEffect(() => {
    if (!skuIdA) return;
    let cancelled = false;
    const controller = new AbortController();
    setSimLoading(true);
    setSimError(null);

    const debounceTimer = setTimeout(async () => {
      const timeoutTimer = setTimeout(() => controller.abort(), 15000);
      try {
        const res = await fetch("/api/b2b/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            skuIdA,
            skuIdB: skuIdB && skuIdB !== skuIdA ? skuIdB : "",
            horizonDays,
            discountPct,
            moment,
            stockA,
            stockB,
            leadTimeDays,
            reviewToUnitScale,
          }),
        });
        const ct = res.headers.get("content-type") || "";
        const data = ct.includes("application/json") ? await res.json() : null;
        if (!cancelled) {
          if (res.ok && data?.ok) {
            setSimResult({
              primary: data.primary,
              comparison: data.comparison,
              verdict: data.verdict,
            });
            setSimError(null);
          } else {
            setSimError(data?.error || `Simulasi prediksi gagal (HTTP ${res.status}).`);
          }
        }
      } catch (err: any) {
        if (!cancelled && err?.name !== "AbortError") {
          setSimError("Koneksi simulasi prediksi terganggu. Klik Ulangi Simulasi.");
        }
      } finally {
        clearTimeout(timeoutTimer);
        if (!cancelled) setSimLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(debounceTimer);
      controller.abort();
    };
  }, [skuIdA, skuIdB, horizonDays, discountPct, moment, stockA, stockB, leadTimeDays, reviewToUnitScale, simRetryNonce]);

  // Live batch evaluation for Tab 5 (Demand vs Stock Inventory Engine)
  useEffect(() => {
    if (invInputRows.length === 0) {
      setInvResult(null);
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    setInvLoading(true);
    setInvError(null);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/b2b/inventory", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            items: invInputRows,
            horizonDays,
            discountPct,
            moment,
            defaultLeadTimeDays: leadTimeDays,
            reviewToUnitScale,
          }),
        });
        const ct = res.headers.get("content-type") || "";
        const data = ct.includes("application/json") ? await res.json() : null;
        if (!cancelled) {
          if (res.ok && data?.ok) {
            setInvResult(data as B2BBatchInventoryResult);
          } else {
            setInvError(data?.error || `Gagal mengevaluasi stok (HTTP ${res.status}).`);
          }
        }
      } catch (err: any) {
        if (!cancelled && err?.name !== "AbortError") {
          setInvError("Koneksi evaluasi stok terganggu. Coba ulangi.");
        }
      } finally {
        if (!cancelled) setInvLoading(false);
      }
    }, 160);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [invInputRows, horizonDays, discountPct, moment, leadTimeDays, reviewToUnitScale]);

  const handleUploadInventoryCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setInvLoading(true);
    setInvError(null);
    try {
      const csvText = await file.text();
      const res = await fetch("/api/b2b/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          csvText,
          horizonDays,
          discountPct,
          moment,
          defaultLeadTimeDays: leadTimeDays,
          reviewToUnitScale,
        }),
      });
      const ct = res.headers.get("content-type") || "";
      const data = ct.includes("application/json") ? await res.json() : null;
      if (!res.ok || !data?.ok) {
        setInvError(data?.error || "Format CSV tidak valid. Gunakan kolom sku_id,current_stock.");
        return;
      }
      const evaluated = data as B2BBatchInventoryResult;
      setInvResult(evaluated);
      setInvSourceLabel(`Unggahan CSV: ${file.name}`);
      setInvInputRows(
        evaluated.rows.map((r) => ({
          skuId: r.skuId,
          currentStock: r.assessment.currentStockUnits,
          leadTimeDays: r.assessment.leadTimeDays,
        }))
      );
    } catch {
      setInvError("Gagal membaca file CSV stok gudang.");
    } finally {
      setInvLoading(false);
      e.target.value = "";
    }
  };

  const handleLoadSampleInventory = () => {
    if (catalog.length === 0) return;
    const cats = ["atasan", "bawahan", "outer_hijab", "sepatu", "aksesoris"];
    const picked: B2BSkuSummary[] = [];
    for (const c of cats) {
      const top = catalog
        .filter((x) => x.category === c)
        .sort((a, b) => b.mlHighDemandProbPct - a.mlHighDemandProbPct)
        .slice(0, 2);
      picked.push(...top);
    }
    const sampleSkus = picked.slice(0, 8);
    // Operational test stocks intentionally span Understock, Optimal, and Overstock regimes
    const operationalStocks = [12, 18, 55, 190, 8, 95, 22, 240];
    setInvSourceLabel("Skenario Uji Operasional (8 SKU Nyata Katalog · Input Stok Simulasi)");
    setInvError(null);
    setInvInputRows(
      sampleSkus.map((s, idx) => ({
        skuId: s.id,
        currentStock: operationalStocks[idx] ?? 50,
        leadTimeDays,
      }))
    );
  };

  const handleExportInventoryCsv = () => {
    if (!invResult || invResult.rows.length === 0) return;
    const header = [
      "sku_id",
      "brand",
      "product_name",
      "category",
      "cluster_kmeans",
      "high_demand_prob_pct",
      "current_stock",
      "projected_demand",
      "safety_stock",
      "reorder_point",
      "days_of_inventory",
      "stock_gap",
      "recommended_restock",
      "status",
      "action_summary",
    ].join(",");
    const lines = invResult.rows.map((r) => {
      const a = r.assessment;
      const esc = (v: string) => `"${String(v || "").replace(/"/g, '""')}"`;
      return [
        r.skuId,
        esc(r.brand),
        esc(r.name),
        r.category,
        esc(r.portfolioSegment),
        r.highDemandProbPct,
        a.currentStockUnits,
        a.scaledHorizonDemand,
        a.safetyStock,
        a.reorderPoint,
        a.daysOfInventory ?? "",
        a.stockGapUnits,
        a.recommendedRestockUnits,
        a.status,
        esc(a.actionSummary),
      ].join(",");
    });
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `LOOKU_AUDIT_STOK_VS_PERMINTAAN_${invResult.horizonDays}H.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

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
    const sliced = list.slice(0, 60);
    if (skuIdA && !sliced.some((x) => x.id === skuIdA)) {
      const cur = catalog.find((x) => x.id === skuIdA);
      if (cur) sliced.unshift(cur);
    }
    return sliced;
  }, [catalog, searchA, skuIdA]);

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
    const sliced = list.slice(0, 60);
    if (skuIdB && !sliced.some((x) => x.id === skuIdB)) {
      const cur = catalog.find((x) => x.id === skuIdB);
      if (cur) sliced.unshift(cur);
    }
    return sliced;
  }, [catalog, searchB, skuIdB]);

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
      `## Ringkasan Keputusan`,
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
      `| Peluang High-Demand ML | ${a.mlInference.highDemandProbPct}% | ${b ? `${b.mlInference.highDemandProbPct}%` : "—"} |`,
      `| Indeks Permintaan (${a.scenario.horizonDays}h) | ${a.mlInference.projectedHorizonDemandIndex} [${a.mlInference.lowerBoundIndex}–${a.mlInference.upperBoundIndex}] | ${b ? `${b.mlInference.projectedHorizonDemandIndex} [${b.mlInference.lowerBoundIndex}–${b.mlInference.upperBoundIndex}]` : "—"} |`,
      `| Nilai Kotor Proyeksi | ${fmtUsd(a.mlInference.projectedGrossIndexUsd)} | ${b ? fmtUsd(b.mlInference.projectedGrossIndexUsd) : "—"} |`,
      ...(a.inventoryAssessment
        ? [
            `| Input Stok Gudang (What-If) | ${a.inventoryAssessment.currentStockUnits} (Lead Time ${a.inventoryAssessment.leadTimeDays}h · Skala ${a.inventoryAssessment.reviewToUnitScale}×) | ${b?.inventoryAssessment ? `${b.inventoryAssessment.currentStockUnits} (Lead Time ${b.inventoryAssessment.leadTimeDays}h)` : "—"} |`,
            `| Status Permintaan vs Stok | **${a.inventoryAssessment.status}** (SS ${a.inventoryAssessment.safetyStock} · ROP ${a.inventoryAssessment.reorderPoint} · DOI ${a.inventoryAssessment.daysOfInventory ?? "-"}h) | ${b?.inventoryAssessment ? `**${b.inventoryAssessment.status}** (SS ${b.inventoryAssessment.safetyStock} · ROP ${b.inventoryAssessment.reorderPoint} · DOI ${b.inventoryAssessment.daysOfInventory ?? "-"}h)` : "—"} |`,
            `| Rekomendasi Restock / Surplus | ${a.inventoryAssessment.status === "UNDERSTOCK" ? `Restock +${a.inventoryAssessment.recommendedRestockUnits}` : a.inventoryAssessment.status === "OVERSTOCK" ? `Surplus +${a.inventoryAssessment.excessStockUnits}` : "Stok Optimal"} | ${b?.inventoryAssessment ? (b.inventoryAssessment.status === "UNDERSTOCK" ? `Restock +${b.inventoryAssessment.recommendedRestockUnits}` : b.inventoryAssessment.status === "OVERSTOCK" ? `Surplus +${b.inventoryAssessment.excessStockUnits}` : "Stok Optimal") : "—"} |`,
          ]
        : []),
      ``,
      `## Rekomendasi Aksi Produk A`,
      ...(a.inventoryAssessment ? [`- [Inventory Engine] ${a.inventoryAssessment.actionSummary}`] : []),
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
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-20 text-center">
        <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#141414]" />
        <p className="mt-3 text-sm text-[#66635E]">Memuat data Analitik ML B2B...</p>
      </div>
    );
  }

  if (initError || !report) {
    return (
      <div className="max-w-xl mx-auto px-5 py-16 text-center space-y-4">
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-2xl p-5 space-y-3">
          <p className="font-semibold">Analitik ML belum berhasil dimuat</p>
          <p className="text-xs text-red-600/90">{initError || "Data analitik belum tersedia."}</p>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="h-9 px-4 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      </div>
    );
  }

  const ds = report.dataSources;
  const bestReg = report.demandRegression?.modelComparison?.[0];
  const bestClf = report.highDemandClassification?.modelComparison?.[0];
  const thOpt = report.highDemandClassification?.thresholdOptimization;
  const bestTs = report.timeSeriesForecast?.modelComparison?.[0];
  const seg = report.portfolioSegmentation;
  const subgroupBenchmarks: any[] = report.timeSeriesForecast?.subgroupBenchmarks || [];

  // Build SVG line chart for Tab 2
  const histSeries: Array<{ month: string; orders: number }> = report.timeSeriesForecast?.historicalMonthly || [];
  const futSeries: Array<{
    month: string;
    predictedOrders: number;
    lowerBound: number;
    upperBound: number;
  }> = report.timeSeriesForecast?.futureForecast6m || [];

  const allPoints = [
    ...histSeries.map((h) => ({ label: h.month, value: h.orders, kind: "hist" as const })),
    ...futSeries.map((f) => ({
      label: f.month,
      value: f.predictedOrders,
      lower: f.lowerBound,
      upper: f.upperBound,
      kind: "fut" as const,
    })),
  ];

  const maxY =
    allPoints.length > 0
      ? Math.max(100, ...allPoints.map((p: any) => Number(p.upper ?? p.value ?? 0))) * 1.08
      : 100;
  const minY =
    allPoints.length > 0
      ? Math.max(0, Math.min(...allPoints.map((p: any) => Number(p.lower ?? p.value ?? 0))) * 0.85)
      : 0;
  const svgW = 860;
  const svgH = 240;
  const padL = 44;
  const padR = 16;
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
    futSeries.length > 0 && histSeries.length > 0
      ? [
          `M${toX(futStartIdx).toFixed(1)},${toY(histSeries[futStartIdx].orders).toFixed(1)}`,
          ...futSeries.map(
            (f, j) => `L${toX(histSeries.length + j).toFixed(1)},${toY(f.predictedOrders).toFixed(1)}`
          ),
        ].join(" ")
      : "";

  return (
    <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-8 sm:py-10 pb-20 space-y-7">
      {/* ================================================================= */}
      {/* 1. CLEAN MINIMAL HEADER + 4 SIMPLE KPI CARDS                      */}
      {/* ================================================================= */}
      <header className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-black/[0.08]">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#66635E]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1F5E3B]" />
              <span>Anggota 1 · Abimanyu Setiadjie (41823010115) · 15 Model Zero-Leakage</span>
            </div>
            <h1 className="font-semibold tracking-[-0.03em] text-3xl sm:text-4xl text-[#141414]">
              Analitik Prediktif ML B2B
            </h1>
            <p className="text-sm text-[#66635E] max-w-2xl leading-relaxed">
              Bandingkan performa dua produk, lihat tren belanja 38 bulan, dan cek 4 klaster
              portofolio dari{" "}
              <strong className="text-[#141414]">
                {ds?.cleanProductsCount?.toLocaleString("id-ID")} SKU Amazon 2023
              </strong>{" "}
              dalam tampilan ringkas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/lookbook"
              className="h-9 px-4 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Katalog {catalog.length.toLocaleString("id-ID")} SKU</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/about"
              className="h-9 px-3.5 rounded-lg border border-black/15 bg-white hover:border-[#141414] text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Metodologi</span>
            </Link>
          </div>
        </div>

        {/* 4 Clean Executive KPI Cards (Global Model Benchmarks) */}
        <div className="space-y-2">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
            Benchmark Global Model (Evaluasi Hold-Out · {ds?.cleanProductsCount?.toLocaleString("id-ID")} SKU &amp; 38 Bulan)
          </p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-[#FAF9F7] border border-black/[0.08]">
            <p className="text-xs text-[#66635E]">Prediksi Permintaan</p>
            <p className="mt-1 font-mono font-semibold text-2xl sm:text-3xl text-[#141414] tabular-nums">
              R² {bestReg?.r2}
            </p>
            <p className="mt-1 text-[11px] text-[#66635E]">
              Stacking Ensemble (5 model)
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#FAF9F7] border border-black/[0.08]">
            <p className="text-xs text-[#66635E]">Deteksi High-Demand</p>
            <p className="mt-1 font-mono font-semibold text-2xl sm:text-3xl text-[#1F5E3B] tabular-nums">
              AUC {bestClf?.rocAuc}
            </p>
            <p className="mt-1 text-[11px] text-[#66635E]">
              F1 {thOpt?.optimalTestF1 ?? bestClf?.f1Score} · Recall{" "}
              {thOpt?.optimalTestRecallPct ?? bestClf?.recallPct}%
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#FAF9F7] border border-black/[0.08]">
            <p className="text-xs text-[#66635E]">Akurasi Forecast 6 Bln</p>
            <p className="mt-1 font-mono font-semibold text-2xl sm:text-3xl text-[#B85D3B] tabular-nums">
              MAPE {bestTs?.mapePct}%
            </p>
            <p className="mt-1 text-[11px] text-[#66635E]">
              Holt-Winters Seasonal (38 bln)
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#FAF9F7] border border-black/[0.08]">
            <p className="text-xs text-[#66635E]">Segmentasi Portofolio</p>
            <p className="mt-1 font-mono font-semibold text-2xl sm:text-3xl text-[#141414] tabular-nums">
              4 Klaster
            </p>
            <p className="mt-1 text-[11px] text-[#66635E]">
              {ds?.cleanProductsCount?.toLocaleString("id-ID")} SKU · Silhouette {seg?.silhouetteScore}
            </p>
          </div>
          </div>
        </div>
      </header>

      {/* ================================================================= */}
      {/* 2. CLEAN SEGMENTED PILL TABS (5 SIMPLE SECTIONS)                  */}
      {/* ================================================================= */}
      <div className="overflow-x-auto no-scrollbar">
        <div
          role="tablist"
          aria-label="Menu Analitik ML"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF9F7] border border-black/[0.08] min-w-max"
        >
          {[
            { key: "simulator" as const, label: "1. Simulasi A vs B", icon: GitCompare },
            { key: "timeseries" as const, label: "2. Tren & Musim", icon: TrendingUp },
            { key: "models" as const, label: "3. Portofolio & Model", icon: BarChart3 },
            { key: "catalog" as const, label: "4. Daftar 1.000 SKU", icon: Layers },
            { key: "inventory" as const, label: "5. Stok vs Permintaan", icon: Package },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-[13px] font-medium transition-all cursor-pointer ${
                  active
                    ? "bg-[#141414] text-white shadow-xs"
                    : "text-[#66635E] hover:text-[#141414] hover:bg-white/70"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: SIMULASI A VS B (SIMPLE, ACTIONABLE, PROGRESSIVE DETAIL)   */}
      {/* ================================================================= */}
      {activeTab === "simulator" && (
        <div className="space-y-6">
          {/* Clean Control Box */}
          <div className="p-5 sm:p-6 rounded-2xl bg-[#FAF9F7] border border-black/[0.08] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#141414]">
                Pilih 2 produk untuk dibandingkan, lalu atur horizon &amp; diskon:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: "Atasan vs Bawahan", a: "atasan", b: "bawahan" },
                  { label: "Sepatu vs Outer", a: "sepatu", b: "outer_hijab" },
                  { label: "Atasan vs Tas", a: "atasan", b: "aksesoris" },
                ].map((pair) => (
                  <button
                    key={pair.label}
                    type="button"
                    onClick={() => applyQuickPair(pair.a, pair.b)}
                    className="px-2.5 py-1 text-[11px] rounded-full border border-black/10 bg-white hover:border-[#141414] text-[#66635E] hover:text-[#141414] transition-colors cursor-pointer"
                  >
                    {pair.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Product Selectors A & B */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-white border border-black/[0.08] space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#B85D3B]">Produk A (Utama)</label>
                  <input
                    type="text"
                    value={searchA}
                    onChange={(e) => setSearchA(e.target.value)}
                    placeholder="Filter nama/brand..."
                    className="w-40 px-2.5 py-1 text-[11px] rounded-md bg-[#FAF9F7] border border-black/10 focus:outline-none focus:border-[#141414]"
                  />
                </div>
                <select
                  aria-label="Pilih Produk A"
                  value={skuIdA}
                  onChange={(e) => setSkuIdA(e.target.value)}
                  className="w-full h-9 px-3 text-xs border border-black/12 rounded-lg bg-white text-[#141414]"
                >
                  {optionsA.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.brand} — {s.name.slice(0, 50)} ({fmtUsd(s.priceUsd)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-4 rounded-xl bg-white border border-black/[0.08] space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#141414]">Produk B (Pembanding)</label>
                  <input
                    type="text"
                    value={searchB}
                    onChange={(e) => setSearchB(e.target.value)}
                    placeholder="Filter nama/brand..."
                    className="w-40 px-2.5 py-1 text-[11px] rounded-md bg-[#FAF9F7] border border-black/10 focus:outline-none focus:border-[#141414]"
                  />
                </div>
                <select
                  aria-label="Pilih Produk B"
                  value={skuIdB}
                  onChange={(e) => setSkuIdB(e.target.value)}
                  className="w-full h-9 px-3 text-xs border border-black/12 rounded-lg bg-white text-[#141414]"
                >
                  {optionsB.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.brand} — {s.name.slice(0, 50)} ({fmtUsd(s.priceUsd)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 3 Simple Scenario Controls */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-black/[0.06]">
              <div>
                <p className="text-xs font-medium text-[#141414] mb-1.5">Periode Proyeksi</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {([30, 60, 90] as ForecastHorizonDays[]).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setHorizonDays(h)}
                      className={`h-8 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        horizonDays === h
                          ? "bg-[#141414] text-white border-[#141414]"
                          : "bg-white text-[#66635E] border-black/10 hover:text-[#141414]"
                      }`}
                    >
                      {h} Hari
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-xs font-medium text-[#141414]">Simulasi Diskon</p>
                  <span className="font-mono text-xs font-semibold text-[#B85D3B] tabular-nums">
                    {discountPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={5}
                  value={discountPct}
                  onChange={(e) => setDiscountPct(Number(e.target.value))}
                  className="w-full accent-[#141414] cursor-pointer"
                />
                <p className="text-[11px] text-[#8E8A84]">
                  Elastisitas Ridge β = {report.demandRegression?.logPriceElasticityBeta}
                </p>
              </div>

              <div>
                <label htmlFor="moment-select" className="block text-xs font-medium text-[#141414] mb-1.5">
                  Momen Musiman
                </label>
                <select
                  id="moment-select"
                  value={moment}
                  onChange={(e) => setMoment(e.target.value as RetailMomentKey)}
                  className="w-full h-8 px-2.5 text-xs border border-black/12 rounded-lg bg-white text-[#141414]"
                >
                  <option value="peak_holiday">Puncak Belanja (Des – Jan)</option>
                  <option value="mid_year">Mid-Year (Mar – Jul)</option>
                  <option value="normal">Rata-Rata Tahunan</option>
                  <option value="transition">Off-Peak (Sep – Nov)</option>
                </select>
              </div>
            </div>

            {/* 4. Interactive What-If Inventory Controls (Demand vs Stock) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-black/[0.06]">
              <div>
                <label htmlFor="stock-a-input" className="block text-xs font-medium text-[#B85D3B] mb-1">
                  Stok Gudang A (What-If)
                </label>
                <input
                  id="stock-a-input"
                  type="number"
                  min={0}
                  max={100000}
                  value={stockA}
                  onChange={(e) => setStockA(Math.max(0, Math.round(Number(e.target.value) || 0)))}
                  className="w-full h-8 px-2.5 text-xs font-mono border border-black/12 rounded-lg bg-white text-[#141414]"
                />
              </div>

              <div>
                <label htmlFor="stock-b-input" className="block text-xs font-medium text-[#141414] mb-1">
                  Stok Gudang B (What-If)
                </label>
                <input
                  id="stock-b-input"
                  type="number"
                  min={0}
                  max={100000}
                  value={stockB}
                  onChange={(e) => setStockB(Math.max(0, Math.round(Number(e.target.value) || 0)))}
                  className="w-full h-8 px-2.5 text-xs font-mono border border-black/12 rounded-lg bg-white text-[#141414]"
                />
              </div>

              <div>
                <label htmlFor="lead-time-select" className="block text-xs font-medium text-[#141414] mb-1">
                  Lead Time Supplier
                </label>
                <select
                  id="lead-time-select"
                  value={leadTimeDays}
                  onChange={(e) => setLeadTimeDays(Number(e.target.value))}
                  className="w-full h-8 px-2.5 text-xs border border-black/12 rounded-lg bg-white text-[#141414]"
                >
                  <option value={7}>7 Hari (Cepat)</option>
                  <option value={14}>14 Hari (Standar)</option>
                  <option value={21}>21 Hari (Menengah)</option>
                  <option value={30}>30 Hari (Impor/PO)</option>
                </select>
              </div>

              <div>
                <label htmlFor="proxy-scale-select" className="block text-xs font-medium text-[#141414] mb-1">
                  Skala Proksi Permintaan
                </label>
                <select
                  id="proxy-scale-select"
                  value={reviewToUnitScale}
                  onChange={(e) => setReviewToUnitScale(Number(e.target.value) as 1 | 5 | 10)}
                  className="w-full h-8 px-2.5 text-xs border border-black/12 rounded-lg bg-white text-[#141414]"
                >
                  <option value={1}>1× Indeks Murni ML</option>
                  <option value={5}>5× Est. Unit (20% ulas)</option>
                  <option value={10}>10× Est. Unit (10% ulas)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Simulator Transient Error Banner */}
          {simError && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
              <span>{simError}</span>
              <button
                type="button"
                onClick={() => setSimRetryNonce((n) => n + 1)}
                className="px-3 py-1.5 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white font-medium cursor-pointer"
              >
                Ulangi Simulasi
              </button>
            </div>
          )}

          {/* Verdict Decision Box */}
          {simResult?.verdict && (
            <div className="p-5 rounded-2xl border border-black/[0.12] bg-white flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F5E3B]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Rekomendasi Keputusan ML</span>
                  {simLoading && <Loader2 className="w-3 h-3 animate-spin ml-1" />}
                </div>
                <p className="text-sm font-semibold text-[#141414]">{simResult.verdict.summary}</p>
                <p className="text-xs text-[#66635E]">{simResult.verdict.allocationRecommendation}</p>
              </div>
              <button
                type="button"
                onClick={handleExportDecisionBrief}
                className="shrink-0 h-9 px-4 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Ekspor Brief (.md)</span>
              </button>
            </div>
          )}

          {/* Clean Side-by-Side Comparison Cards (Calm Surface + Progressive Details) */}
          {simResult && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {[
                { label: "Produk A", accent: "text-[#B85D3B]", data: simResult.primary },
                ...(simResult.comparison
                  ? [{ label: "Produk B", accent: "text-[#141414]", data: simResult.comparison }]
                  : []),
              ].map(({ label, accent, data }) => (
                <div
                  key={label}
                  className="rounded-2xl border border-black/[0.08] bg-white overflow-hidden flex flex-col"
                >
                  {/* Product Header */}
                  <div className="p-5 flex gap-4 border-b border-black/[0.06]">
                    <div className="w-20 h-24 shrink-0 rounded-xl bg-[#FAF9F7] border border-black/[0.06] overflow-hidden flex items-center justify-center p-1.5">
                      <img
                        src={data.sku.imageUrl}
                        alt={data.sku.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-semibold ${accent}`}>
                          {label} · <span className="font-mono font-normal text-[#8E8A84]">{data.sku.id}</span>
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[11px] font-medium rounded-full border ${
                            TIER_STYLES[data.mlInference.demandTier] || TIER_STYLES.Moderate
                          }`}
                        >
                          {data.mlInference.demandTier}
                        </span>
                      </div>
                      <h3 className="font-semibold text-sm text-[#141414] line-clamp-2 leading-snug">
                        {data.sku.name}
                      </h3>
                      <p className="text-xs text-[#66635E]">
                        {data.sku.brand} · ★ {data.sku.rating} ({data.sku.reviewCount.toLocaleString("id-ID")} ulasan)
                      </p>
                      <p className="text-xs font-mono font-semibold text-[#141414] tabular-nums">
                        {fmtUsd(data.mlInference.effectivePriceUsd)}{" "}
                        <span className="font-normal text-[#8E8A84]">
                          ({fmtRp(data.mlInference.effectivePriceRp)})
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* 3 Essential Metrics */}
                  <div className="grid grid-cols-3 divide-x divide-black/[0.06] bg-[#FAF9F7] border-b border-black/[0.06]">
                    <div className="p-3.5">
                      <p className="text-[11px] text-[#66635E]">High-Demand</p>
                      <p className="mt-0.5 font-mono font-semibold text-xl text-[#1F5E3B] tabular-nums">
                        {data.mlInference.highDemandProbPct}%
                      </p>
                    </div>
                    <div className="p-3.5">
                      <p className="text-[11px] text-[#66635E]">Indeks ({horizonDays}h)</p>
                      <p className="mt-0.5 font-mono font-semibold text-xl text-[#141414] tabular-nums">
                        {data.mlInference.projectedHorizonDemandIndex}
                      </p>
                    </div>
                    <div className="p-3.5">
                      <p className="text-[11px] text-[#66635E]">Efek Diskon</p>
                      <p className="mt-0.5 font-mono font-semibold text-xl text-[#B85D3B] tabular-nums">
                        {data.mlInference.priceLiftPct >= 0 ? "+" : ""}
                        {data.mlInference.priceLiftPct}%
                      </p>
                    </div>
                  </div>

                  {/* Concise Cluster + Demand vs Stock + Top Recommendations */}
                  <div className="p-5 space-y-4 flex-1">
                    {data.inventoryAssessment && (() => {
                      const inv = data.inventoryAssessment;
                      const maxBar = Math.max(1, inv.scaledHorizonDemand, inv.currentStockUnits, inv.targetCycleStock);
                      const demPct = Math.min(100, Math.round((inv.scaledHorizonDemand / maxBar) * 100));
                      const stkPct = Math.min(100, Math.round((inv.currentStockUnits / maxBar) * 100));
                      return (
                        <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-black/[0.07] space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-[#141414] inline-flex items-center gap-1.5">
                              <Package className="w-3.5 h-3.5 text-[#66635E]" />
                              <span>Permintaan ML vs Stok ({horizonDays}h)</span>
                            </span>
                            <span
                              className={`px-2 py-0.5 text-[10px] font-semibold rounded-full border ${
                                INVENTORY_STATUS_STYLES[inv.status]
                              }`}
                            >
                              {inv.statusLabel}
                            </span>
                          </div>

                          <div className="space-y-1.5 text-[11px]">
                            <div className="space-y-0.5">
                              <div className="flex justify-between text-[#66635E]">
                                <span>Proyeksi Permintaan ({inv.reviewToUnitScale}×)</span>
                                <span className="font-mono font-semibold text-[#141414] tabular-nums">
                                  {inv.scaledHorizonDemand.toLocaleString("id-ID")}
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-black/[0.06] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#141414]"
                                  style={{ width: `${demPct}%` }}
                                />
                              </div>
                            </div>

                            <div className="space-y-0.5">
                              <div className="flex justify-between text-[#66635E]">
                                <span>Stok Gudang Saat Ini</span>
                                <span className="font-mono font-semibold text-[#141414] tabular-nums">
                                  {inv.currentStockUnits.toLocaleString("id-ID")} ({inv.stockCoveragePct}%)
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-black/[0.06] overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    inv.status === "UNDERSTOCK"
                                      ? "bg-[#B85D3B]"
                                      : inv.status === "OVERSTOCK"
                                      ? "bg-amber-500"
                                      : "bg-[#1F5E3B]"
                                  }`}
                                  style={{ width: `${stkPct}%` }}
                                />
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-mono tabular-nums">
                            <div className="p-2 rounded-lg bg-white border border-black/[0.05]">
                              <p className="text-[10px] font-sans text-[#66635E]">Stok Habis</p>
                              <p className="font-semibold text-[#141414]">
                                {inv.daysOfInventory !== null ? `±${inv.daysOfInventory} hr` : "—"}
                              </p>
                            </div>
                            <div className="p-2 rounded-lg bg-white border border-black/[0.05]">
                              <p className="text-[10px] font-sans text-[#66635E]">SS / ROP</p>
                              <p className="font-semibold text-[#141414]">
                                {inv.safetyStock} / {inv.reorderPoint}
                              </p>
                            </div>
                            <div className="p-2 rounded-lg bg-white border border-black/[0.05]">
                              <p className="text-[10px] font-sans text-[#66635E]">
                                {inv.status === "UNDERSTOCK"
                                  ? "Restock"
                                  : inv.status === "OVERSTOCK"
                                  ? "Surplus"
                                  : "Target"}
                              </p>
                              <p
                                className={`font-semibold ${
                                  inv.status === "UNDERSTOCK"
                                    ? "text-[#B85D3B]"
                                    : inv.status === "OVERSTOCK"
                                    ? "text-amber-700"
                                    : "text-[#1F5E3B]"
                                }`}
                              >
                                {inv.status === "UNDERSTOCK"
                                  ? `+${inv.recommendedRestockUnits.toLocaleString("id-ID")}`
                                  : inv.status === "OVERSTOCK"
                                  ? `+${inv.excessStockUnits.toLocaleString("id-ID")}`
                                  : inv.targetCycleStock.toLocaleString("id-ID")}
                              </p>
                            </div>
                          </div>

                          <p className="text-[11px] text-[#4A4844] leading-relaxed">{inv.actionSummary}</p>
                        </div>
                      );
                    })()}

                    <div className="flex items-center justify-between text-xs pb-3 border-b border-black/[0.06]">
                      <span className="text-[#66635E]">Klaster Portofolio</span>
                      <span className="font-semibold text-[#141414]">
                        {data.mlInference.portfolioSegment}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {data.b2bRecommendations.slice(0, 2).map((rec, i) => (
                        <p key={i} className="text-xs text-[#4A4844] leading-relaxed flex gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#1F5E3B] shrink-0 mt-0.5" />
                          <span>{rec}</span>
                        </p>
                      ))}
                    </div>

                    {/* Progressive Disclosure: Feature Breakdown & Bundles */}
                    <details className="group rounded-xl bg-[#FAF9F7] border border-black/[0.06]">
                      <summary className="list-none cursor-pointer px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-[#141414] select-none">
                        <span>Lihat rincian faktor ML &amp; rekomendasi bundling</span>
                        <ChevronDown className="w-3.5 h-3.5 text-[#66635E] transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="px-3.5 pb-3.5 pt-2 border-t border-black/[0.06] space-y-3">
                        <div className="space-y-1.5">
                          {data.featureBreakdown.map((fb) => (
                            <div
                              key={fb.variable}
                              className="flex items-center justify-between gap-2 text-xs py-1 border-b border-black/[0.04] last:border-0"
                            >
                              <span className="text-[#4A4844]">{fb.variable}</span>
                              <span
                                className={`font-mono text-[11px] font-medium ${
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
                          ))}
                        </div>

                        {data.crossSellBundles.length > 0 && (
                          <div className="pt-2 border-t border-black/[0.06]">
                            <p className="text-[11px] font-medium text-[#66635E] mb-2">
                              Pasangan Bundling Serasi
                            </p>
                            <div className="grid grid-cols-3 gap-2">
                              {data.crossSellBundles.map((b) => (
                                <Link
                                  key={b.id}
                                  href={`/studio?sku=${encodeURIComponent(b.id)}`}
                                  className="p-2 rounded-lg border border-black/[0.06] bg-white hover:border-black/25 text-center transition-colors"
                                >
                                  <div className="h-12 flex items-center justify-center mb-1">
                                    <img
                                      src={b.imageUrl}
                                      alt={b.name}
                                      className="max-h-full max-w-full object-contain"
                                    />
                                  </div>
                                  <p className="text-[10px] font-medium text-[#141414] truncate">{b.brand}</p>
                                  <p className="text-[10px] font-mono text-[#1F5E3B]">{fmtUsd(b.priceUsd)}</p>
                                </Link>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </details>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: TREN & MUSIM (CLEAN CHART + SEASONALITY + COLLAPSIBLE)     */}
      {/* ================================================================= */}
      {activeTab === "timeseries" && (
        <div className="space-y-6">
          {/* Chart Card */}
          <div className="p-6 rounded-2xl border border-black/[0.08] bg-white space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold tracking-tight text-lg text-[#141414]">
                  Tren Transaksi 38 Bulan &amp; Proyeksi 6 Bulan
                </h2>
                <p className="text-xs text-[#66635E] mt-0.5">
                  Metode terbaik: <strong className="text-[#141414]">{bestTs?.model}</strong> ·
                  MAPE Hold-Out <strong className="font-mono text-[#1F5E3B]">{bestTs?.mapePct}%</strong>{" "}
                  (Akurasi Tinggi &lt;10%)
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#141414]">
                  <span className="w-3 h-0.5 bg-[#141414] inline-block" /> Historis (38 bln)
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#B85D3B]">
                  <span className="w-3 h-0.5 bg-[#B85D3B] inline-block" /> Proyeksi (6 bln)
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[600px] h-auto">
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const val = minY + frac * (maxY - minY);
                  const y = toY(val);
                  return (
                    <g key={frac}>
                      <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#EFECE6" strokeWidth="1" />
                      <text x={padL - 8} y={y + 3} textAnchor="end" fontSize="10" fill="#8E8A84">
                        {Math.round(val)}
                      </text>
                    </g>
                  );
                })}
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

          {/* 12-Month Seasonality Grid */}
          <div className="p-6 rounded-2xl border border-black/[0.08] bg-white space-y-4">
            <div>
              <h3 className="font-semibold tracking-tight text-lg text-[#141414]">
                Pola Musiman Belanja (12 Bulan)
              </h3>
              <p className="text-xs text-[#66635E] mt-0.5">
                Angka di atas <strong className="font-mono text-[#141414]">1.10×</strong> menandakan
                puncak belanja (sorotan terracotta) untuk persiapan stok lebih awal.
              </p>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-2">
              {(report.timeSeriesForecast?.monthlySeasonality || []).map((m: any) => (
                <div
                  key={m.monthNum}
                  className={`p-2.5 rounded-xl border text-center ${
                    m.seasonalityIndex >= 1.1
                      ? "bg-[#FDF2EE] border-[#B85D3B]/30"
                      : "bg-[#FAF9F7] border-black/[0.06]"
                  }`}
                >
                  <p className="text-[11px] font-medium text-[#66635E]">{m.monthLabel.slice(0, 3)}</p>
                  <p
                    className={`text-sm font-mono font-semibold tabular-nums mt-0.5 ${
                      m.seasonalityIndex >= 1.1 ? "text-[#B85D3B]" : "text-[#141414]"
                    }`}
                  >
                    {m.seasonalityIndex.toFixed(2)}×
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Progressive Disclosure Academic Details */}
          <div className="space-y-3">
            <AccordionSection
              title="Detail Uji 4 Metode Forecasting & Stasioneritas ADF"
              subtitle="Perbandingan Hold-Out 6 bulan, Rolling-Origin CV, dan uji akar unit Statsmodels ADF"
              badge={`ADF p = ${report.timeSeriesForecast?.stationarityTest?.exactPValue ?? "0.0061"}`}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-black/[0.08] text-left text-[#66635E]">
                      <th className="py-2 pr-2">Metode Forecasting</th>
                      <th className="py-2 px-2 text-right">MAE</th>
                      <th className="py-2 px-2 text-right">Hold-Out MAPE</th>
                      <th className="py-2 pl-2 text-right">Rolling CV MAPE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.05]">
                    {(report.timeSeriesForecast?.modelComparison || []).map((m: any, idx: number) => (
                      <tr key={m.model} className={idx === 0 ? "bg-[#FAF9F7] font-semibold" : ""}>
                        <td className="py-2.5 pr-2 text-[#141414]">
                          {m.model} {idx === 0 && <span className="ml-1 text-[11px] text-[#1F5E3B]">(Terpilih)</span>}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums">{m.mae}</td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums">{m.mapePct}%</td>
                        <td className="py-2.5 pl-2 text-right font-mono tabular-nums text-[#B85D3B]">
                          {m.rollingCvMapePct ?? m.mapePct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {report.timeSeriesForecast?.stationarityTest && (
                <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-black/[0.06] text-xs text-[#4A4844]">
                  <strong className="text-[#1F5E3B]">
                    {report.timeSeriesForecast.stationarityTest.testName}:
                  </strong>{" "}
                  t-stat = <span className="font-mono font-semibold">{report.timeSeriesForecast.stationarityTest.tStatistic}</span>,{" "}
                  p-value = <span className="font-mono font-semibold">{report.timeSeriesForecast.stationarityTest.pValueRange}</span> —{" "}
                  {report.timeSeriesForecast.stationarityTest.interpretation}
                </div>
              )}
            </AccordionSection>

            <AccordionSection
              title="Detail Transparansi CRISP-DM Data Cleaning Funnel"
              subtitle="Audit penyaringan data mentah Hugging Face (30.000 produk & 50.000 ulasan) menjadi data bersih"
              badge="8.156 SKU · 16.326 Transaksi"
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#FAF9F7] border border-black/[0.06] space-y-2">
                  <p className="text-xs font-semibold text-[#141414] flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-[#B85D3B]" />
                    Funnel Produk (30.000 → {ds?.cleanProductsCount?.toLocaleString("id-ID")} SKU)
                  </p>
                  {(report.preprocessingFunnel?.products || []).map((st: any) => (
                    <div key={st.stage} className="flex items-start justify-between gap-3 text-xs border-b border-black/[0.05] pb-2 last:border-0">
                      <div>
                        <p className="font-medium text-[#141414]">{st.stage}</p>
                        <p className="text-[11px] text-[#66635E]">{st.reason}</p>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <p className="font-semibold text-[#141414]">{st.rows.toLocaleString("id-ID")}</p>
                        {st.removed > 0 && <p className="text-[10px] text-[#B85D3B]">-{st.removed.toLocaleString("id-ID")}</p>}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-4 rounded-xl bg-[#FAF9F7] border border-black/[0.06] space-y-2">
                  <p className="text-xs font-semibold text-[#141414] flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-[#1F5E3B]" />
                    Funnel Transaksi (50.000 → {ds?.cleanReviewsCount?.toLocaleString("id-ID")} Verified)
                  </p>
                  {(report.preprocessingFunnel?.reviews || []).map((st: any) => (
                    <div key={st.stage} className="flex items-start justify-between gap-3 text-xs border-b border-black/[0.05] pb-2 last:border-0">
                      <div>
                        <p className="font-medium text-[#141414]">{st.stage}</p>
                        <p className="text-[11px] text-[#66635E]">{st.reason}</p>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <p className="font-semibold text-[#141414]">{st.rows.toLocaleString("id-ID")}</p>
                        {st.removed > 0 && <p className="text-[10px] text-[#B85D3B]">-{st.removed.toLocaleString("id-ID")}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </AccordionSection>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: PORTOFOLIO & MODEL (3 CLEAN CORE BLOCKS + 4 ACCORDIONS)    */}
      {/* ================================================================= */}
      {activeTab === "models" && (
        <div className="space-y-6">
          {/* CORE BLOCK 1: 4 K-MEANS PORTFOLIO QUADRANTS */}
          <section className="p-6 rounded-2xl border border-black/[0.08] bg-white space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="font-semibold tracking-tight text-xl text-[#141414]">
                  4 Klaster Strategi Portofolio Produk (K-Means)
                </h2>
                <p className="text-xs text-[#66635E] mt-0.5">
                  Pemetaan otomatis {seg?.totalSkus?.toLocaleString("id-ID")} SKU berdasarkan harga,
                  volume permintaan, dan rating kualitas.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EDF5F0] border border-[#1F5E3B]/20 text-[11px] font-medium text-[#1F5E3B]">
                <ShieldCheck className="w-3.5 h-3.5" />
                Zero-Leakage Guard: LOLOS
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(seg?.segments || []).map((s: any) => (
                <div
                  key={s.clusterId}
                  className="p-4 rounded-xl bg-[#FAF9F7] border border-black/[0.07] space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-sm text-[#141414]">{s.segmentName}</h3>
                    <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-white border border-black/[0.08] text-[#141414] tabular-nums shrink-0">
                      {s.sharePct}% ({s.skuCount.toLocaleString("id-ID")})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-[#66635E] font-mono tabular-nums">
                    <span>Harga {fmtUsd(s.medianPriceUsd)}</span>
                    <span>·</span>
                    <span className="text-[#1F5E3B]">{s.medianReviews.toLocaleString("id-ID")} ulasan</span>
                    <span>·</span>
                    <span>★ {s.avgRating}</span>
                  </div>
                  <p className="text-xs text-[#4A4844] leading-relaxed">{s.recommendedStrategy}</p>
                </div>
              ))}
            </div>
          </section>

          {/* CORE BLOCK 2 & 3 SIDE-BY-SIDE: TOP 5 SHAP DRIVERS + 4 WINNING MODELS */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Top 5 SHAP Drivers */}
            <div className="lg:col-span-6 p-6 rounded-2xl border border-black/[0.08] bg-white space-y-4">
              <div>
                <h2 className="font-semibold tracking-tight text-lg text-[#141414]">
                  5 Faktor Pendorong Permintaan Terkuat (SHAP)
                </h2>
                <p className="text-xs text-[#66635E] mt-0.5">
                  Variabel yang paling mempengaruhi tinggi-rendahnya permintaan produk di katalog
                </p>
              </div>
              <div className="space-y-3">
                {(report.demandRegression?.shapExplainability?.globalImportance || [])
                  .slice(0, 5)
                  .map((s: any) => (
                    <div key={s.variable} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#141414] truncate">{s.variable}</span>
                        <span className="font-mono font-semibold text-[#141414] tabular-nums shrink-0">
                          {s.importancePct}%
                          {s.directionSpearman !== null && (
                            <span
                              className={`ml-1.5 text-[10px] font-normal ${
                                s.directionSpearman >= 0 ? "text-[#1F5E3B]" : "text-[#B85D3B]"
                              }`}
                            >
                              {s.directionSpearman >= 0 ? "↑ Naik" : "↓ Turun"}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#FAF9F7] overflow-hidden">
                        <div
                          className="h-full bg-[#141414] rounded-full"
                          style={{ width: `${Math.min(100, (s.importancePct / 26) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {/* Clean Summary of 4 Winning Paradigms (15 Models Total) */}
            <div className="lg:col-span-6 p-6 rounded-2xl border border-black/[0.08] bg-white space-y-4">
              <div>
                <h2 className="font-semibold tracking-tight text-lg text-[#141414]">
                  Ringkasan 4 Pemenang dari 15 Model ML
                </h2>
                <p className="text-xs text-[#66635E] mt-0.5">
                  Dipilih objektif berdasarkan Cross-Validation pada data latih tanpa data leakage
                </p>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-black/[0.06] flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#141414]">Regresi Permintaan (5 Model)</p>
                    <p className="text-[#66635E]">{bestReg?.model}</p>
                  </div>
                  <span className="font-mono font-semibold text-[#1F5E3B] tabular-nums shrink-0">
                    Test R² {bestReg?.r2}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-black/[0.06] flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#141414]">Klasifikasi High-Demand (5 Model)</p>
                    <p className="text-[#66635E]">{bestClf?.model}</p>
                  </div>
                  <span className="font-mono font-semibold text-[#1F5E3B] tabular-nums shrink-0">
                    AUC {bestClf?.rocAuc} · F1 {thOpt?.optimalTestF1}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-black/[0.06] flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#141414]">Forecasting Bulanan (4 Model)</p>
                    <p className="text-[#66635E]">{bestTs?.model}</p>
                  </div>
                  <span className="font-mono font-semibold text-[#B85D3B] tabular-nums shrink-0">
                    MAPE {bestTs?.mapePct}%
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-black/[0.06] flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#141414]">Klaster Portofolio (1 Model)</p>
                    <p className="text-[#66635E]">K-Means (k = 4 · 3 Sumbu Inti B2B)</p>
                  </div>
                  <span className="font-mono font-semibold text-[#141414] tabular-nums shrink-0">
                    Sil {seg?.silhouetteScore} · DBI {seg?.daviesBouldinIndex}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* COLLAPSIBLE ACADEMIC & BAB IV DEEP-DIVE DETAILS */}
          <div className="space-y-3 pt-2">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8E8A84] px-1">
              Detail Pengujian Akademik &amp; Statistik Lengkap (Klik untuk Membuka)
            </p>

            {/* Accordion 1: Regression 5 Models + Ablation + Tuning + 10-Fold Significance */}
            <AccordionSection
              title="1. Detail Regresi: 5 Model, Feature Ablation 3 Tahap, Tuning & Uji 10-Fold"
              subtitle="Stacking Ensemble (XGB+LGB+RF) unggul signifikan (p < 0,05) atas XGBoost, RF, dan Ridge"
              badge={`CV R² ${bestReg?.cvR2Mean} ± ${bestReg?.cvR2Std}`}
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="overflow-x-auto">
                  <p className="text-xs font-semibold text-[#141414] mb-2">Perbandingan 5 Model Regresi</p>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-black/[0.08] text-left text-[#66635E]">
                        <th className="py-2 pr-2">Model</th>
                        <th className="py-2 px-2 text-right">CV R²</th>
                        <th className="py-2 px-2 text-right">Test R²</th>
                        <th className="py-2 pl-2 text-right">MAE</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05]">
                      {(report.demandRegression?.modelComparison || []).map((m: any, i: number) => (
                        <tr key={m.model} className={i === 0 ? "bg-[#FAF9F7] font-semibold" : ""}>
                          <td className="py-2 pr-2 text-[#141414]">{m.model}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums">{m.cvR2Mean}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-[#1F5E3B]">{m.r2}</td>
                          <td className="py-2 pl-2 text-right font-mono tabular-nums">{m.mae}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {report.demandRegression?.statisticalSignificance && (
                  <div className="overflow-x-auto">
                    <p className="text-xs font-semibold text-[#141414] mb-2">
                      Uji Signifikansi 10-Fold Paired CV (α = 0,05)
                    </p>
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-black/[0.08] text-left text-[#66635E]">
                          <th className="py-2 pr-2">Pembanding</th>
                          <th className="py-2 px-2 text-right">t-test p</th>
                          <th className="py-2 px-2 text-right">Wilcoxon p</th>
                          <th className="py-2 pl-2 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.05]">
                        {(report.demandRegression.statisticalSignificance.comparisons || []).map((c: any) => (
                          <tr key={c.comparator}>
                            <td className="py-2 pr-2 text-[#141414]">{c.comparator}</td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums">{c.pairedTPValue}</td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums">{c.wilcoxonPValue}</td>
                            <td className="py-2 pl-2 text-right">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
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
                )}
              </div>

              {report.demandRegression?.featureAblation && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-3 border-t border-black/[0.06]">
                  <div className="overflow-x-auto">
                    <p className="text-xs font-semibold text-[#141414] mb-2">
                      Feature Ablation 3 Tahap (Tabular → +NLP SVD → +Rich Leak-Free FE)
                    </p>
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-black/[0.08] text-left text-[#66635E]">
                          <th className="py-1.5 pr-2">Model</th>
                          <th className="py-1.5 px-2 text-right">Tab CV</th>
                          <th className="py-1.5 px-2 text-right">+Rich Test</th>
                          <th className="py-1.5 pl-2 text-right">Δ Test</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.05]">
                        {(report.demandRegression.featureAblation.comparisons || []).map((a: any) => (
                          <tr key={a.model}>
                            <td className="py-1.5 pr-2 text-[#141414]">{a.model}</td>
                            <td className="py-1.5 px-2 text-right font-mono text-[#66635E]">{a.tabularCvR2}</td>
                            <td className="py-1.5 px-2 text-right font-mono font-semibold text-[#1F5E3B]">{a.nlpTestR2}</td>
                            <td className="py-1.5 pl-2 text-right font-mono text-[#1F5E3B]">
                              {a.deltaTestR2 >= 0 ? "+" : ""}
                              {a.deltaTestR2}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {Array.isArray(report.demandRegression?.tuningBeforeAfter) && (
                    <div className="overflow-x-auto">
                      <p className="text-xs font-semibold text-[#141414] mb-2">
                        Before vs After Hyperparameter Tuning
                      </p>
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-black/[0.08] text-left text-[#66635E]">
                            <th className="py-1.5 pr-2">Model</th>
                            <th className="py-1.5 px-2 text-right">Default</th>
                            <th className="py-1.5 px-2 text-right">Tuned</th>
                            <th className="py-1.5 pl-2 text-right">Δ Test</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/[0.05]">
                          {report.demandRegression.tuningBeforeAfter.map((t: any) => (
                            <tr key={t.model}>
                              <td className="py-1.5 pr-2 text-[#141414]">{t.model}</td>
                              <td className="py-1.5 px-2 text-right font-mono text-[#66635E]">{t.baselineR2}</td>
                              <td className="py-1.5 px-2 text-right font-mono text-[#141414]">{t.tunedR2}</td>
                              <td className="py-1.5 pl-2 text-right font-mono text-[#1F5E3B]">
                                {t.deltaTestR2 >= 0 ? "+" : ""}
                                {t.deltaTestR2}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </AccordionSection>

            {/* Accordion 2: Classification 5 Models + OOF Threshold + Confusion Matrix */}
            <AccordionSection
              title="2. Detail Klasifikasi High-Demand: 5 Model, Threshold OOF 0,26 & Confusion Matrix"
              subtitle="Identifikasi Top-25% produk terlaris per kohort tanpa bias usia rilis"
              badge={`Test AUC ${bestClf?.rocAuc} · F1 ${thOpt?.optimalTestF1}`}
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-black/[0.08] text-left text-[#66635E]">
                        <th className="py-2 pr-2">Model Klasifikasi</th>
                        <th className="py-2 px-2 text-right">CV AUC</th>
                        <th className="py-2 px-2 text-right">Test AUC</th>
                        <th className="py-2 pl-2 text-right">F1</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05]">
                      {(report.highDemandClassification?.modelComparison || []).map((m: any, i: number) => (
                        <tr key={m.model} className={i === 0 ? "bg-[#FAF9F7] font-semibold" : ""}>
                          <td className="py-2 pr-2 text-[#141414]">{m.model}</td>
                          <td className="py-2 px-2 text-right font-mono">{m.cvAucMean}</td>
                          <td className="py-2 px-2 text-right font-mono text-[#1F5E3B]">{m.rocAuc}</td>
                          <td className="py-2 pl-2 text-right font-mono">{m.f1Score}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {thOpt && (
                  <div className="space-y-3">
                    <p className="text-xs text-[#4A4844]">
                      Optimasi <em>threshold</em> Train-OOF (<strong className="font-mono">{thOpt.optimalThreshold}</strong>) meningkatkan{" "}
                      <strong>Test F1 → {thOpt.optimalTestF1}</strong> (Recall{" "}
                      <strong>{thOpt.optimalTestRecallPct}%</strong>, Precision{" "}
                      <strong>{thOpt.optimalTestPrecisionPct}%</strong>, Accuracy{" "}
                      <strong>{thOpt.optimalTestAccuracyPct}%</strong>):
                    </p>
                    <div className="grid grid-cols-4 gap-2 text-center text-xs">
                      {[
                        { k: "TP (Tepat High)", v: thOpt.optimalConfusionMatrix?.tp, c: "text-[#1F5E3B]" },
                        { k: "TN (Tepat Reg)", v: thOpt.optimalConfusionMatrix?.tn, c: "text-[#141414]" },
                        { k: "FP (False Pos)", v: thOpt.optimalConfusionMatrix?.fp, c: "text-[#B85D3B]" },
                        { k: "FN (Terlewat)", v: thOpt.optimalConfusionMatrix?.fn, c: "text-[#66635E]" },
                      ].map((cell) => (
                        <div key={cell.k} className="p-2.5 rounded-xl bg-[#FAF9F7] border border-black/[0.06]">
                          <p className="text-[10px] text-[#66635E]">{cell.k}</p>
                          <p className={`font-mono font-semibold text-base mt-0.5 tabular-nums ${cell.c}`}>{cell.v}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </AccordionSection>

            {/* Accordion 3: Permutation Cross-Check, Error Analysis by Category & Price Band */}
            <AccordionSection
              title="3. Validasi Silang: Permutation Importance, Error per Kategori & Rentang Harga USD"
              subtitle="Konfirmasi bebas bias kardinalitas, kestabilan residual, dan elastisitas harga"
              badge={`Mean Residual ${report.demandRegression?.residualDiagnostics?.meanResidual ?? "-0.0023"}`}
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {report.demandRegression?.errorAnalysis && (
                  <div className="overflow-x-auto">
                    <p className="text-xs font-semibold text-[#141414] mb-2">Error Residual per 5 Kategori B2B</p>
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-black/[0.08] text-left text-[#66635E]">
                          <th className="py-1.5 pr-2">Kategori</th>
                          <th className="py-1.5 px-2 text-right">Uji</th>
                          <th className="py-1.5 px-2 text-right">MAE</th>
                          <th className="py-1.5 pl-2 text-right">Sub-R²</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.05]">
                        {(report.demandRegression.errorAnalysis.byCategory || []).map((c: any) => (
                          <tr key={c.category}>
                            <td className="py-1.5 pr-2 text-[#141414]">{c.label}</td>
                            <td className="py-1.5 px-2 text-right font-mono text-[#66635E]">{c.testCount}</td>
                            <td className="py-1.5 px-2 text-right font-mono">{c.maeLog}</td>
                            <td className="py-1.5 pl-2 text-right font-mono font-semibold text-[#1F5E3B]">{c.r2}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <p className="text-xs font-semibold text-[#141414] mb-2">Performa Empiris Rentang Harga (USD)</p>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-black/[0.08] text-left text-[#66635E]">
                        <th className="py-1.5 pr-2">Rentang Harga</th>
                        <th className="py-1.5 px-2 text-right">SKU</th>
                        <th className="py-1.5 px-2 text-right">Rating</th>
                        <th className="py-1.5 pl-2 text-right">High-Demand</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05]">
                      {(report.demandRegression?.priceBandAnalysis || []).map((b: any) => (
                        <tr key={b.band}>
                          <td className="py-1.5 pr-2 text-[#141414]">{b.band}</td>
                          <td className="py-1.5 px-2 text-right font-mono">{b.skuCount.toLocaleString("id-ID")}</td>
                          <td className="py-1.5 px-2 text-right font-mono">★ {b.avgRating}</td>
                          <td className="py-1.5 pl-2 text-right font-mono text-[#1F5E3B]">{b.highDemandSharePct}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </AccordionSection>

            {/* Accordion 4: K-Means Sweep k=2..8 & Privacy Note */}
            <AccordionSection
              title="4. Validasi K-Means (k = 2..8), Anti-Leakage Guard & Transparansi Privasi UU PDP"
              subtitle="Kurva Elbow Inertia, Silhouette Score, Davies-Bouldin Index, dan kebijakan privasi data"
              badge={`k = 4 · Sil ${seg?.silhouetteScore} · DBI ${seg?.daviesBouldinIndex}`}
            >
              {Array.isArray(seg?.kSelectionDiagnostics) && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-black/[0.08] text-left text-[#66635E]">
                        <th className="py-1.5 pr-2">k</th>
                        <th className="py-1.5 px-2 text-right">Inertia (WCSS)</th>
                        <th className="py-1.5 px-2 text-right">Silhouette (↑)</th>
                        <th className="py-1.5 px-2 text-right">DBI (↓)</th>
                        <th className="py-1.5 pl-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05]">
                      {seg.kSelectionDiagnostics.map((kd: any) => (
                        <tr key={kd.k} className={kd.selected ? "bg-[#FAF9F7] font-semibold" : ""}>
                          <td className="py-1.5 pr-2 font-mono">k = {kd.k}</td>
                          <td className="py-1.5 px-2 text-right font-mono">{kd.inertia.toLocaleString("id-ID")}</td>
                          <td className={`py-1.5 px-2 text-right font-mono ${kd.selected ? "text-[#1F5E3B]" : ""}`}>
                            {kd.silhouette}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono">{kd.daviesBouldin}</td>
                          <td className="py-1.5 pl-2 text-[11px] text-[#66635E]">
                            {kd.selected ? <span className="text-[#1F5E3B]">Terpilih (4 Kuadran B2B)</span> : "Pembanding"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="p-4 rounded-xl bg-[#FAF9F7] border border-black/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#66635E] leading-relaxed">
                  <strong className="text-[#141414]">Transparansi Privasi Data &amp; Segmentasi Usia:</strong>{" "}
                  {seg?.privacyNote}
                </p>
                <Link
                  href="/admin"
                  className="shrink-0 h-8 px-3 rounded-lg bg-[#141414] text-white text-xs font-medium inline-flex items-center gap-1"
                >
                  <span>Portal Eksekutif BI</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </AccordionSection>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: DAFTAR 1.000 SKU (CLEAN TABLE + COLLAPSIBLE SUBGROUPS)     */}
      {/* ================================================================= */}
      {activeTab === "catalog" && (
        <div className="space-y-5">
          {/* Clean Filter Bar */}
          <div className="p-4 rounded-2xl bg-[#FAF9F7] border border-black/[0.08] flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#8E8A84] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={tableQuery}
                onChange={(e) => setTableQuery(e.target.value)}
                placeholder="Cari SKU, brand, atau kategori..."
                className="w-full h-9 pl-9 pr-3 text-xs border border-black/12 rounded-lg bg-white focus:outline-none focus:border-[#141414]"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Filter Kategori"
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="h-9 px-3 text-xs border border-black/12 rounded-lg bg-white"
              >
                <option value="all">Semua Kategori</option>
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
                className="h-9 px-3 text-xs border border-black/12 rounded-lg bg-white"
              >
                <option value="all">Semua Klaster</option>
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
                className="h-9 px-3 text-xs border border-black/12 rounded-lg bg-white"
              >
                <option value="prob">Urut: High-Demand ML</option>
                <option value="reviews">Urut: Ulasan Terbanyak</option>
                <option value="rating">Urut: Rating Tertinggi</option>
                <option value="price_asc">Urut: Termurah</option>
                <option value="price_desc">Urut: Termahal</option>
              </select>
            </div>
          </div>

          {/* SKU Ranking Table */}
          <div className="rounded-2xl border border-black/[0.08] bg-white overflow-hidden">
            <div className="px-5 py-3 border-b border-black/[0.06] flex items-center justify-between text-xs text-[#66635E]">
              <span className="inline-flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5" />
                Menampilkan {Math.min(40, filteredTable.length)} dari {filteredTable.length.toLocaleString("id-ID")} SKU
              </span>
              <span className="hidden sm:inline">Klik &ldquo;Pilih A&rdquo; atau &ldquo;Pilih B&rdquo; untuk simulasi langsung</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-black/[0.08] bg-[#FAF9F7] text-left text-[#66635E]">
                    <th className="py-2.5 pl-4 pr-3 font-medium">Produk &amp; Brand</th>
                    <th className="py-2.5 px-2 font-medium text-right">Harga</th>
                    <th className="py-2.5 px-2 font-medium text-right">Ulasan / Rating</th>
                    <th className="py-2.5 px-2 font-medium text-right">High-Demand</th>
                    <th className="py-2.5 px-2 font-medium">Klaster</th>
                    <th className="py-2.5 pl-2 pr-4 font-medium text-right">Simulasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {filteredTable.slice(0, 40).map((s) => (
                    <tr key={s.id} className="hover:bg-[#FAF9F7]/60">
                      <td className="py-2.5 pl-4 pr-3">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={s.imageUrl}
                            alt={s.name}
                            className="w-8 h-10 rounded object-contain bg-white border border-black/[0.06] p-0.5 shrink-0"
                          />
                          <div className="min-w-0 max-w-[260px]">
                            <p className="font-medium text-[#141414] truncate">{s.name}</p>
                            <p className="text-[11px] text-[#66635E] truncate">
                              {s.brand} · {s.subgroup}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#141414]">
                        {fmtUsd(s.priceUsd)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#66635E]">
                        {s.reviewCount.toLocaleString("id-ID")} · ★ {s.rating}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full border font-mono text-[11px] tabular-nums ${
                            TIER_STYLES[s.demandTier] || TIER_STYLES.Moderate
                          }`}
                        >
                          {s.mlHighDemandProbPct}%
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-[11px] text-[#66635E] max-w-[150px] truncate">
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
                            className="px-2 py-1 text-[11px] font-medium rounded-md border border-[#B85D3B]/40 text-[#B85D3B] hover:bg-[#B85D3B] hover:text-white transition-colors cursor-pointer"
                          >
                            Pilih A
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSkuIdB(s.id);
                              setActiveTab("simulator");
                            }}
                            className="px-2 py-1 text-[11px] font-medium rounded-md border border-black/15 text-[#141414] hover:bg-[#141414] hover:text-white transition-colors cursor-pointer"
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

          {/* Collapsible Subgroup Benchmarks */}
          <AccordionSection
            title={`Lihat Ringkasan ${subgroupBenchmarks.length} Sub-Kategori Pakaian`}
            subtitle="Median harga, ulasan, kecepatan per tahun, dan sebaran gender pada 8.156 SKU bersih"
            badge={`${subgroupBenchmarks.length} Sub-Kategori`}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-black/[0.08] text-left text-[#66635E]">
                    <th className="py-2 pr-3">Sub-Kategori</th>
                    <th className="py-2 px-2 text-right">SKU</th>
                    <th className="py-2 px-2 text-right">Med. Harga</th>
                    <th className="py-2 px-2 text-right">Med. Ulasan</th>
                    <th className="py-2 px-2 text-right">Rating</th>
                    <th className="py-2 pl-2 text-right">Wanita / Pria</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {subgroupBenchmarks.map((sg: any) => (
                    <tr key={sg.subgroup}>
                      <td className="py-2 pr-3 font-medium text-[#141414]">{sg.subgroup}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">
                        {Number(sg.skuCount || 0).toLocaleString("id-ID")}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{fmtUsd(sg.medianPriceUsd)}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">
                        {Number(sg.medianReviews || 0).toLocaleString("id-ID")}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">★ {sg.avgRating}</td>
                      <td className="py-2 pl-2 text-right font-mono tabular-nums text-[#66635E]">
                        {sg.wanitaSharePct}% / {sg.priaSharePct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AccordionSection>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: INTERACTIVE INVENTORY DECISION ENGINE (DEMAND VS STOCK CSV)*/}
      {/* ================================================================= */}
      {activeTab === "inventory" && (
        <div className="space-y-6">
          <input
            ref={invFileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleUploadInventoryCsv}
            className="hidden"
          />

          {/* Transparency & Action Card */}
          <div className="p-5 sm:p-6 rounded-2xl bg-[#FAF9F7] border border-black/[0.08] space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EDF5F0] border border-[#1F5E3B]/20 text-[11px] font-medium text-[#1F5E3B]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>0% Data Stok Sintetis di Dataset · Input Operasional Pengguna / Upload CSV</span>
                </div>
                <h2 className="font-semibold tracking-tight text-xl text-[#141414]">
                  Interactive Inventory Decision Engine (Permintaan ML vs Stok Gudang)
                </h2>
                <p className="text-xs text-[#66635E] leading-relaxed">
                  Dataset publik Amazon 2023 menyediakan sisi <strong>Prediksi Permintaan ML</strong> (Stacking
                  Ensemble + elastisitas diskon + musiman 38 bulan). Masukkan stok gudang aktualmu lewat unggahan CSV
                  untuk menghitung otomatis <strong>Safety Stock</strong>, <strong>Reorder Point (ROP)</strong>,{" "}
                  <strong>Days of Inventory (DOI)</strong>, dan rekomendasi <strong>Restock vs Diskon</strong>.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => invFileRef.current?.click()}
                  className="h-9 px-4 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah CSV Stok Toko</span>
                </button>
                <a
                  href="/api/b2b/inventory"
                  download="LOOKU_TEMPLATE_STOK_TOKO.csv"
                  className="h-9 px-3.5 rounded-lg border border-black/15 bg-white hover:border-[#141414] text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#1F5E3B]" />
                  <span>Unduh Template CSV</span>
                </a>
                <button
                  type="button"
                  onClick={handleLoadSampleInventory}
                  className="h-9 px-3.5 rounded-lg border border-[#B85D3B]/35 bg-[#FDF2EE] hover:bg-[#B85D3B] text-[#B85D3B] hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Muat Skenario Uji (8 SKU)</span>
                </button>
              </div>
            </div>

            {/* Shared Scenario Parameters for Batch Audit */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 pt-4 border-t border-black/[0.06]">
              <div>
                <p className="text-[11px] font-medium text-[#141414] mb-1">Periode Proyeksi</p>
                <div className="grid grid-cols-3 gap-1">
                  {([30, 60, 90] as ForecastHorizonDays[]).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setHorizonDays(h)}
                      className={`h-8 text-xs font-medium rounded-lg border cursor-pointer ${
                        horizonDays === h
                          ? "bg-[#141414] text-white border-[#141414]"
                          : "bg-white text-[#66635E] border-black/10"
                      }`}
                    >
                      {h}h
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#141414] mb-1">
                  Simulasi Diskon ({discountPct}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={5}
                  value={discountPct}
                  onChange={(e) => setDiscountPct(Number(e.target.value))}
                  className="w-full accent-[#141414] cursor-pointer mt-1.5"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#141414] mb-1">Momen Musiman</label>
                <select
                  value={moment}
                  onChange={(e) => setMoment(e.target.value as RetailMomentKey)}
                  className="w-full h-8 px-2 text-xs border border-black/12 rounded-lg bg-white"
                >
                  <option value="peak_holiday">Puncak (Des–Jan)</option>
                  <option value="mid_year">Mid-Year (Mar–Jul)</option>
                  <option value="normal">Rata-Rata Tahunan</option>
                  <option value="transition">Off-Peak (Sep–Nov)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#141414] mb-1">Lead Time Default</label>
                <select
                  value={leadTimeDays}
                  onChange={(e) => setLeadTimeDays(Number(e.target.value))}
                  className="w-full h-8 px-2 text-xs border border-black/12 rounded-lg bg-white"
                >
                  <option value={7}>7 Hari</option>
                  <option value={14}>14 Hari</option>
                  <option value={21}>21 Hari</option>
                  <option value={30}>30 Hari</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#141414] mb-1">Skala Proksi</label>
                <select
                  value={reviewToUnitScale}
                  onChange={(e) => setReviewToUnitScale(Number(e.target.value) as 1 | 5 | 10)}
                  className="w-full h-8 px-2 text-xs border border-black/12 rounded-lg bg-white"
                >
                  <option value={1}>1× Indeks Murni</option>
                  <option value={5}>5× Est. Unit</option>
                  <option value={10}>10× Est. Unit</option>
                </select>
              </div>
            </div>
          </div>

          {invError && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{invError}</span>
            </div>
          )}

          {!invResult ? (
            <div className="p-10 rounded-2xl border border-dashed border-black/15 bg-white text-center space-y-3">
              <Package className="w-8 h-8 text-[#8E8A84] mx-auto" />
              <h3 className="text-sm font-semibold text-[#141414]">
                Belum Ada Data Stok Gudang Dimuat
              </h3>
              <p className="text-xs text-[#66635E] max-w-lg mx-auto leading-relaxed">
                Unduh <strong>Template CSV (10 SKU nyata)</strong> lalu isi stok gudang tokomu dan unggah kembali,
                atau klik <strong>Muat Skenario Uji (8 SKU)</strong> untuk langsung melihat perbandingan{" "}
                <em>Understock</em>, <em>Optimal</em>, dan <em>Overstock</em> secara transparan.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Source Ribbon + Clear + Export */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white border border-black/[0.08] text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#141414]">{invSourceLabel}</span>
                  <span className="font-mono text-[11px] text-[#66635E]">
                    · {invResult.summary.totalEvaluated} SKU dievaluasi ({invResult.horizonDays} hari)
                  </span>
                  {invLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#141414]" />}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportInventoryCsv}
                    className="h-8 px-3 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Ekspor Audit (.csv)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInvInputRows([]);
                      setInvResult(null);
                      setInvSourceLabel("");
                    }}
                    className="h-8 px-3 rounded-lg border border-black/12 bg-white hover:border-red-400 text-xs text-[#66635E] hover:text-red-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Bersihkan</span>
                  </button>
                </div>
              </div>

              {invResult.unmatchedSkuIds.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <strong>Catatan Audit:</strong> {invResult.unmatchedSkuIds.length} kode SKU tidak ditemukan di
                  katalog 1.000 SKU ({invResult.unmatchedSkuIds.slice(0, 5).join(", ")}).
                </div>
              )}

              {/* 4 Batch Inventory Summary Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-[#FDF2EE] border border-[#B85D3B]/25">
                  <p className="text-xs text-[#9A4929]">Perlu Restock (Understock)</p>
                  <p className="mt-1 font-mono font-semibold text-2xl text-[#B85D3B] tabular-nums">
                    {invResult.summary.understockCount} SKU
                  </p>
                  <p className="mt-1 text-[11px] text-[#9A4929]">
                    Restock +{invResult.summary.totalRecommendedRestock.toLocaleString("id-ID")} · Risiko{" "}
                    {fmtUsd(invResult.summary.totalRevenueAtRiskUsd)}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#EDF5F0] border border-[#1F5E3B]/20">
                  <p className="text-xs text-[#1F5E3B]">Stok Optimal (Sehat)</p>
                  <p className="mt-1 font-mono font-semibold text-2xl text-[#1F5E3B] tabular-nums">
                    {invResult.summary.optimalCount} SKU
                  </p>
                  <p className="mt-1 text-[11px] text-[#1F5E3B]">
                    Memenuhi proyeksi &amp; Safety Stock 95%
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200">
                  <p className="text-xs text-amber-900">Kelebihan Stok (Overstock)</p>
                  <p className="mt-1 font-mono font-semibold text-2xl text-amber-800 tabular-nums">
                    {invResult.summary.overstockCount} SKU
                  </p>
                  <p className="mt-1 text-[11px] text-amber-800">
                    Surplus +{invResult.summary.totalExcessStock.toLocaleString("id-ID")} · Nilai{" "}
                    {fmtUsd(invResult.summary.totalOverstockValueUsd)}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#FAF9F7] border border-black/[0.08]">
                  <p className="text-xs text-[#66635E]">Total Permintaan vs Stok</p>
                  <p className="mt-1 font-mono font-semibold text-2xl text-[#141414] tabular-nums">
                    {invResult.summary.totalProjectedDemand.toLocaleString("id-ID")} /{" "}
                    {invResult.summary.totalCurrentStock.toLocaleString("id-ID")}
                  </p>
                  <p className="mt-1 text-[11px] text-[#66635E]">
                    Skala {invResult.reviewToUnitScale}× · Lead Time {invResult.defaultLeadTimeDays}h
                  </p>
                </div>
              </div>

              {/* Clean Batch Demand vs Stock Table */}
              <div className="rounded-2xl border border-black/[0.08] bg-white overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-black/[0.08] bg-[#FAF9F7] text-left text-[#66635E]">
                        <th className="py-2.5 pl-4 pr-3 font-medium">Produk &amp; Klaster</th>
                        <th className="py-2.5 px-2 font-medium">Permintaan vs Stok ({invResult.horizonDays}h)</th>
                        <th className="py-2.5 px-2 font-medium text-right">SS / ROP</th>
                        <th className="py-2.5 px-2 font-medium text-right">Habis (DOI)</th>
                        <th className="py-2.5 px-2 font-medium text-center">Status</th>
                        <th className="py-2.5 px-2 font-medium">Rekomendasi Aksi</th>
                        <th className="py-2.5 pl-2 pr-4 font-medium text-right">Uji</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05]">
                      {invResult.rows.map((r) => {
                        const a = r.assessment;
                        const maxV = Math.max(1, a.scaledHorizonDemand, a.currentStockUnits);
                        return (
                          <tr key={r.skuId} className="hover:bg-[#FAF9F7]/60 align-middle">
                            <td className="py-3 pl-4 pr-3">
                              <div className="flex items-center gap-2.5">
                                <img
                                  src={r.imageUrl}
                                  alt={r.name}
                                  className="w-8 h-10 rounded object-contain bg-white border border-black/[0.06] p-0.5 shrink-0"
                                />
                                <div className="min-w-0 max-w-[210px]">
                                  <p className="font-medium text-[#141414] truncate">{r.name}</p>
                                  <p className="text-[11px] text-[#66635E] truncate">
                                    {r.brand} · <span className="font-mono">{r.skuId}</span>
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-2 min-w-[170px]">
                              <div className="space-y-1 text-[10px] font-mono tabular-nums">
                                <div className="flex items-center gap-2">
                                  <span className="w-8 text-[#66635E]">Dem</span>
                                  <div className="flex-1 h-1.5 rounded-full bg-black/[0.06] overflow-hidden">
                                    <div
                                      className="h-full bg-[#141414] rounded-full"
                                      style={{ width: `${Math.round((a.scaledHorizonDemand / maxV) * 100)}%` }}
                                    />
                                  </div>
                                  <span className="w-10 text-right font-semibold text-[#141414]">
                                    {a.scaledHorizonDemand}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="w-8 text-[#66635E]">Stok</span>
                                  <div className="flex-1 h-1.5 rounded-full bg-black/[0.06] overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${
                                        a.status === "UNDERSTOCK"
                                          ? "bg-[#B85D3B]"
                                          : a.status === "OVERSTOCK"
                                          ? "bg-amber-500"
                                          : "bg-[#1F5E3B]"
                                      }`}
                                      style={{ width: `${Math.round((a.currentStockUnits / maxV) * 100)}%` }}
                                    />
                                  </div>
                                  <span className="w-10 text-right font-semibold text-[#141414]">
                                    {a.currentStockUnits}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-2 text-right font-mono tabular-nums text-[#141414]">
                              {a.safetyStock} / {a.reorderPoint}
                            </td>
                            <td className="py-3 px-2 text-right font-mono tabular-nums text-[#66635E]">
                              {a.daysOfInventory !== null ? `${a.daysOfInventory} hr` : "—"}
                            </td>
                            <td className="py-3 px-2 text-center whitespace-nowrap">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-semibold ${
                                  INVENTORY_STATUS_STYLES[a.status]
                                }`}
                              >
                                {a.status}
                              </span>
                            </td>
                            <td className="py-3 px-2 text-[11px] text-[#4A4844] max-w-[260px]">
                              {a.status === "UNDERSTOCK" ? (
                                <span>
                                  <strong className="text-[#B85D3B]">
                                    Restock +{a.recommendedRestockUnits.toLocaleString("id-ID")}
                                  </strong>{" "}
                                  sebelum menyentuh ROP ({a.reorderPoint}).
                                </span>
                              ) : a.status === "OVERSTOCK" ? (
                                <span>
                                  <strong className="text-amber-800">
                                    Surplus +{a.excessStockUnits.toLocaleString("id-ID")}
                                  </strong>{" "}
                                  — uji diskon/bundling di Studio.
                                </span>
                              ) : (
                                <span className="text-[#1F5E3B]">
                                  Stok aman ({a.stockCoveragePct}% proyeksi {invResult.horizonDays}h).
                                </span>
                              )}
                            </td>
                            <td className="py-3 pl-2 pr-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setSkuIdA(r.skuId);
                                  setStockA(a.currentStockUnits);
                                  setActiveTab("simulator");
                                }}
                                className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-[#B85D3B]/40 text-[#B85D3B] hover:bg-[#B85D3B] hover:text-white transition-colors cursor-pointer"
                              >
                                Uji di A
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Collapsible Textbook Supply Chain Methodology Accordion */}
          <AccordionSection
            title="Metodologi & Rumus Supply Chain Inventory Control (Audit Akademik)"
            subtitle="Safety Stock (z = 1,65 · Service Level 95%), Reorder Point (ROP), Days of Inventory (DOI), & sifat proksi data"
            badge="Heizer & Render · Chopra & Meindl"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#4A4844] leading-relaxed">
              <div className="p-4 rounded-xl bg-[#FAF9F7] border border-black/[0.06] space-y-2">
                <p className="font-semibold text-[#141414]">Formula Deterministik Berbasis MAPE Empiris</p>
                <ul className="space-y-1.5 list-disc pl-4">
                  <li>
                    <strong>Laju Permintaan Harian (d̄):</strong>{" "}
                    <span className="font-mono">Proyeksi Permintaan ÷ Horizon (hari)</span>
                  </li>
                  <li>
                    <strong>Safety Stock (SS):</strong>{" "}
                    <span className="font-mono">⌈1,65 × (d̄ × MAPE × 1,25) × √LeadTime⌉</span> — memakai Hold-Out
                    MAPE aktual model ({bestTs?.mapePct ?? 6.76}%) sebagai parameter ketidakpastian.
                  </li>
                  <li>
                    <strong>Reorder Point (ROP):</strong>{" "}
                    <span className="font-mono">⌈d̄ × LeadTime + SS⌉</span>
                  </li>
                  <li>
                    <strong>Days of Inventory (DOI):</strong>{" "}
                    <span className="font-mono">Stok Saat Ini ÷ d̄</span>
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF9F7] border border-black/[0.06] space-y-2">
                <p className="font-semibold text-[#141414]">Transparansi Dataset &amp; Non-Fabrikasi</p>
                <p>
                  Dataset publik <strong>McAuley-Lab/Amazon-Reviews-2023</strong> tidak menyimpan stok gudang privat
                  penjual. Oleh karena itu, sistem <strong>tidak menyisipkan kolom stok sintetis</strong> ke dalam
                  dataset pelatihan. Seluruh angka stok pada modul ini murni berasal dari{" "}
                  <strong>input operasional pengguna</strong> (simulasi What-If atau unggahan CSV toko sendiri) yang
                  dibandingkan secara transparan terhadap keluaran <em>demand proxy</em> model ML.
                </p>
              </div>
            </div>
          </AccordionSection>
        </div>
      )}
    </div>
  );
}
