"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  LayoutDashboard,
  PackageCheck,
  SlidersHorizontal,
  Cpu,
  ClipboardCheck,
  FileSpreadsheet,
  ShieldCheck,
  RefreshCw,
  Download,
  Upload,
  LogOut,
  ExternalLink,
  Menu,
  X,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Layers,
  Database,
  Search,
  Sparkles,
  FileText,
  Info,
  Users,
  Printer,
} from "lucide-react";
import AdminLoginView from "@/components/admin/AdminLoginView";
import Toast, { ToastMessage } from "@/components/Toast";
import InfoTooltip from "@/components/InfoTooltip";
import BackToTopButton from "@/components/BackToTopButton";

const BuyerAndBasketHub = dynamic(
  () => import("@/components/admin/BuyerAndBasketHub"),
  {
    ssr: false,
    loading: () => (
      <div className="p-10 text-center text-xs text-[#66635E]">
        Memuat Segmentasi Pembeli RFM, Market Basket Apriori &amp; CQR Quantile...
      </div>
    ),
  }
);

const RagEvaluationHub = dynamic(
  () => import("@/components/admin/RagEvaluationHub"),
  {
    ssr: false,
    loading: () => (
      <div className="p-10 text-center text-xs text-[#66635E]">
        Memuat Laporan Pendalaman Hybrid RAG &amp; QA...
      </div>
    ),
  }
);

const UxDesignSystemHub = dynamic(
  () => import("@/components/UxDesignSystemHub"),
  {
    ssr: false,
    loading: () => (
      <div className="p-10 text-center text-xs text-[#66635E]">
        Memuat Laporan Audit UI/UX Terapan &amp; Heuristik...
      </div>
    ),
  }
);
import {
  SalesForecastAreaChart,
  SeasonalityBarChart,
  PortfolioDonutChart,
  ShapHorizontalBarChart,
  PriceBandComposedChart,
  PortfolioScatterChart,
  ModelBenchmarkGroupedBarChart,
  CategorySubR2BarChart,
  QuintileCalibrationChart,
  TopBrandsAndSubgroupsChart,
  DemandVsStockGroupedChart,
  ConfusionMatrixHeatmap,
  CrispDmFunnelVisual,
} from "@/components/admin/ExecutiveBiCharts";
import type {
  B2BSkuSummary,
  B2BSkuPrediction,
  B2BComparisonVerdict,
  B2BBatchInventoryResult,
  ForecastHorizonDays,
  RetailMomentKey,
  ServiceLevelPct,
} from "@/lib/b2b-analytics";

export type ExecutiveSection =
  | "overview"
  | "inventory"
  | "buyers"
  | "simulator"
  | "models"
  | "research"
  | "reports";

const SECTION_META: Record<
  ExecutiveSection,
  { title: string; subtitle: string; group: "primary" | "governance"; icon: React.ComponentType<{ className?: string }> }
> = {
  overview: {
    title: "Ringkasan Eksekutif",
    subtitle: "Ikhtisar C-Level: KPI 15 Model ML, Tren 38 Bulan, Musiman & Portofolio 8.156 SKU",
    group: "primary",
    icon: LayoutDashboard,
  },
  inventory: {
    title: "Pembelian & Permintaan vs Stok",
    subtitle: "ABC–XYZ, Split CQR Quantile P10–P90, EOQ, Safety Stock Dinamis (90–99%), ROP & Upload CSV",
    group: "primary",
    icon: PackageCheck,
  },
  buyers: {
    title: "Pembeli RFM & Basket",
    subtitle: "Segmentasi 2.738 Pembeli Nyata (user_id), Market Basket Apriori, Elastisitas per Kategori & CQR",
    group: "primary",
    icon: Users,
  },
  simulator: {
    title: "Simulator SKU A vs B",
    subtitle: "Komparasi Prediksi Permintaan, Elastisitas Diskon & Alokasi Stok Berbasis ML",
    group: "primary",
    icon: SlidersHorizontal,
  },
  models: {
    title: "Tren, Portofolio & 15 Model",
    subtitle: "Validasi Ilmiah: Scatter K-Means, Benchmark 15 Model, Kalibrasi, Confusion Matrix & Funnel",
    group: "governance",
    icon: Cpu,
  },
  research: {
    title: "Riset Hybrid RAG & UI/UX",
    subtitle: "Pendalaman 3-Stage Hybrid RAG RRF (6 Arsitektur, 36/36 Vektor & Faithfulness) serta Audit KLM-GOMS/WCAG",
    group: "governance",
    icon: ClipboardCheck,
  },
  reports: {
    title: "Pusat Laporan & Tata Kelola",
    subtitle: "Ekspor Laporan Eksekutif, Model Card SHA-256 (.joblib) & Status Infrastruktur AI",
    group: "governance",
    icon: FileSpreadsheet,
  },
};

const MOMENT_OPTIONS: Array<{ value: RetailMomentKey; label: string }> = [
  { value: "peak_holiday", label: "Puncak Belanja (Des–Jan · 1,26×)" },
  { value: "normal", label: "Normal Kalender (1,00×)" },
  { value: "mid_year", label: "Mid-Year (Mar–Jul · 0,99×)" },
  { value: "transition", label: "Off-Peak / Transisi (0,90×)" },
];

function fmtUsd(n: number) {
  return `$${Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function fmtIdrFromUsd(usd: number) {
  return `Rp ${Math.round((usd || 0) * 16000).toLocaleString("id-ID")}`;
}

function downloadTextFile(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function AdminExecutiveShell({
  initialSection = "overview",
  contextNotice,
  initialAuthenticated,
  initialReport = null,
}: {
  initialSection?: ExecutiveSection;
  contextNotice?: string;
  initialAuthenticated?: boolean;
  initialReport?: any;
}) {
  // Auth state (skip initial spinner if server already verified HttpOnly cookie)
  const [authChecked, setAuthChecked] = useState(initialAuthenticated !== undefined);
  const [isAuthenticated, setIsAuthenticated] = useState(Boolean(initialAuthenticated));

  // Navigation & UI state
  const [activeSection, setActiveSection] = useState<ExecutiveSection>(initialSection);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [researchSubTab, setResearchSubTab] = useState<"rag" | "ux">("rag");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Core BI Analytics state
  const [report, setReport] = useState<any>(initialReport);
  const [catalogSummaries, setCatalogSummaries] = useState<B2BSkuSummary[]>([]);
  const [loadingBi, setLoadingBi] = useState(false);
  const [biError, setBiError] = useState<string | null>(null);

  // Simulator state
  const [skuSearch, setSkuSearch] = useState("");
  const [skuIdA, setSkuIdA] = useState("");
  const [skuIdB, setSkuIdB] = useState("");
  const [simHorizon, setSimHorizon] = useState<ForecastHorizonDays>(90);
  const [simDiscount, setSimDiscount] = useState<number>(10);
  const [simMoment, setSimMoment] = useState<RetailMomentKey>("peak_holiday");
  const [simScale, setSimScale] = useState<number>(1);
  const [simLeadTime, setSimLeadTime] = useState<number>(14);
  const [simStockA, setSimStockA] = useState<string>("65");
  const [simStockB, setSimStockB] = useState<string>("180");
  const [simPrimary, setSimPrimary] = useState<B2BSkuPrediction | null>(null);
  const [simComparison, setSimComparison] = useState<B2BSkuPrediction | null>(null);
  const [simVerdict, setSimVerdict] = useState<B2BComparisonVerdict | null>(null);
  const [loadingSim, setLoadingSim] = useState(false);

  // Inventory Decision Engine state
  const [invHorizon, setInvHorizon] = useState<ForecastHorizonDays>(90);
  const [invMoment, setInvMoment] = useState<RetailMomentKey>("peak_holiday");
  const [invDiscount, setInvDiscount] = useState<number>(0);
  const [invLeadTime, setInvLeadTime] = useState<number>(14);
  const [invScale, setInvScale] = useState<number>(1);
  const [invServiceLevel, setInvServiceLevel] = useState<ServiceLevelPct>(95);
  const [invCsvText, setInvCsvText] = useState<string>("");
  const [invSourceMode, setInvSourceMode] = useState<"sample" | "uploaded">("sample");
  const [invResult, setInvResult] = useState<B2BBatchInventoryResult | null>(null);
  const [loadingInv, setLoadingInv] = useState(false);
  const [invError, setInvError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addToast = useCallback((t: Omit<ToastMessage, "id">) => {
    setToasts((prev) => [...prev, { ...t, id: Math.random().toString(36).slice(2, 9) }]);
  }, []);

  // 1. Check HMAC-SHA256 HttpOnly cookie (skipped if SSR already provided auth state)
  useEffect(() => {
    if (initialAuthenticated !== undefined) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/admin/auth", { cache: "no-store" });
        const data = await res.json();
        if (active && res.ok && data?.authenticated) {
          setIsAuthenticated(true);
        }
      } catch {
        // leave unauthenticated
      } finally {
        if (active) setAuthChecked(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [initialAuthenticated]);

  // 2. Load BI analytics (compact mode ~52% smaller) after authentication
  const loadExecutiveData = useCallback(async () => {
    setLoadingBi(true);
    setBiError(null);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 14000);
    try {
      const biRes = await fetch("/api/b2b/analytics?compact=1", { signal: ctrl.signal });

      if (!biRes.ok) {
        if (biRes.status === 401) {
          setIsAuthenticated(false);
          return;
        }
        throw new Error(`HTTP ${biRes.status}`);
      }

      const biJson = await biRes.json();
      setReport(biJson.report || null);
      const summaries: B2BSkuSummary[] = Array.isArray(biJson.catalogSummaries)
        ? biJson.catalogSummaries
        : [];
      setCatalogSummaries(summaries);

      // Initialize default SKU A & B cleanly (supporting optional URL query ?skuA=&skuB=)
      if (summaries.length >= 2) {
        let paramA = "";
        let paramB = "";
        try {
          const sp = new URLSearchParams(window.location.search);
          paramA = sp.get("skuA") || "";
          paramB = sp.get("skuB") || "";
          if (paramA) setActiveSection("simulator");
        } catch {}

        const sorted = [...summaries].sort((a, b) => b.mlHighDemandProbPct - a.mlHighDemandProbPct);
        const foundA = summaries.find((s) => s.id === paramA) || sorted[0];
        const foundB =
          summaries.find((s) => s.id === paramB && s.id !== foundA.id) ||
          sorted.find((s) => s.id !== foundA.id && s.category !== foundA.category) ||
          sorted[1];

        setSkuIdA((prev) => prev || foundA.id);
        setSkuIdB((prev) => prev || foundB.id);
      }
    } catch (err: any) {
      setBiError(
        err?.name === "AbortError"
          ? "Waktu pemuatan data BI habis. Klik Muat Ulang untuk mencoba lagi."
          : "Gagal memuat dataset analitik BI dari server."
      );
    } finally {
      clearTimeout(timer);
      setLoadingBi(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      void loadExecutiveData();
    }
  }, [isAuthenticated, loadExecutiveData]);

  // 3. Run Simulator A vs B (lazy: only fires when Simulator tab is active)
  useEffect(() => {
    if (!isAuthenticated || activeSection !== "simulator" || !skuIdA) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingSim(true);
      try {
        const res = await fetch("/api/b2b/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify({
            skuIdA,
            skuIdB: skuIdB || undefined,
            horizonDays: simHorizon,
            discountPct: simDiscount,
            moment: simMoment,
            leadTimeDays: simLeadTime,
            reviewToUnitScale: simScale,
            stockA: simStockA.trim() === "" ? null : Number(simStockA),
            stockB: simStockB.trim() === "" ? null : Number(simStockB),
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        setSimPrimary(data.primary || null);
        setSimComparison(data.comparison || null);
        setSimVerdict(data.verdict || null);
      } catch {
        // ignore abort
      } finally {
        setLoadingSim(false);
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [
    isAuthenticated,
    activeSection,
    skuIdA,
    skuIdB,
    simHorizon,
    simDiscount,
    simMoment,
    simLeadTime,
    simScale,
    simStockA,
    simStockB,
  ]);

  // 4. Build sample 8-SKU scenario for Inventory Decision Engine
  const buildSampleInventoryItems = useCallback(() => {
    if (catalogSummaries.length === 0) return [];
    const cats = ["atasan", "bawahan", "outer_hijab", "sepatu", "aksesoris"];
    const picks: B2BSkuSummary[] = [];
    for (const c of cats) {
      const top = catalogSummaries
        .filter((s) => s.category === c)
        .sort((a, b) => b.mlHighDemandProbPct - a.mlHighDemandProbPct)
        .slice(0, 2);
      picks.push(...top);
    }
    const sampleQty = [14, 95, 18, 220, 10, 120, 24, 240];
    return picks.slice(0, 8).map((s, idx) => ({
      skuId: s.id,
      currentStock: sampleQty[idx] ?? 60,
      leadTimeDays: invLeadTime,
    }));
  }, [catalogSummaries, invLeadTime]);

  const runInventoryAudit = useCallback(
    async (opts?: { csvOverride?: string; mode?: "sample" | "uploaded" }) => {
      if (!isAuthenticated || catalogSummaries.length === 0) return;
      const mode = opts?.mode ?? invSourceMode;
      const csvPayload = opts?.csvOverride !== undefined ? opts.csvOverride : invCsvText;

      setLoadingInv(true);
      setInvError(null);
      try {
        const body: any = {
          horizonDays: invHorizon,
          discountPct: invDiscount,
          moment: invMoment,
          defaultLeadTimeDays: invLeadTime,
          reviewToUnitScale: invScale,
          serviceLevelPct: invServiceLevel,
        };
        if (mode === "uploaded" && csvPayload.trim()) {
          body.csvText = csvPayload;
        } else {
          body.items = buildSampleInventoryItems();
        }

        const res = await fetch("/api/b2b/inventory", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setInvError(data.error || "Gagal menghitung analisis stok vs permintaan.");
          return;
        }
        setInvResult(data);
      } catch {
        setInvError("Koneksi gagal saat mengevaluasi inventori.");
      } finally {
        setLoadingInv(false);
      }
    },
    [
      isAuthenticated,
      catalogSummaries.length,
      invSourceMode,
      invCsvText,
      invHorizon,
      invDiscount,
      invMoment,
      invLeadTime,
      invScale,
      invServiceLevel,
      buildSampleInventoryItems,
    ]
  );

  // Auto-run inventory audit when entering inventory section or changing controls
  useEffect(() => {
    if (isAuthenticated && activeSection === "inventory" && catalogSummaries.length > 0) {
      void runInventoryAudit();
    }
  }, [isAuthenticated, activeSection, catalogSummaries.length, runInventoryAudit]);

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setInvCsvText(text);
      setInvSourceMode("uploaded");
      await runInventoryAudit({ csvOverride: text, mode: "uploaded" });
      addToast({ title: `CSV "${file.name}" berhasil diaudit`, type: "success" });
    } catch {
      setInvError("Gagal membaca file CSV.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDownloadTemplateCsv = async () => {
    try {
      const res = await fetch("/api/b2b/inventory", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const text = await res.text();
      downloadTextFile("LOOKU_TEMPLATE_STOK_TOKO.csv", text, "text/csv;charset=utf-8");
      addToast({ title: "Template CSV 10 SKU berhasil diunduh", type: "success" });
    } catch {
      addToast({ title: "Gagal mengunduh template CSV stok", type: "info" });
    }
  };

  const handleDownloadCatalogAuditCsv = async () => {
    try {
      const res = await fetch("/api/admin/audit-csv", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const text = await res.text();
      downloadTextFile("AUDIT_KATALOG_1000_SKU_LOOKU_B2B.csv", text, "text/csv;charset=utf-8");
      addToast({ title: "Audit CSV 1.000 SKU berhasil diunduh", type: "success" });
    } catch {
      addToast({ title: "Gagal mengunduh CSV audit", type: "info" });
    }
  };

  const handleDownloadExecutiveReportMd = () => {
    if (!report) return;
    const bestReg = report.demandRegression?.modelComparison?.[0];
    const bestClf = report.highDemandClassification?.modelComparison?.[0];
    const bestTs = report.timeSeriesForecast?.modelComparison?.[0];
    const segs = report.portfolioSegmentation?.segments || [];
    const md = [
      `# Laporan Ringkasan Eksekutif BI — look.u B2B Fashion Intelligence`,
      `Tanggal Ekspor: ${new Date().toISOString()}`,
      `Dataset Resmi: McAuley-Lab/Amazon-Reviews-2023 (Clothing_Shoes_and_Jewelry, UC San Diego — Hou et al., 2024)`,
      ``,
      `## 1. KPI Kinerja 15 Model Machine Learning (Zero Target Leakage)`,
      `- **Dataset Bersih**: ${report.dataSources?.cleanProductsCount ?? 8156} SKU dari ${report.dataSources?.uniqueBrandsCount ?? 4093} brand & ${report.dataSources?.cleanVerifiedReviewsCount ?? 16326} transaksi terverifikasi (38 bulan).`,
      `- **Regresi Permintaan (${bestReg?.model})**: Hold-Out Test R² = **${bestReg?.r2}** (5-Fold CV = ${bestReg?.cvR2Mean}, MAE Log = ${bestReg?.mae}).`,
      `- **Klasifikasi High-Demand (${bestClf?.model})**: Hold-Out ROC-AUC = **${bestClf?.rocAuc}** (F1 Optimal = ${report.highDemandClassification?.thresholdOptimization?.optimalTestF1}, Recall = ${report.highDemandClassification?.thresholdOptimization?.optimalTestRecallPct}%).`,
      `- **Peramalan Deret Waktu (${bestTs?.model})**: Hold-Out MAPE = **${bestTs?.mapePct}%** (Rolling CV MAPE = ${bestTs?.rollingCvMapePct}%, ADF p = ${report.timeSeriesForecast?.stationarityTest?.pValue ?? 0.0061}).`,
      `- **Segmentasi Portofolio K-Means (k=4)**: Silhouette = **${report.portfolioSegmentation?.silhouetteScore ?? 0.2849}**, DBI = **${report.portfolioSegmentation?.daviesBouldinIndex ?? 1.1204}**.`,
      `- **Elastisitas Harga Log-Linear (Ridge)**: β = **${report.demandRegression?.logPriceElasticityBeta ?? -0.5874}**.`,
      ``,
      `## 2. Distribusi 4 Klaster Portofolio K-Means`,
      ...segs.map(
        (s: any) =>
          `- **${s.segmentName}**: ${s.skuCount} SKU (${s.sharePct}%) · Med Harga $${s.medianPriceUsd} · Avg Rating ${s.avgRating} · Strategi: ${s.recommendedStrategy}`
      ),
      ``,
      `## 3. Pendalaman Pembeli RFE, Market Basket Apriori, CQR Quantile & Inventori Enterprise`,
      `- **Segmentasi Pembeli RFE-Tenure (${report.buyerRfmSegmentation?.datasetScope?.uniqueVerifiedBuyers ?? 2738} user_id)**: Silhouette = **${report.buyerRfmSegmentation?.silhouetteScore ?? 0.3445}**, Repeat Buyer = **${report.buyerRfmSegmentation?.datasetScope?.repeatBuyersPct ?? 71.1}%**, Power Buyers (13,0%) menyumbang **${report.buyerRfmSegmentation?.segments?.[0]?.txSharePct ?? 52.2}%** transaksi.`,
      `- **Market Basket Apriori**: Top Lift Departemen **${report.marketBasketAssociation?.departmentSlotRules?.[0]?.lift ?? 1.914}×** & Lintas-Brand **Carhartt → Levi's (3,661×)**.`,
      `- **Split Conformal Quantile CQR (P10–P90)**: Test Coverage naik dari ${report.quantileConformalForecast?.testMetrics?.rawQuantileCoveragePct ?? 71.69}% → **${report.quantileConformalForecast?.testMetrics?.cqrCoveragePct ?? 79.78}%** (target 80%).`,
      `- **ABC–XYZ & EOQ Enterprise**: Sel **AX** (22,8% SKU) menyumbang **57,1%** potensi omzet; mendukung Service Level dinamis **90% / 95% / 99%**, EOQ, ROP, DOI & Upload CSV.`,
      ``,
      `## 4. Pilar Pendalaman Hybrid RAG RRF, UI/UX KLM-GOMS & Tata Kelola`,
      `- **3-Stage Hybrid RAG RRF (k=60, 36/36 Live 256-d Vektor)**: **0,0% Hallucination Rate**, **NDCG@5 = 0,8440**, **MRR = 0,8415**, **Precision@5 = 99,69%**, **100% Budget Fit**, **100% End-to-End LLM Faithfulness**, rerata latensi **1,49 ms**.`,
      `- **UI/UX Terapan Dua Portal**: Reduksi klik **KLM-GOMS −68,7%** (43→13 klik) & waktu **−64,8%**, verifikasi **W3C WCAG 2.1 8/8 lulus** (maks **18,42:1** AAA), mean severity 10 Heuristik **0,20/4,00**.`,
      `- **Anti-Leakage Guard**: **LOLOS** (Maks |r| fitur-fitur = ${report.edaAndCorrelations?.maxFeaturePairAbsR ?? 0.4123}).`,
    ].join("\n");
    downloadTextFile("LAPORAN_EKSEKUTIF_BI_LOOKU.md", md, "text/markdown;charset=utf-8");
    addToast({ title: "Laporan Eksekutif BI (.md) berhasil diunduh", type: "success" });
  };

  const handleDownloadInventoryCsv = () => {
    if (!invResult) return;
    const header =
      "sku_id,brand,product_name,status,projected_demand,current_stock,safety_stock,reorder_point,recommended_restock,excess_stock,doi_days,revenue_at_risk_usd,overstock_value_usd";
    const lines = (invResult.rows || []).map((it) => {
      const a = it.assessment;
      const safe = it.name.replace(/"/g, "'");
      return `${it.skuId},"${it.brand}","${safe}",${a.status},${a.scaledHorizonDemand},${a.currentStockUnits},${a.safetyStock},${a.reorderPoint},${a.recommendedRestockUnits},${a.excessStockUnits},${a.daysOfInventory ?? ""},${a.revenueAtRiskUsd},${a.overstockValueUsd}`;
    });
    downloadTextFile(
      "AUDIT_STOK_VS_PERMINTAAN_LOOKU.csv",
      [header, ...lines].join("\n"),
      "text/csv;charset=utf-8"
    );
    addToast({ title: "Hasil audit stok CSV berhasil diunduh", type: "success" });
  };

  const handleDownloadSimBrief = () => {
    if (!simPrimary) return;
    const lines = [
      `# Executive Decision Brief — Simulator SKU A vs B (look.u)`,
      `Horizon: ${simHorizon} Hari | Diskon: ${simDiscount}% | Momen: ${simPrimary.scenario.momentLabel}`,
      ``,
      `## SKU A: ${simPrimary.sku.brand} — ${simPrimary.sku.name} (${simPrimary.sku.id})`,
      `- Harga Efektif: $${simPrimary.mlInference.effectivePriceUsd} | Rating: ${simPrimary.sku.rating}`,
      `- Proyeksi Permintaan: ${simPrimary.mlInference.projectedHorizonDemandIndex} indeks (${simPrimary.mlInference.highDemandProbPct}% High-Demand)`,
      `- Klaster K-Means: ${simPrimary.mlInference.portfolioSegment}`,
      ...(simPrimary.inventoryAssessment
        ? [
            `- Evaluasi Stok (${simPrimary.inventoryAssessment.currentStockUnits} unit): **${simPrimary.inventoryAssessment.statusLabel}** (ROP: ${simPrimary.inventoryAssessment.reorderPoint}, Rekomendasi Restock: ${simPrimary.inventoryAssessment.recommendedRestockUnits})`,
          ]
        : []),
    ];
    if (simComparison) {
      lines.push(
        ``,
        `## SKU B: ${simComparison.sku.brand} — ${simComparison.sku.name} (${simComparison.sku.id})`,
        `- Harga Efektif: $${simComparison.mlInference.effectivePriceUsd} | Rating: ${simComparison.sku.rating}`,
        `- Proyeksi Permintaan: ${simComparison.mlInference.projectedHorizonDemandIndex} indeks (${simComparison.mlInference.highDemandProbPct}% High-Demand)`,
        `- Klaster K-Means: ${simComparison.mlInference.portfolioSegment}`,
        ...(simComparison.inventoryAssessment
          ? [
              `- Evaluasi Stok (${simComparison.inventoryAssessment.currentStockUnits} unit): **${simComparison.inventoryAssessment.statusLabel}** (ROP: ${simComparison.inventoryAssessment.reorderPoint}, Rekomendasi Restock: ${simComparison.inventoryAssessment.recommendedRestockUnits})`,
            ]
          : [])
      );
    }
    if (simVerdict) {
      lines.push(
        ``,
        `## Putusan Alokasi Manajemen`,
        `- Ringkasan: ${simVerdict.summary}`,
        `- Rekomendasi: ${simVerdict.allocationRecommendation}`
      );
    }
    downloadTextFile(`DECISION_BRIEF_${simPrimary.sku.id}.md`, lines.join("\n"), "text/markdown;charset=utf-8");
    addToast({ title: "Decision Brief (.md) berhasil diunduh", type: "success" });
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/auth", { method: "DELETE" });
    } finally {
      setIsAuthenticated(false);
    }
  };

  // Filtered executive SKU options for simulator select (max 120 options for snappy dropdown)
  const filteredSkuOptions = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    const list = q
      ? catalogSummaries.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.brand.toLowerCase().includes(q) ||
            s.id.toLowerCase().includes(q) ||
            s.subgroup.toLowerCase().includes(q)
        )
      : [...catalogSummaries].sort((a, b) => b.mlHighDemandProbPct - a.mlHighDemandProbPct);

    const sliced = list.slice(0, 120);
    // Ensure currently selected A & B are always present
    for (const id of [skuIdA, skuIdB]) {
      if (id && !sliced.some((s) => s.id === id)) {
        const found = catalogSummaries.find((s) => s.id === id);
        if (found) sliced.unshift(found);
      }
    }
    return sliced;
  }, [catalogSummaries, skuSearch, skuIdA, skuIdB]);

  const simChartRows = useMemo(() => {
    const rows: Array<{
      skuId: string;
      label: string;
      projectedDemand: number;
      currentStock: number;
      reorderPoint: number;
      status: "UNDERSTOCK" | "OPTIMAL" | "OVERSTOCK";
    }> = [];
    if (simPrimary) {
      rows.push({
        skuId: simPrimary.sku.id,
        label: `SKU A · ${simPrimary.sku.brand}`,
        projectedDemand:
          simPrimary.inventoryAssessment?.scaledHorizonDemand ??
          Math.round(simPrimary.mlInference.projectedHorizonDemandIndex * simScale),
        currentStock: simPrimary.inventoryAssessment?.currentStockUnits ?? 0,
        reorderPoint: simPrimary.inventoryAssessment?.reorderPoint ?? 0,
        status: simPrimary.inventoryAssessment?.status ?? "OPTIMAL",
      });
    }
    if (simComparison) {
      rows.push({
        skuId: simComparison.sku.id,
        label: `SKU B · ${simComparison.sku.brand}`,
        projectedDemand:
          simComparison.inventoryAssessment?.scaledHorizonDemand ??
          Math.round(simComparison.mlInference.projectedHorizonDemandIndex * simScale),
        currentStock: simComparison.inventoryAssessment?.currentStockUnits ?? 0,
        reorderPoint: simComparison.inventoryAssessment?.reorderPoint ?? 0,
        status: simComparison.inventoryAssessment?.status ?? "OPTIMAL",
      });
    }
    return rows;
  }, [simPrimary, simComparison, simScale]);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#141414] flex flex-col items-center justify-center gap-3 text-white">
        <div className="w-7 h-7 border-2 border-white border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-white/60">Memverifikasi sesi portal eksekutif...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <AdminLoginView
        onSuccess={() => setIsAuthenticated(true)}
        contextNotice={contextNotice}
      />
    );
  }

  const bestReg = report?.demandRegression?.modelComparison?.[0];
  const bestClf = report?.highDemandClassification?.modelComparison?.[0];
  const bestTs = report?.timeSeriesForecast?.modelComparison?.[0];
  const thresholdOpt = report?.highDemandClassification?.thresholdOptimization;
  const segments = report?.portfolioSegmentation?.segments || [];
  const artifacts = report?.modelCard?.artifacts || {};
  const libraries = report?.modelCard?.libraries || {};

  const navItems = (Object.keys(SECTION_META) as ExecutiveSection[]).map((id) => ({
    id,
    ...SECTION_META[id],
  }));

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#141414] text-white select-none">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="font-sans font-semibold text-xl tracking-[-0.04em] text-white">
            look<span className="text-[#B85D3B]">.</span>u
          </span>
          <span className="px-2 py-0.5 rounded bg-white/10 border border-white/10 text-[10px] font-mono uppercase tracking-wider text-[#F0B499]">
            Exec BI
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg hover:bg-white/10 text-white/70 cursor-pointer"
          aria-label="Tutup Navigasi"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Sidebar Navigation Groups */}
      <nav aria-label="Navigasi Portal Eksekutif" className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        <div className="space-y-1">
          <div className="px-3 pb-1.5 text-[10px] font-mono uppercase tracking-[0.12em] text-white/40">
            Analitik Eksekutif
          </div>
          {navItems
            .filter((n) => n.group === "primary")
            .map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                    active
                      ? "bg-white text-[#141414] font-semibold shadow-sm"
                      : "text-white/70 hover:text-white hover:bg-white/[0.07]"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#B85D3B]" : "text-white/55"}`} />
                  <span className="truncate">{item.title}</span>
                </button>
              );
            })}
        </div>

        <div className="space-y-1">
          <div className="px-3 pb-1.5 text-[10px] font-mono uppercase tracking-[0.12em] text-white/40">
            Validasi &amp; Laporan
          </div>
          {navItems
            .filter((n) => n.group === "governance")
            .map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                    active
                      ? "bg-white text-[#141414] font-semibold shadow-sm"
                      : "text-white/70 hover:text-white hover:bg-white/[0.07]"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#B85D3B]" : "text-white/55"}`} />
                  <span className="truncate">{item.title}</span>
                </button>
              );
            })}
        </div>

        {/* Governance Quick Status Pill inside Sidebar */}
        <div className="mx-1.5 p-3.5 rounded-2xl bg-white/[0.05] border border-white/10 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-white/60">Anti-Leakage</span>
            <span className="font-mono text-[#A7E0BE] font-semibold">LOLOS</span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-white/60">Dataset Aktif</span>
            <span className="font-mono text-white/90">8.156 SKU</span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-white/60">Hybrid RAG</span>
            <span className="font-mono text-[#A7E0BE] font-semibold">0% Halusinasi</span>
          </div>
        </div>
      </nav>

      {/* Sidebar Bottom Controls */}
      <div className="p-3 border-t border-white/10 space-y-1.5 shrink-0">
        <Link
          href="/"
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-white/70 hover:text-white hover:bg-white/[0.07] transition-colors"
        >
          <span>Lihat Portal Publik</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-red-300/85 hover:text-red-200 hover:bg-red-500/15 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Keluar Sesi Admin</span>
        </button>
      </div>
    </div>
  );

  const meta = SECTION_META[activeSection];

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#141414] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen border-r border-black/10 z-30 print:hidden">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
          <div className="w-72 max-w-[82vw] h-full shadow-2xl">{SidebarContent}</div>
          <button
            type="button"
            className="flex-1 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Tutup Overlay"
          />
        </div>
      )}

      {/* Main Executive Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Command Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-black/[0.08] print:static print:border-b-2">
          <div className="px-4 sm:px-7 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-black/10 hover:bg-black/[0.04] cursor-pointer print:hidden"
                aria-label="Buka Menu Sidebar"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="font-semibold tracking-tight text-base sm:text-lg text-[#141414] truncate leading-tight">
                  {meta.title}
                </h1>
                <p className="text-[11px] text-[#66635E] truncate hidden sm:block">
                  {meta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 print:hidden">
              <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EDF5F0] border border-[#1F5E3B]/20 text-[11px] font-medium text-[#1F5E3B]">
                <ShieldCheck className="w-3.5 h-3.5" />
                UCSD Amazon 2023 · Zero-Leakage
              </span>
              <button
                type="button"
                onClick={() => void loadExecutiveData()}
                className="h-9 px-3 rounded-lg border border-black/12 bg-white hover:border-[#141414] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Muat Ulang Data BI"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingBi ? "animate-spin" : ""}`} />
                <span className="hidden sm:inline">Muat Ulang</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="h-9 px-3 rounded-lg border border-black/12 bg-white hover:border-[#141414] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Cetak atau Simpan PDF ringkasan tab aktif"
                aria-label="Cetak atau simpan PDF laporan eksekutif"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Cetak / PDF</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadExecutiveReportMd}
                disabled={!report}
                className="h-9 px-3.5 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] disabled:opacity-45 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Laporan BI (.md)</span>
              </button>
            </div>
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 p-4 sm:p-7 max-w-[1440px] w-full mx-auto space-y-6">
          {biError && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{biError}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadExecutiveData()}
                className="px-3 py-1.5 rounded-lg bg-red-700 text-white font-medium cursor-pointer self-start sm:self-auto"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {loadingBi && !report ? (
            <div className="rounded-2xl bg-white border border-black/[0.08] p-16 text-center space-y-3">
              <div className="w-7 h-7 border-2 border-[#141414] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-[#66635E]">Memuat data Business Intelligence &amp; 15 Model ML...</p>
            </div>
          ) : null}

          {/* ============================================================== */}
          {/* SECTION 1: RINGKASAN EKSEKUTIF (MULTI-CHART C-LEVEL OVERVIEW)  */}
          {/* ============================================================== */}
          {report && activeSection === "overview" && (
            <div className="space-y-6">
              {/* Executive KPI Strip */}
              <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-white border border-black/[0.08] p-5 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#66635E]">Portofolio Bersih (CRISP-DM)</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#FAF9F7] border border-black/[0.08] text-[10px] font-mono text-[#141414]">
                      5 Kategori
                    </span>
                  </div>
                  <div className="font-mono font-bold text-2xl sm:text-3xl text-[#141414] tabular-nums">
                    {(report.dataSources?.cleanProductsCount ?? 8156).toLocaleString("id-ID")} SKU
                  </div>
                  <div className="text-[11px] text-[#66635E]">
                    <span className="font-mono font-semibold text-[#141414]">
                      {(report.dataSources?.uniqueBrandsCount ?? 4093).toLocaleString("id-ID")}
                    </span>{" "}
                    brand · 16.326 transaksi terverifikasi
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-black/[0.08] p-5 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#66635E]">Regresi Permintaan (Stacking)</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#EDF5F0] text-[10px] font-mono font-semibold text-[#1F5E3B]">
                      +0,0706 FE
                    </span>
                  </div>
                  <div className="font-mono font-bold text-2xl sm:text-3xl text-[#1F5E3B] tabular-nums">
                    R² {bestReg?.r2 ?? "0.5456"}
                  </div>
                  <div className="text-[11px] text-[#66635E]">
                    5-Fold CV <span className="font-mono text-[#141414]">{bestReg?.cvR2Mean ?? "0.5205"}</span> · MAE Log{" "}
                    <span className="font-mono text-[#141414]">{bestReg?.mae ?? "1.1766"}</span>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-black/[0.08] p-5 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#66635E]">Klasifikasi High-Demand</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#EDF5F0] text-[10px] font-mono font-semibold text-[#1F5E3B]">
                      Recall {thresholdOpt?.optimalTestRecallPct ?? "69.6"}%
                    </span>
                  </div>
                  <div className="font-mono font-bold text-2xl sm:text-3xl text-[#141414] tabular-nums">
                    AUC {bestClf?.rocAuc ?? "0.7821"}
                  </div>
                  <div className="text-[11px] text-[#66635E]">
                    F1 Optimal <span className="font-mono text-[#141414]">{thresholdOpt?.optimalTestF1 ?? "0.5493"}</span> · Threshold{" "}
                    <span className="font-mono text-[#141414]">{thresholdOpt?.optimalThreshold ?? "0.26"}</span>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-black/[0.08] p-5 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#66635E]">Peramalan Holt-Winters</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#FDF3EE] text-[10px] font-mono font-semibold text-[#B85D3B]">
                      ADF p=0,0061
                    </span>
                  </div>
                  <div className="font-mono font-bold text-2xl sm:text-3xl text-[#B85D3B] tabular-nums">
                    MAPE {bestTs?.mapePct ?? "6.76"}%
                  </div>
                  <div className="text-[11px] text-[#66635E]">
                    Rolling CV <span className="font-mono text-[#141414]">{bestTs?.rollingCvMapePct ?? "6.93"}%</span> · 38 bln + 6 bln CI
                  </div>
                </div>
              </section>

              {/* Row 1: Hero Time-Series Area Chart + K-Means Portfolio Donut */}
              <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-7 rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#B85D3B]">
                        Backtesting Empiris 38 Bulan + Proyeksi +6 Bulan (95% CI)
                      </p>
                      <h2 className="font-semibold text-base text-[#141414] mt-0.5">
                        Tren Volume Transaksi Terverifikasi &amp; Holt-Winters Forecast
                      </h2>
                    </div>
                    <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-[#FAF9F7] border border-black/[0.08] text-[#66635E] shrink-0">
                      Retrainable 2026+
                    </span>
                  </div>
                  <SalesForecastAreaChart
                    historical={report.timeSeriesForecast?.historicalMonthly || []}
                    forecast={report.timeSeriesForecast?.futureForecast6m || []}
                    height={285}
                  />
                  <p className="text-[11px] text-[#66635E] leading-relaxed border-t border-black/[0.06] pt-3">
                    Benchmark historis 2020–2023 adalah validasi empiris terukur (bukan ekstrapolasi kosong 5 tahun). Saat diadopsi mitra bisnis 2026+, pipeline menerima data transaksi terbaru secara <i>rolling retraining</i> tiap 3–6 bulan.
                  </p>
                </div>

                <div className="xl:col-span-5 rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#1F5E3B]">
                      K-Means Clustering (k=4 · Silhouette 0,2849)
                    </p>
                    <h2 className="font-semibold text-base text-[#141414] mt-0.5">
                      Komposisi 4 Klaster Portofolio SKU
                    </h2>
                  </div>
                  <PortfolioDonutChart
                    segments={segments}
                    totalSkus={report.dataSources?.cleanProductsCount ?? 8156}
                  />
                </div>
              </section>

              {/* Row 2: 12-Month Seasonality Index + Top 9 SHAP Drivers */}
              <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-6 rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#B85D3B]">
                        Pola Siklis Lintas Tahun (Berlaku 2026+)
                      </p>
                      <h2 className="font-semibold text-base text-[#141414] mt-0.5">
                        Indeks Musiman 12 Bulan (Puncak Des–Jan 1,26×)
                      </h2>
                    </div>
                  </div>
                  <SeasonalityBarChart
                    seasonality={report.timeSeriesForecast?.monthlySeasonality || []}
                    height={265}
                  />
                </div>

                <div className="xl:col-span-6 rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#1F5E3B]">
                      SHAP Explainability (Zero Leakage · TreeSHAP)
                    </p>
                    <h2 className="font-semibold text-base text-[#141414] mt-0.5">
                      9 Faktor Penentu Permintaan Produk (Hijau = Positif, Terakota = Negatif)
                    </h2>
                  </div>
                  <ShapHorizontalBarChart
                    shapItems={report.demandRegression?.shapExplainability?.globalImportance || []}
                    height={265}
                  />
                </div>
              </section>

              {/* Row 3: Price Band Composed Chart + Top Brands/Subgroups */}
              <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-6 rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#66635E]">
                      Elastisitas Harga Log-Linear β = {report.demandRegression?.logPriceElasticityBeta ?? "-0.5874"}
                    </p>
                    <h2 className="font-semibold text-base text-[#141414] mt-0.5">
                      Distribusi Band Harga USD vs Porsi High-Demand (%)
                    </h2>
                  </div>
                  <PriceBandComposedChart
                    priceBands={report.demandRegression?.priceBandAnalysis || []}
                    height={275}
                  />
                </div>

                <div className="xl:col-span-6 rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#66635E]">
                      Benchmark Performa Katalog
                    </p>
                    <h2 className="font-semibold text-base text-[#141414] mt-0.5">
                      Peringkat Sub-Kategori &amp; Brand Paling Kompetitif
                    </h2>
                  </div>
                  <TopBrandsAndSubgroupsChart
                    topBrands={report.topBrands || []}
                    subgroups={report.timeSeriesForecast?.subgroupBenchmarks || []}
                    height={240}
                  />
                </div>
              </section>

              {/* Row 4: Actionable C-Level Strategic Decision Cards */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-[#141414] text-white p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#A7E0BE]">
                      Keputusan 01 · Kesiapan Stok
                    </span>
                    <h3 className="font-semibold text-sm">Cegah Kehabisan Stok Puncak (Des–Jan 1,26×)</h3>
                    <p className="text-xs text-white/70 leading-relaxed">
                      Audit stok gudang Anda langsung terhadap proyeksi ML + Safety Stock (95% Service Level) untuk mendeteksi SKU <b>UNDERSTOCK</b> dan <b>OVERSTOCK</b>.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection("inventory")}
                    className="inline-flex items-center justify-between px-3.5 py-2 rounded-xl bg-white text-[#141414] text-xs font-semibold cursor-pointer hover:bg-[#FAF9F7] transition-colors"
                  >
                    <span>Buka Stok vs Permintaan</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="rounded-2xl bg-white border border-black/[0.08] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#B85D3B]">
                      Keputusan 02 · Alokasi Modal
                    </span>
                    <h3 className="font-semibold text-sm text-[#141414]">Lindungi Margin Flagship ($25–$40 Sweet Spot)</h3>
                    <p className="text-xs text-[#66635E] leading-relaxed">
                      Segmen <b>$25–$40 USD</b> menyumbang porsi High-Demand tertinggi (<b>29,9%</b>). Bandingkan 2 kandidat SKU sebelum alokasi anggaran PO.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection("simulator")}
                    className="inline-flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#FAF9F7] border border-black/12 hover:border-[#141414] text-xs font-semibold text-[#141414] cursor-pointer transition-colors"
                  >
                    <span>Buka Simulator SKU A vs B</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="rounded-2xl bg-white border border-black/[0.08] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#B91C1C]">
                      Keputusan 03 · Mitigasi Risiko
                    </span>
                    <h3 className="font-semibold text-sm text-[#141414]">Audit 550 SKU Quality-Risk (6,7%)</h3>
                    <p className="text-xs text-[#66635E] leading-relaxed">
                      Rating kualitas adalah pendorong SHAP #1 (<b>24,51%</b>). Tahan pengadaan klaster Quality-Risk (avg rating 3,25) sampai perbaikan bahan/sizing tuntas.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection("models")}
                    className="inline-flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#FAF9F7] border border-black/12 hover:border-[#141414] text-xs font-semibold text-[#141414] cursor-pointer transition-colors"
                  >
                    <span>Lihat Validasi 15 Model &amp; Scatter</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 2: PEMBELIAN & PERMINTAAN VS STOK BARANG               */}
          {/* ============================================================== */}
          {report && activeSection === "inventory" && (
            <div className="space-y-6">
              {/* 3-Layer Executive Analytical Framing: Pembelian Historis vs Permintaan ML vs Stok Gudang */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-white border border-black/[0.08] p-4 space-y-1.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#66635E]">
                    Lapisan 1 · Pembelian Historis Aktual
                  </div>
                  <div className="font-semibold text-sm text-[#141414]">
                    16.326 Transaksi Terverifikasi (2020–2023)
                  </div>
                  <p className="text-[11px] text-[#66635E] leading-relaxed">
                    Dataset resmi UCSD Amazon 2023 merekam <i>verified purchase</i> &amp; volume ulasan historis (<code className="font-mono">rating_number</code>) per SKU sebagai basis empiris kecepatan pembelian nyata.
                  </p>
                </div>

                <div className="rounded-2xl bg-white border border-black/[0.08] p-4 space-y-1.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#1F5E3B]">
                    Lapisan 2 · Permintaan Prediktif ML &amp; CQR P10–P90
                  </div>
                  <div className="font-semibold text-sm text-[#141414]">
                    Stacking R² 0,5456 + Quantile CQR ({report?.quantileConformalForecast?.testMetrics?.cqrCoveragePct ?? 79.78}%)
                  </div>
                  <p className="text-[11px] text-[#66635E] leading-relaxed">
                    Proyeksi 30/60/90 hari memadukan musiman 12 bulan (Des–Jan 1,26×), <b>elastisitas harga per kategori</b> (β<sub>c</sub>), serta ketidakpastian per-SKU dari LightGBM Quantile CQR.
                  </p>
                </div>

                <div className="rounded-2xl bg-[#141414] text-white p-4 space-y-1.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#F0B499]">
                    Lapisan 3 · Rasio Cakupan Stok Gudang &amp; EOQ
                  </div>
                  <div className="font-mono font-bold text-lg text-white tabular-nums">
                    {invResult
                      ? `${Math.round((invResult.summary.totalCurrentStock / Math.max(1, invResult.summary.totalProjectedDemand)) * 100)}% Cakupan (${invResult.summary.totalCurrentStock.toLocaleString("id-ID")} / ${Math.round(invResult.summary.totalProjectedDemand).toLocaleString("id-ID")} unit)`
                      : "Menghitung rasio stok..."}
                  </div>
                  <p className="text-[11px] text-white/70 leading-relaxed">
                    Membandingkan stok gudang (input/CSV) terhadap proyeksi ML, <b>Service Level dinamis ({invServiceLevel}%)</b>, ROP, EOQ, dan matriks klasifikasi <b>ABC–XYZ</b>.
                  </p>
                </div>
              </section>

              {/* Control & Upload Card */}
              <section className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-black/[0.06]">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-[#EDF5F0] text-[#1F5E3B] text-[10px] font-mono font-semibold">
                        Analisis Pembelian &amp; Permintaan vs Stok
                      </span>
                      {invSourceMode === "sample" ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#FEF7EA] text-[#C27803] text-[10px] font-medium">
                          Skenario Contoh 8 SKU · Upload CSV Gudang Anda untuk Data Riil
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-[#141414] text-white text-[10px] font-medium">
                          Mode Audit CSV Gudang Aktif
                        </span>
                      )}
                    </div>
                    <h2 className="font-semibold text-base text-[#141414]">
                      Perbandingan Pembelian Historis, Proyeksi Permintaan ML vs Stok Gudang Aktual
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,text/csv"
                      onChange={handleCsvUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-9 px-3.5 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload CSV Stok</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadTemplateCsv}
                      className="h-9 px-3 rounded-lg border border-black/15 bg-white hover:border-[#141414] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Template 10 SKU</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInvSourceMode("sample");
                        void runInventoryAudit({ mode: "sample" });
                      }}
                      className="h-9 px-3 rounded-lg bg-[#FAF9F7] border border-black/10 hover:border-black/30 text-xs font-medium cursor-pointer"
                    >
                      Reset Skenario 8 SKU
                    </button>
                    {invResult && (
                      <button
                        type="button"
                        onClick={handleDownloadInventoryCsv}
                        className="h-9 px-3 rounded-lg bg-[#EDF5F0] text-[#1F5E3B] border border-[#1F5E3B]/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>Ekspor Hasil CSV</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Scenario Parameters */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#66635E] block">Horizon Perencanaan</label>
                    <select
                      value={invHorizon}
                      onChange={(e) => setInvHorizon(Number(e.target.value) as ForecastHorizonDays)}
                      className="w-full h-10 px-2.5 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs font-medium leading-normal truncate"
                    >
                      <option value={30}>30 Hari (1 Bulan)</option>
                      <option value={60}>60 Hari (2 Bulan)</option>
                      <option value={90}>90 Hari (1 Kuartal)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#66635E] block">Momen Musiman</label>
                    <select
                      value={invMoment}
                      onChange={(e) => setInvMoment(e.target.value as RetailMomentKey)}
                      className="w-full h-10 px-2.5 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs font-medium leading-normal truncate"
                    >
                      {MOMENT_OPTIONS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#66635E] block">Simulasi Diskon ({invDiscount}%)</label>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      step={5}
                      value={invDiscount}
                      onChange={(e) => setInvDiscount(Number(e.target.value))}
                      className="w-full accent-[#141414] mt-2.5"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#66635E] block">Lead Time (Hari)</label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={invLeadTime}
                      onChange={(e) => setInvLeadTime(Math.max(1, Math.min(60, Number(e.target.value) || 14)))}
                      className="w-full h-10 px-2.5 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#66635E] block">Service Level (z)</label>
                    <select
                      value={invServiceLevel}
                      onChange={(e) => setInvServiceLevel(Number(e.target.value) as ServiceLevelPct)}
                      className="w-full h-10 px-2.5 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs font-medium leading-normal truncate"
                    >
                      <option value={90}>90% (z = 1,28 · Hemat)</option>
                      <option value={95}>95% (z = 1,65 · Standar)</option>
                      <option value={99}>99% (z = 2,33 · Ketat)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#66635E] block">Kalibrasi Ulasan → Unit</label>
                    <select
                      value={invScale}
                      onChange={(e) => setInvScale(Number(e.target.value))}
                      className="w-full h-10 px-2.5 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs font-medium leading-normal truncate"
                    >
                      <option value={1}>1× (Indeks Ulasan)</option>
                      <option value={5}>5× (1 Ulasan = 5 Unit)</option>
                      <option value={10}>10× (1 Ulasan = 10 Unit)</option>
                    </select>
                  </div>
                </div>

                {invError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                    {invError}
                  </div>
                )}
              </section>

              {loadingInv && !invResult ? (
                <div className="rounded-2xl bg-white border border-black/[0.08] p-12 text-center text-xs text-[#66635E]">
                  Menghitung Safety Stock CQR, EOQ, ROP &amp; selisih stok...
                </div>
              ) : invResult ? (
                <>
                  {/* 4 Inventory KPI Summary Cards */}
                  <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    <div className="rounded-2xl bg-[#FEF2F2] border border-[#B91C1C]/20 p-5">
                      <div className="text-xs font-medium text-[#B91C1C]">Risiko Understock (Restock Segera)</div>
                      <div className="font-mono font-bold text-2xl text-[#141414] mt-1 tabular-nums">
                        {invResult.summary.understockCount} SKU
                      </div>
                      <div className="text-[11px] text-[#B91C1C] mt-1">
                        Total Restock: <b>+{invResult.summary.totalRecommendedRestock.toLocaleString("id-ID")} unit</b>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#EDF5F0] border border-[#1F5E3B]/20 p-5">
                      <div className="text-xs font-medium text-[#1F5E3B]">Status Optimal (Aman)</div>
                      <div className="font-mono font-bold text-2xl text-[#141414] mt-1 tabular-nums">
                        {invResult.summary.optimalCount} SKU
                      </div>
                      <div className="text-[11px] text-[#1F5E3B] mt-1">
                        Stok selaras target siklus {invResult.horizonDays} hari
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#FEF7EA] border border-[#C27803]/20 p-5">
                      <div className="text-xs font-medium text-[#C27803]">Surplus Overstock (Bundling/Promo)</div>
                      <div className="font-mono font-bold text-2xl text-[#141414] mt-1 tabular-nums">
                        {invResult.summary.overstockCount} SKU
                      </div>
                      <div className="text-[11px] text-[#C27803] mt-1">
                        Kelebihan: <b>{invResult.summary.totalExcessStock.toLocaleString("id-ID")} unit</b>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white border border-black/[0.08] p-5">
                      <div className="text-xs font-medium text-[#66635E]">Eksposur Nilai Risiko &amp; Modal</div>
                      <div className="font-mono font-bold text-xl text-[#141414] mt-1 tabular-nums">
                        {fmtUsd(invResult.summary.totalRevenueAtRiskUsd)} <span className="text-xs font-normal text-[#B91C1C]">At-Risk</span>
                      </div>
                      <div className="text-[11px] text-[#66635E] mt-1 font-mono">
                        Overstock: {fmtUsd(invResult.summary.totalOverstockValueUsd)} ({fmtIdrFromUsd(invResult.summary.totalOverstockValueUsd)})
                      </div>
                    </div>
                  </section>

                  {/* Multi-Series Grouped Bar Chart: Projected Demand vs Current Stock vs ROP */}
                  <section className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#B85D3B]">
                          Visualisasi Perbandingan Multi-Variabel
                        </p>
                        <h3 className="font-semibold text-base text-[#141414]">
                          Proyeksi Permintaan ML vs Stok Gudang Aktual vs Reorder Point (ROP)
                        </h3>
                      </div>
                      <span className="text-[11px] font-mono text-[#66635E]">
                        Service Level {invResult.serviceLevelPct ?? invServiceLevel}% · CQR Quantile σᵢ Per-SKU
                      </span>
                    </div>
                    <DemandVsStockGroupedChart
                      rows={(invResult.rows || []).map((it) => ({
                        skuId: it.skuId,
                        label: it.brand,
                        projectedDemand: it.assessment.scaledHorizonDemand,
                        currentStock: it.assessment.currentStockUnits,
                        reorderPoint: it.assessment.reorderPoint,
                        status: it.assessment.status,
                      }))}
                      height={290}
                    />
                  </section>

                  {/* Prioritized Executive Action Table */}
                  <section className="rounded-2xl bg-white border border-black/[0.08] overflow-hidden">
                    <div className="px-5 py-4 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-sm text-[#141414]">
                          Tabel Prioritas Keputusan Inventori ({(invResult.rows || []).length} SKU Dievaluasi)
                        </h3>
                        <p className="text-[11px] text-[#66635E]">
                          Dilengkapi klasifikasi <b>ABC–XYZ</b>, rentang ketidakpastian <b>CQR P10–P90</b>, <b>EOQ</b> (unit/PO), serta <b>Safety Stock / ROP</b> per-SKU.
                        </p>
                      </div>
                    </div>
                    <div className="sm:hidden px-4 py-1.5 bg-[#FAF9F7] border-b border-black/[0.05] text-[10px] font-mono text-[#66635E] flex items-center justify-between print:hidden">
                      <span>← Geser tabel secara horizontal →</span>
                      <span>7 kolom</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-[#FAF9F7] text-[#66635E] border-b border-black/[0.06]">
                          <tr>
                            <th className="py-3 px-4 font-semibold">SKU &amp; Brand</th>
                            <th className="py-3 px-2.5 font-semibold">
                              Status &amp; Kelas
                              <InfoTooltip
                                term="Matriks ABC–XYZ"
                                explanation="ABC mengelompokkan kontribusi omzet (A = tertinggi), sedangkan XYZ mengelompokkan kestabilan permintaan (X = paling stabil, Z = paling fluktuatif)."
                                align="left"
                              />
                            </th>
                            <th className="py-3 px-3 font-semibold text-right">
                              Proyeksi (P10–P90)
                              <InfoTooltip
                                term="Interval CQR P10–P90"
                                explanation="Rentang prediksi permintaan pesimistis (P10) hingga optimistis (P90) terkalibrasi Split Conformal CQR (cakupan 79,78% vs target 80%)."
                              />
                            </th>
                            <th className="py-3 px-3 font-semibold text-right">Stok</th>
                            <th className="py-3 px-3 font-semibold text-right">
                              SS / ROP / EOQ
                              <InfoTooltip
                                term="Safety Stock, ROP & EOQ"
                                explanation="SS = stok pengaman anti-kehabisan; ROP = batas stok untuk mulai pesan ulang; EOQ = jumlah unit paling hemat biaya per satu kali PO."
                              />
                            </th>
                            <th className="py-3 px-3 font-semibold text-right">
                              DOI
                              <InfoTooltip
                                term="Days of Inventory (DOI)"
                                explanation="Estimasi berapa hari stok gudang saat ini mampu bertahan pada laju permintaan harian yang diprediksi model ML."
                                align="right"
                              />
                            </th>
                            <th className="py-3 px-4 font-semibold">Rekomendasi Manajemen</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/[0.05]">
                          {(invResult.rows || []).map((it) => {
                            const a = it.assessment;
                            const pill =
                              a.status === "UNDERSTOCK"
                                ? "bg-[#FEF2F2] text-[#B91C1C] border-[#B91C1C]/20"
                                : a.status === "OVERSTOCK"
                                ? "bg-[#FEF7EA] text-[#C27803] border-[#C27803]/20"
                                : "bg-[#EDF5F0] text-[#1F5E3B] border-[#1F5E3B]/20";
                            return (
                              <tr key={it.skuId} className="hover:bg-[#FAF9F7]/70">
                                <td className="py-3 px-4 max-w-[230px]">
                                  <div className="font-semibold text-[#141414] truncate">{it.brand}</div>
                                  <div className="text-[11px] text-[#66635E] truncate">{it.name}</div>
                                  <div className="text-[10px] font-mono text-[#8E8A84]">
                                    {it.skuId} · ${it.priceUsd} · ★ {it.rating}
                                  </div>
                                </td>
                                <td className="py-3 px-2.5 whitespace-nowrap space-y-1">
                                  <div>
                                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${pill}`}>
                                      {a.status}
                                    </span>
                                  </div>
                                  <div className="text-[10px] font-mono text-[#66635E]">
                                    Kelas <b className="text-[#141414]">{a.abcXyzCell || "BY"}</b> · CV {a.skuUncertaintyCv ?? 0.25}
                                  </div>
                                </td>
                                <td className="py-3 px-3 text-right font-mono tabular-nums">
                                  <div className="font-semibold text-[#141414]">{a.scaledHorizonDemand.toLocaleString("id-ID")}</div>
                                  <div className="text-[10px] text-[#8E8A84]">
                                    [{a.cqrP10Horizon?.toLocaleString("id-ID") ?? "—"}–{a.cqrP90Horizon?.toLocaleString("id-ID") ?? "—"}]
                                  </div>
                                </td>
                                <td className="py-3 px-3 text-right font-mono tabular-nums">
                                  {a.currentStockUnits.toLocaleString("id-ID")}
                                </td>
                                <td className="py-3 px-3 text-right font-mono text-[#66635E] tabular-nums">
                                  <div>{a.safetyStock} / <b className="text-[#141414]">{a.reorderPoint}</b></div>
                                  <div className="text-[10px] text-[#1F5E3B]">EOQ {a.eoqUnits ?? "—"}</div>
                                </td>
                                <td className="py-3 px-3 text-right font-mono tabular-nums">
                                  {a.daysOfInventory !== null ? `${a.daysOfInventory} hr` : "—"}
                                </td>
                                <td className="py-3 px-4 text-[11px] text-[#4A4844] max-w-[270px]">
                                  {a.actionSummary}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* ABC-XYZ 3x3 Strategic Portfolio Matrix (8,156 Clean SKUs) */}
                  {report?.abcXyzInventoryMatrix?.matrixCells && (
                    <section className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#1F5E3B]">
                            Matriks Strategi Persediaan Enterprise (8.156 SKU Bersih)
                          </p>
                          <h3 className="font-semibold text-base text-[#141414]">
                            Klasifikasi ABC (Pareto Omzet ML) × XYZ (Volatilitas Quantile CQR)
                          </h3>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] font-mono">
                          {(report.abcXyzInventoryMatrix.abcSummary || []).map((a: any) => (
                            <span key={a.abcClass} className="px-2 py-0.5 rounded-full bg-[#FAF9F7] border border-black/[0.08] text-[#141414]">
                              <b>{a.abcClass}</b>: {a.skuSharePct}% SKU → {a.revenueSharePct}% omzet
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {(report.abcXyzInventoryMatrix.matrixCells || []).map((c: any) => {
                          const tone =
                            c.cell === "AX"
                              ? "bg-[#141414] text-white border-[#141414]"
                              : c.abcClass === "A"
                              ? "bg-[#EDF5F0] text-[#141414] border-[#1F5E3B]/25"
                              : c.cell === "CZ"
                              ? "bg-[#FEF2F2] text-[#141414] border-[#B91C1C]/20"
                              : "bg-[#FAF9F7] text-[#141414] border-black/[0.08]";
                          const subTone = c.cell === "AX" ? "text-white/75" : "text-[#66635E]";
                          return (
                            <div key={c.cell} className={`rounded-xl border p-3.5 space-y-1.5 ${tone}`}>
                              <div className="flex items-center justify-between">
                                <span className="font-mono font-bold text-sm">{c.cell}</span>
                                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${c.cell === "AX" ? "bg-white/15 text-[#F0B499]" : "bg-white border border-black/10 text-[#141414]"}`}>
                                  SL {c.recommendedServiceLevel} · {c.revenueSharePct}% Omzet
                                </span>
                              </div>
                              <div className="text-xs font-semibold">{c.policyTitle}</div>
                              <div className={`text-[11px] font-mono ${subTone}`}>
                                {c.skuCount.toLocaleString("id-ID")} SKU ({c.skuSharePct}%) · Median ${c.medianPriceUsd}
                              </div>
                              <p className={`text-[11px] leading-relaxed ${subTone}`}>{c.policyDetail}</p>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Supply Chain Method Transparency */}
                  <section className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-4 text-xs text-[#66635E] flex items-start gap-3">
                    <Info className="w-4 h-4 text-[#141414] shrink-0 mt-0.5" />
                    <div className="space-y-1 leading-relaxed">
                      <strong className="text-[#141414]">Metodologi Supply Chain Enterprise (Chopra &amp; Meindl; Heizer &amp; Render; Romano et al., 2019):</strong>{" "}
                      Setiap SKU menggunakan volatilitas permintaan individual dari <b>Split Conformal Quantile Regression (CQR P10–P90, cakupan uji {report?.quantileConformalForecast?.testMetrics?.cqrCoveragePct ?? 79.78}%)</b> dan elastisitas harga per kategori (β<sub>c</sub>):{" "}
                      <code className="font-mono text-[#141414]">Safety Stock = z(SL) × σᵢ × √L</code>,{" "}
                      <code className="font-mono text-[#141414]">ROP = (d̄ × L) + SS</code>,{" "}
                      <code className="font-mono text-[#141414]">EOQ = √(2·D·S / H)</code>, serta{" "}
                      <code className="font-mono text-[#141414]">DOI = Stok / d̄</code>.
                    </div>
                  </section>
                </>
              ) : null}
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 2B: PEMBELI RFM, MARKET BASKET & ELASTISITAS           */}
          {/* ============================================================== */}
          {report && activeSection === "buyers" && (
            <BuyerAndBasketHub report={report} />
          )}

          {/* ============================================================== */}
          {/* SECTION 3: SIMULATOR SKU A VS B (EXECUTIVE DECISION TOOL)      */}
          {/* ============================================================== */}
          {report && activeSection === "simulator" && (
            <div className="space-y-6">
              {/* Executive Selector & Scenario Panel (NO raw 1,000-SKU packshot grid!) */}
              <section className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/[0.06]">
                  <div>
                    <h2 className="font-semibold text-base text-[#141414]">
                      Konfigurasi Komparasi Kandidat SKU A vs SKU B
                    </h2>
                    <p className="text-xs text-[#66635E]">
                      Pilih 2 SKU dari 1.000 SKU terindeks untuk simulasi elastisitas diskon (β = -0,5874), momen musiman &amp; skenario stok.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadSimBrief}
                    disabled={!simPrimary}
                    className="h-9 px-3.5 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] disabled:opacity-45 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Unduh Decision Brief (.md)</span>
                  </button>
                </div>

                {/* Quick Filter + Selectors */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-4 space-y-1.5">
                    <label className="text-[11px] font-semibold text-[#66635E] block">
                      Filter Pencarian SKU (Brand / ASIN / Sub-Kategori)
                    </label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#8E8A84] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={skuSearch}
                        onChange={(e) => setSkuSearch(e.target.value)}
                        placeholder="Ketik mis. Skechers, Jeans, B07..."
                        className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs outline-none focus:border-[#141414]"
                      />
                    </div>
                  </div>
                  <div className="lg:col-span-4 space-y-1.5">
                    <label className="text-[11px] font-semibold text-[#141414] block">
                      Kandidat SKU A (Utama)
                    </label>
                    <select
                      value={skuIdA}
                      onChange={(e) => setSkuIdA(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white border border-black/15 text-xs font-medium"
                    >
                      {filteredSkuOptions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.brand} · {s.name.slice(0, 42)} (${s.priceUsd} · {s.mlHighDemandProbPct}%)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="lg:col-span-4 space-y-1.5">
                    <label className="text-[11px] font-semibold text-[#141414] block">
                      Kandidat SKU B (Pembanding)
                    </label>
                    <select
                      value={skuIdB}
                      onChange={(e) => setSkuIdB(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white border border-black/15 text-xs font-medium"
                    >
                      {filteredSkuOptions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.brand} · {s.name.slice(0, 42)} (${s.priceUsd} · {s.mlHighDemandProbPct}%)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Parameter Sliders & What-If Stock */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2 border-t border-black/[0.06]">
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#66635E] block">Horizon</label>
                    <select
                      value={simHorizon}
                      onChange={(e) => setSimHorizon(Number(e.target.value) as ForecastHorizonDays)}
                      className="w-full h-9 px-2 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs"
                    >
                      <option value={30}>30 Hari</option>
                      <option value={60}>60 Hari</option>
                      <option value={90}>90 Hari</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#66635E] block">Momen Musiman</label>
                    <select
                      value={simMoment}
                      onChange={(e) => setSimMoment(e.target.value as RetailMomentKey)}
                      className="w-full h-9 px-2 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs"
                    >
                      {MOMENT_OPTIONS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#66635E] block">Diskon ({simDiscount}%)</label>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      step={5}
                      value={simDiscount}
                      onChange={(e) => setSimDiscount(Number(e.target.value))}
                      className="w-full accent-[#141414] mt-2"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#66635E] block">Stok Gudang SKU A</label>
                    <input
                      type="number"
                      min={0}
                      value={simStockA}
                      onChange={(e) => setSimStockA(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#66635E] block">Stok Gudang SKU B</label>
                    <input
                      type="number"
                      min={0}
                      value={simStockB}
                      onChange={(e) => setSimStockB(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#66635E] block">Skala &amp; Lead Time</label>
                    <div className="flex gap-1.5">
                      <select
                        value={simScale}
                        onChange={(e) => setSimScale(Number(e.target.value))}
                        className="w-1/2 h-9 px-1.5 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs font-mono"
                      >
                        <option value={1}>1×</option>
                        <option value={5}>5×</option>
                        <option value={10}>10×</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={simLeadTime}
                        onChange={(e) => setSimLeadTime(Math.max(1, Number(e.target.value) || 14))}
                        className="w-1/2 h-9 px-2 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs font-mono"
                        title="Lead time supplier (hari)"
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* Verdict Allocation Banner */}
              {simVerdict && (
                <section className="rounded-2xl bg-[#141414] text-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#A7E0BE]">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>PUTUSAN ALOKASI EKSEKUTIF ({loadingSim ? "Menghitung..." : "Live ML"})</span>
                    </div>
                    <h3 className="font-semibold text-base">{simVerdict.summary}</h3>
                    <p className="text-xs text-white/75 leading-relaxed">{simVerdict.allocationRecommendation}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="rounded-xl bg-white/10 px-3.5 py-2 text-center">
                      <div className="text-[10px] text-white/60">Unggul Permintaan</div>
                      <div className="font-mono font-bold text-sm text-[#A7E0BE]">SKU {simVerdict.winnerDemand}</div>
                    </div>
                    <div className="rounded-xl bg-white/10 px-3.5 py-2 text-center">
                      <div className="text-[10px] text-white/60">Unggul Gross Index</div>
                      <div className="font-mono font-bold text-sm text-[#F0B499]">SKU {simVerdict.winnerGrossIndex}</div>
                    </div>
                  </div>
                </section>
              )}

              {/* Side-by-Side Executive Comparison Cards */}
              {simPrimary && (
                <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {[
                    { tag: "Kandidat A", pred: simPrimary },
                    ...(simComparison ? [{ tag: "Kandidat B", pred: simComparison }] : []),
                  ].map(({ tag, pred }) => {
                    const inv = pred.inventoryAssessment;
                    return (
                      <div key={tag} className="rounded-2xl bg-white border border-black/[0.08] p-5 space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <span className="text-[10px] font-mono uppercase tracking-wider text-[#B85D3B]">
                              {tag} · {pred.sku.id} · {pred.sku.categoryLabel}
                            </span>
                            <h3 className="font-semibold text-sm text-[#141414] mt-0.5 line-clamp-2">
                              {pred.sku.brand} — {pred.sku.name}
                            </h3>
                            <p className="text-[11px] text-[#66635E] mt-0.5">
                              Klaster: <b>{pred.mlInference.portfolioSegment}</b> · ★ {pred.sku.rating} ({pred.sku.reviewCount.toLocaleString("id-ID")} ulasan)
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-[#FAF9F7] border border-black/10 text-[11px] font-mono font-semibold shrink-0">
                            ${pred.mlInference.effectivePriceUsd}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2.5">
                          <div className="rounded-xl bg-[#FAF9F7] p-3">
                            <div className="text-[10px] text-[#66635E]">Proyeksi ({simHorizon} hr)</div>
                            <div className="font-mono font-bold text-lg text-[#141414]">
                              {inv?.scaledHorizonDemand ?? pred.mlInference.projectedHorizonDemandIndex}
                            </div>
                          </div>
                          <div className="rounded-xl bg-[#FAF9F7] p-3">
                            <div className="text-[10px] text-[#66635E]">Prob. High-Demand</div>
                            <div className="font-mono font-bold text-lg text-[#1F5E3B]">
                              {pred.mlInference.highDemandProbPct}%
                            </div>
                          </div>
                          <div className="rounded-xl bg-[#FAF9F7] p-3">
                            <div className="text-[10px] text-[#66635E]">Gross Index</div>
                            <div className="font-mono font-bold text-lg text-[#141414]">
                              {fmtUsd(pred.mlInference.projectedGrossIndexUsd)}
                            </div>
                          </div>
                        </div>

                        {inv && (
                          <div
                            className={`rounded-xl p-3.5 border text-xs space-y-1 ${
                              inv.status === "UNDERSTOCK"
                                ? "bg-[#FEF2F2] border-[#B91C1C]/20 text-[#7F1D1D]"
                                : inv.status === "OVERSTOCK"
                                ? "bg-[#FEF7EA] border-[#C27803]/20 text-[#78350F]"
                                : "bg-[#EDF5F0] border-[#1F5E3B]/20 text-[#14532D]"
                            }`}
                          >
                            <div className="flex items-center justify-between font-semibold">
                              <span>Evaluasi Stok ({inv.currentStockUnits} unit): {inv.statusLabel}</span>
                              <span className="font-mono">ROP {inv.reorderPoint} · DOI {inv.daysOfInventory ?? "—"} hr</span>
                            </div>
                            <p className="text-[11px] opacity-90">{inv.actionSummary}</p>
                          </div>
                        )}

                        <div className="space-y-1.5 pt-1 border-t border-black/[0.06]">
                          <div className="text-[11px] font-semibold text-[#141414]">Rekomendasi Aksi B2B</div>
                          <ul className="space-y-1 text-[11px] text-[#66635E] list-disc pl-4">
                            {pred.b2bRecommendations.slice(0, 3).map((rec, i) => (
                              <li key={i}>{rec}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    );
                  })}
                </section>
              )}

              {/* Grouped Chart Comparing SKU A vs SKU B Demand, Stock & ROP */}
              {simChartRows.length > 0 && (
                <section className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-3">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#B85D3B]">
                      Komparasi Visual Permintaan vs Stok
                    </p>
                    <h3 className="font-semibold text-base text-[#141414]">
                      Grafik Perbandingan SKU A vs SKU B (Proyeksi ML, Stok Aktual &amp; ROP)
                    </h3>
                  </div>
                  <DemandVsStockGroupedChart rows={simChartRows} height={240} />
                </section>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 4: TREN, PORTOFOLIO & 15 MODEL ML (DEEP VALIDATION)    */}
          {/* ============================================================== */}
          {report && activeSection === "models" && (
            <div className="space-y-6">
              {/* Row 1: 2D Portfolio Quadrant Scatter + 15-Model Benchmark Switcher */}
              <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-6 rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-3">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#1F5E3B]">
                      Peta Kuadran 2D (Sampel Real Katalog Terstratifikasi)
                    </p>
                    <h2 className="font-semibold text-base text-[#141414]">
                      Sebaran Harga (USD) vs Volume Ulasan (Log-Scale) per Klaster K-Means
                    </h2>
                  </div>
                  <PortfolioScatterChart catalogSummaries={catalogSummaries} height={305} />
                </div>

                <div className="xl:col-span-6 rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-3">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#B85D3B]">
                      Evaluasi Lintas 15 Model (Zero Test Snooping)
                    </p>
                    <h2 className="font-semibold text-base text-[#141414]">
                      Perbandingan CV vs Hold-Out Test (Regresi, Klasifikasi &amp; Time-Series)
                    </h2>
                  </div>
                  <ModelBenchmarkGroupedBarChart
                    regressionModels={report.demandRegression?.modelComparison || []}
                    classificationModels={report.highDemandClassification?.modelComparison || []}
                    timeSeriesModels={report.timeSeriesForecast?.modelComparison || []}
                    height={260}
                  />
                </div>
              </section>

              {/* Row 2: 5-Category Sub-R², Quintile Calibration & Confusion Matrix */}
              <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="rounded-2xl bg-white border border-black/[0.08] p-5 space-y-3">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#1F5E3B]">
                      Heterogenitas Kategori
                    </p>
                    <h3 className="font-semibold text-sm text-[#141414]">
                      Akurasi Sub-R² per 5 Kategori Fashion
                    </h3>
                  </div>
                  <CategorySubR2BarChart
                    byCategory={report.demandRegression?.errorAnalysis?.byCategory || []}
                    overallR2={bestReg?.r2 ?? 0.5456}
                    height={235}
                  />
                </div>

                <div className="rounded-2xl bg-white border border-black/[0.08] p-5 space-y-3">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#B85D3B]">
                      Kalibrasi Prediksi (n=1.632 Test)
                    </p>
                    <h3 className="font-semibold text-sm text-[#141414]">
                      Kurva Kalibrasi 5 Kuintil (Prediksi vs Aktual)
                    </h3>
                  </div>
                  <QuintileCalibrationChart
                    quintiles={report.demandRegression?.residualDiagnostics?.quintileCalibration || []}
                    height={235}
                  />
                </div>

                <div className="rounded-2xl bg-white border border-black/[0.08] p-5 space-y-3">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#141414]">
                      Matriks Klasifikasi High-Demand (Top 25%)
                    </p>
                    <h3 className="font-semibold text-sm text-[#141414]">
                      2×2 Confusion Matrix (Threshold OOF = 0,26)
                    </h3>
                  </div>
                  {thresholdOpt && <ConfusionMatrixHeatmap thresholdOpt={thresholdOpt} />}
                </div>
              </section>

              {/* Row 3: Dual CRISP-DM Cleaning Funnel */}
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#66635E]">
                      CRISP-DM Data Preparation · Katalog Produk
                    </p>
                    <h3 className="font-semibold text-sm text-[#141414]">
                      Corong Pembersihan Produk: 30.000 → 8.156 SKU Bersih
                    </h3>
                  </div>
                  <CrispDmFunnelVisual
                    stages={report.preprocessingFunnel?.products || []}
                    accent="#141414"
                  />
                </div>

                <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#66635E]">
                      CRISP-DM Data Preparation · Log Transaksi
                    </p>
                    <h3 className="font-semibold text-sm text-[#141414]">
                      Corong Pembersihan Transaksi: 50.000 → 16.326 Terverifikasi
                    </h3>
                  </div>
                  <CrispDmFunnelVisual
                    stages={report.preprocessingFunnel?.reviews || []}
                    accent="#B85D3B"
                  />
                </div>
              </section>

              {/* Row 4: Statistical Significance + K-Means k=2..8 Diagnostics */}
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-2xl bg-white border border-black/[0.08] overflow-hidden">
                  <div className="px-5 py-4 border-b border-black/[0.06]">
                    <h3 className="font-semibold text-sm text-[#141414]">
                      Uji Signifikansi Statistik (10-Fold Paired t-test &amp; Wilcoxon)
                    </h3>
                    <p className="text-[11px] text-[#66635E]">
                      Pembanding terhadap pemenang {report.demandRegression?.statisticalSignificance?.referenceModel}
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-[#FAF9F7] text-[#66635E] border-b border-black/[0.06]">
                        <tr>
                          <th className="py-2.5 px-4 text-left">Model Pembanding</th>
                          <th className="py-2.5 px-3 text-right">Δ R²</th>
                          <th className="py-2.5 px-3 text-right">p-value (t)</th>
                          <th className="py-2.5 px-4 text-left">Putusan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.05]">
                        {(report.demandRegression?.statisticalSignificance?.comparisons || []).map((c: any) => (
                          <tr key={c.comparator}>
                            <td className="py-2.5 px-4 font-medium text-[#141414]">{c.comparator}</td>
                            <td className="py-2.5 px-3 text-right font-mono text-[#1F5E3B]">+{c.meanDelta}</td>
                            <td className="py-2.5 px-3 text-right font-mono">{Number(c.pairedTPValue).toExponential(2)}</td>
                            <td className="py-2.5 px-4">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  c.significantAt5Pct
                                    ? "bg-[#EDF5F0] text-[#1F5E3B]"
                                    : "bg-[#FAF9F7] text-[#66635E]"
                                }`}
                              >
                                {c.significantAt5Pct ? "Signifikan (p<0,05)" : "Setara Statistik"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-black/[0.08] overflow-hidden">
                  <div className="px-5 py-4 border-b border-black/[0.06]">
                    <h3 className="font-semibold text-sm text-[#141414]">
                      Validasi Jumlah Klaster K-Means (k = 2 s.d. 8)
                    </h3>
                    <p className="text-[11px] text-[#66635E]">
                      k = 4 terpilih sebagai keseimbangan Silhouette tinggi (0,2849) &amp; Davies-Bouldin rendah (1,1204).
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-[#FAF9F7] text-[#66635E] border-b border-black/[0.06]">
                        <tr>
                          <th className="py-2.5 px-4 text-left">Jumlah Klaster</th>
                          <th className="py-2.5 px-3 text-right">Inertia</th>
                          <th className="py-2.5 px-3 text-right">Silhouette ↑</th>
                          <th className="py-2.5 px-4 text-right">Davies-Bouldin ↓</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.05]">
                        {(report.portfolioSegmentation?.kSelectionDiagnostics || []).map((row: any) => (
                          <tr key={row.k} className={row.selected ? "bg-[#EDF5F0]/70 font-semibold" : ""}>
                            <td className="py-2.5 px-4 font-mono">
                              k = {row.k} {row.selected && <span className="ml-1.5 text-[10px] text-[#1F5E3B]">(TERPILIH)</span>}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono">{Number(row.inertia).toLocaleString("id-ID")}</td>
                            <td className="py-2.5 px-3 text-right font-mono">{row.silhouette}</td>
                            <td className="py-2.5 px-4 text-right font-mono">{row.daviesBouldin}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 5: RISET HYBRID RAG & UI/UX TERAPAN                    */}
          {/* ============================================================== */}
          {activeSection === "research" && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-white border border-black/[0.08] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setResearchSubTab("rag")}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                      researchSubTab === "rag"
                        ? "bg-[#141414] text-white"
                        : "bg-[#FAF9F7] text-[#66635E] hover:text-[#141414]"
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Pendalaman 3-Stage Hybrid RAG &amp; QA</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResearchSubTab("ux")}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                      researchSubTab === "ux"
                        ? "bg-[#141414] text-white"
                        : "bg-[#FAF9F7] text-[#66635E] hover:text-[#141414]"
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Audit UI/UX Terapan &amp; 10 Heuristik Nielsen</span>
                  </button>
                </div>
                <span className="text-[11px] text-[#66635E]">
                  3 Pilar Capstone: Prediksi ML · Pendalaman Hybrid RAG · UI/UX Terapan
                </span>
              </div>

              <div className="rounded-2xl bg-white border border-black/[0.08] overflow-hidden">
                {researchSubTab === "rag" ? <RagEvaluationHub /> : <UxDesignSystemHub />}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 6: PUSAT LAPORAN, MODEL CARD & TATA KELOLA             */}
          {/* ============================================================== */}
          {report && activeSection === "reports" && (
            <div className="space-y-6">
              {/* 4 One-Click Export Cards */}
              <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-white border border-black/[0.08] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <FileText className="w-5 h-5 text-[#141414]" />
                    <h3 className="font-semibold text-sm">Ringkasan Eksekutif BI</h3>
                    <p className="text-xs text-[#66635E]">
                      Laporan Markdown siap baca berisi KPI 15 Model ML, 4 Klaster K-Means, Hybrid RAG &amp; UI/UX Terapan.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadExecutiveReportMd}
                    className="h-9 px-3 rounded-lg bg-[#141414] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh (.md)</span>
                  </button>
                </div>

                <div className="rounded-2xl bg-white border border-black/[0.08] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <Database className="w-5 h-5 text-[#1F5E3B]" />
                    <h3 className="font-semibold text-sm">Audit 1.000 SKU Terkurasi</h3>
                    <p className="text-xs text-[#66635E]">
                      Ekspor CSV penuh 1.000 SKU beserta skor probabilitas High-Demand &amp; label klaster K-Means.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadCatalogAuditCsv}
                    className="h-9 px-3 rounded-lg border border-black/15 hover:border-[#141414] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh Audit (.csv)</span>
                  </button>
                </div>

                <div className="rounded-2xl bg-white border border-black/[0.08] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <PackageCheck className="w-5 h-5 text-[#B85D3B]" />
                    <h3 className="font-semibold text-sm">Template Stok Gudang</h3>
                    <p className="text-xs text-[#66635E]">
                      Format CSV 10 SKU siap isi untuk audit permintaan vs stok pada Inventory Decision Engine.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadTemplateCsv}
                    className="h-9 px-3 rounded-lg border border-black/15 hover:border-[#141414] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh Template (.csv)</span>
                  </button>
                </div>

                <div className="rounded-2xl bg-white border border-black/[0.08] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <Cpu className="w-5 h-5 text-[#475569]" />
                    <h3 className="font-semibold text-sm">Telemetri 15 Model ML</h3>
                    <p className="text-xs text-[#66635E]">
                      Snapshot JSON lengkap seluruh metrik eksperimen, SHAP, ablasi fitur &amp; hash SHA-256.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      downloadTextFile(
                        "LOOKU_ML_TELEMETRY_REPORT.json",
                        JSON.stringify(report, null, 2),
                        "application/json;charset=utf-8"
                      );
                      addToast({ title: "Telemetri JSON berhasil diunduh", type: "success" });
                    }}
                    className="h-9 px-3 rounded-lg border border-black/15 hover:border-[#141414] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh JSON</span>
                  </button>
                </div>
              </section>

              {/* Model Card SHA-256 & Infrastructure Health */}
              <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-8 rounded-2xl bg-white border border-black/[0.08] overflow-hidden">
                  <div className="px-5 py-4 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-sm text-[#141414]">
                        Model Card &amp; Verifikasi Integritas Artefak (.joblib SHA-256)
                      </h3>
                      <p className="text-[11px] text-[#66635E]">
                        Random Seed: {report.modelCard?.randomSeed ?? 42} · Generated: {report.modelCard?.generatedAt?.slice(0, 10)}
                      </p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-[#FAF9F7] text-[#66635E] border-b border-black/[0.06]">
                        <tr>
                          <th className="py-2.5 px-4 text-left">Artefak Model</th>
                          <th className="py-2.5 px-3 text-left">Path File</th>
                          <th className="py-2.5 px-3 text-right">Ukuran</th>
                          <th className="py-2.5 px-4 text-left">SHA-256 Prefix</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.05]">
                        {Object.entries(artifacts).map(([key, val]: [string, any]) => (
                          <tr key={key}>
                            <td className="py-2.5 px-4 font-semibold text-[#141414]">{key}</td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-[#66635E]">{val.file}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">{val.sizeKb} KB</td>
                            <td className="py-2.5 px-4 font-mono text-[11px] text-[#1F5E3B]">{val.sha256}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="xl:col-span-4 rounded-2xl bg-white border border-black/[0.08] p-5 space-y-4">
                  <h3 className="font-semibold text-sm text-[#141414]">Kesehatan Sistem &amp; Stack ML</h3>
                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-[#FAF9F7]">
                      <span className="text-[#66635E]">3-Stage Hybrid RAG (n=36)</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#1F5E3B]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        0,0% Halusinasi · 1,49 ms (RRF)
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-xl bg-[#FAF9F7]">
                      <span className="text-[#66635E]">Hybrid RAG Vector Index</span>
                      <span className="font-mono font-semibold text-[#141414]">1.000 SKU · 256-d</span>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-xl bg-[#FAF9F7]">
                      <span className="text-[#66635E]">Anti-Leakage Guard</span>
                      <span className="font-mono font-semibold text-[#1F5E3B]">
                        LOLOS (|r| ≤ {report.edaAndCorrelations?.maxFeaturePairAbsR ?? "0.4123"})
                      </span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-black/[0.06]">
                    <div className="text-[11px] font-semibold text-[#66635E] mb-2">Versi Library Pelatihan Python</div>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(libraries).map(([lib, ver]) => (
                        <span
                          key={lib}
                          className="px-2 py-1 rounded-md bg-[#FAF9F7] border border-black/[0.08] font-mono text-[10.5px] text-[#141414]"
                        >
                          {lib} {String(ver)}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>

      <BackToTopButton />
      <Toast toasts={toasts} onDismiss={(id: string) => setToasts((prev) => prev.filter((x) => x.id !== id))} />
    </div>
  );
}
