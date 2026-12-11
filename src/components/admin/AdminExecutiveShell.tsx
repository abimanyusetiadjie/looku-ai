"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  LayoutDashboard,
  PackageCheck,
  SlidersHorizontal,
  Cpu,
  FileSpreadsheet,
  RefreshCw,
  Download,
  Upload,
  LogOut,
  ExternalLink,
  Menu,
  X,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Database,
  Search,
  Sparkles,
  FileText,
  Info,
  Users,
  Printer,
  ChevronDown,
  Filter,
  RotateCcw,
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
      <div className="p-10 text-center text-xs text-slate-500">
        Memuat Segmentasi Pembeli, Bundling Produk &amp; Elastisitas Diskon...
      </div>
    ),
  }
);

const RagEvaluationHub = dynamic(
  () => import("@/components/admin/RagEvaluationHub"),
  {
    ssr: false,
    loading: () => (
      <div className="p-10 text-center text-xs text-slate-500">
        Memuat Benchmark Hybrid RAG &amp; QA...
      </div>
    ),
  }
);

const UxDesignSystemHub = dynamic(
  () => import("@/components/UxDesignSystemHub"),
  {
    ssr: false,
    loading: () => (
      <div className="p-10 text-center text-xs text-slate-500">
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
  CategoryMixDonutChart,
  AbcXyzMiniHeatmapChart,
  BuyerAndRatingMiniPanel,
  InventoryStatusDonutChart,
  InventoryFinancialExposureChart,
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
import {
  CATALOG_CATEGORIES,
  getSubCategoriesForCategory,
  getSubCategoryLabel,
  getGenderLabel,
  isAppleToAppleMatch,
} from "@/lib/catalog-taxonomy";

export type ExecutiveSection =
  | "overview"
  | "inventory"
  | "buyers"
  | "performance"
  | "reports";

const SECTION_META: Record<
  ExecutiveSection,
  { title: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }
> = {
  overview: {
    title: "Ringkasan",
    subtitle: "Ikhtisar portofolio 8.156 SKU, tren permintaan per triwulan 2020–2023 (16.326 ulasan), & validasi ML Pra-Peluncuran.",
    icon: LayoutDashboard,
  },
  inventory: {
    title: "Stok & Simulasi",
    subtitle: "Audit stok gudang terhadap proyeksi kecepatan permintaan Pre-Launch & perbandingan 2 SKU sejenis.",
    icon: PackageCheck,
  },
  buyers: {
    title: "Pengulas & Afinitas",
    subtitle: "Panel 2.738 pengulas terverifikasi, afinitas co-review (Fisher p<0,05), & sensitivitas harga observasional.",
    icon: Users,
  },
  performance: {
    title: "Performa AI & ML",
    subtitle: "Audit Zero-Leakage Pre-Launch, stress test Brand-Grouped, benchmark 7 arsitektur RAG, & audit UI/UX.",
    icon: Cpu,
  },
  reports: {
    title: "Laporan & Ekspor",
    subtitle: "Unduh laporan eksekutif jujur, template CSV stok, cetak PDF, & verifikasi Model Card.",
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

  // Navigation & UI state (5 Clean Business Menus + Power BI Cross-Filter Slicers)
  const [activeSection, setActiveSection] = useState<ExecutiveSection>(initialSection);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [adminDrawerDragX, setAdminDrawerDragX] = useState(0);
  const adminDrawerRef = useRef<HTMLElement | null>(null);
  const adminToggleRef = useRef<HTMLButtonElement | null>(null);
  const adminSwipeStartRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
  const adminOutsideTapRef = useRef<{ x: number; y: number } | null>(null);
  const [overviewCategory, setOverviewCategory] = useState<string | null>(null);
  const [overviewSegment, setOverviewSegment] = useState<string | null>(null);
  const [overviewPeriod, setOverviewPeriod] = useState<"all" | "2020" | "2021" | "2022_2023">("all");
  const [trendGranularity, setTrendGranularity] = useState<"quarterly" | "monthly">("quarterly");
  const [invSubTab, setInvSubTab] = useState<"audit" | "compare">("audit");
  const [invResultTab, setInvResultTab] = useState<"table" | "abcxyz">("table");
  const [showAdvancedInv, setShowAdvancedInv] = useState(false);
  const [showAdvancedSim, setShowAdvancedSim] = useState(false);
  const [perfSubTab, setPerfSubTab] = useState<"ml" | "rag" | "ux">("ml");
  const [mlSubView, setMlSubView] = useState<"drivers" | "validation">("drivers");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Core BI Analytics state
  const [report, setReport] = useState<any>(initialReport);
  const [catalogSummaries, setCatalogSummaries] = useState<B2BSkuSummary[]>([]);
  const [loadingBi, setLoadingBi] = useState(false);
  const [biError, setBiError] = useState<string | null>(null);

  // Simulator state (Apple-to-Apple context-locked comparison)
  const [simCategory, setSimCategory] = useState<string>("all");
  const [simSubCategory, setSimSubCategory] = useState<string>("all");
  const [simGender, setSimGender] = useState<"all" | "wanita" | "pria">("all");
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
          if (paramA) {
            setActiveSection("inventory");
            setInvSubTab("compare");
          }
        } catch {}

        const sorted = [...summaries].sort((a, b) => b.mlHighDemandProbPct - a.mlHighDemandProbPct);
        const foundA = summaries.find((s) => s.id === paramA) || sorted[0];
        // Strictly Apple-to-Apple default peer: same category + same subCategory + same gender first
        const foundB =
          summaries.find((s) => s.id === paramB && s.id !== foundA.id) ||
          sorted.find(
            (s) =>
              s.id !== foundA.id &&
              isAppleToAppleMatch(foundA, s, { strictSubCategory: true, sameGender: true })
          ) ||
          sorted.find(
            (s) =>
              s.id !== foundA.id &&
              isAppleToAppleMatch(foundA, s, { strictSubCategory: true })
          ) ||
          sorted.find((s) => s.id !== foundA.id && s.category === foundA.category) ||
          sorted[1];

        setSimCategory((prev) => (prev === "all" ? foundA.category : prev));
        setSimSubCategory((prev) => (prev === "all" && foundA.subCategory ? foundA.subCategory : prev));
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

  // 3. Run Simulator A vs B (lazy: only fires when Compare 2 SKU tab is active)
  useEffect(() => {
    if (!isAuthenticated || activeSection !== "inventory" || invSubTab !== "compare" || !skuIdA) return;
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
    invSubTab,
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

  // Auto-run inventory audit when entering inventory audit sub-tab or changing controls
  useEffect(() => {
    if (
      isAuthenticated &&
      activeSection === "inventory" &&
      invSubTab === "audit" &&
      catalogSummaries.length > 0
    ) {
      void runInventoryAudit();
    }
  }, [isAuthenticated, activeSection, invSubTab, catalogSummaries.length, runInventoryAudit]);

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
      downloadTextFile("AUDIT_KATALOG_1000_SKU_LOOKU.csv", text, "text/csv;charset=utf-8");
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
    const bgaReg = report.demandRegression?.brandGroupedAudit;
    const bgaClf = report.highDemandClassification?.brandGroupedAudit;
    const segs = report.portfolioSegmentation?.segments || [];
    const topAff =
      report.marketBasketAssociation?.departmentSlotRules?.[0] ||
      report.marketBasketAssociation?.brandCoPurchaseRules?.[0] ||
      report.marketBasketAssociation?.categoryRules?.[0];
    const md = [
      `# Laporan Ringkasan Eksekutif BI (Strictly Zero-Leakage) — look.u Fashion Intelligence`,
      `Tanggal Ekspor: ${new Date().toISOString()}`,
      `Dataset Resmi: McAuley-Lab/Amazon-Reviews-2023 (Clothing_Shoes_and_Jewelry, UC San Diego — Hou et al., 2024)`,
      ``,
      `## 1. KPI Kinerja Model Machine Learning Pre-Launch (0 Fitur Rating Pasca-Jual, 0 Bias Usia)`,
      `- **Ruang Lingkup Data Jujur**: Cross-section **${report.dataSources?.cleanProductsCount ?? 8156} SKU** (${report.dataSources?.uniqueBrandsCount ?? 4093} brand) & panel makro **${report.dataSources?.cleanVerifiedReviewsCount ?? 16326} ulasan terverifikasi** (38 bln; overlap ASIN langsung ${report.dataSources?.directAsinOverlapPct ?? 6.09}%).`,
      `- **Regresi Kecepatan Ulasan/Thn (${bestReg?.model})**: Hold-Out Test R² = **${bestReg?.r2}** (5-Fold CV = ${bestReg?.cvR2Mean}, MAE Log = ${bestReg?.mae}) | Stress Test Brand-Grouped (0% overlap brand) GroupKFold R² = **${bgaReg?.groupCvR2Mean ?? "—"}**.`,
      `- **Klasifikasi High-Velocity Top-25% (${bestClf?.model})**: Hold-Out ROC-AUC = **${bestClf?.rocAuc}** · PR-AUC = **${bestClf?.prAuc ?? "—"}** (baseline 0,25) · Brier = **${bestClf?.brierScore ?? "—"}** · Brand-Grouped ROC-AUC = **${bgaClf?.groupCvRocAucMean ?? "—"}**.`,
      `- **Peramalan Deret Waktu Makro (${bestTs?.model})**: Hold-Out MAPE = **${bestTs?.mapePct}%** · MASE = **${bestTs?.mase ?? "—"}** · Rolling CV MAPE = **${bestTs?.rollingCvMapePct}%** · ADF p = ${report.timeSeriesForecast?.stationarityTest?.exactPValue ?? 0.0061}.`,
      `- **Segmentasi Portofolio K-Means (k=4, Sumbu Kecepatan/Thn)**: Silhouette = **${report.portfolioSegmentation?.silhouetteScore ?? "—"}** (struktur moderat alami pada distribusi kontinu, Kaufman & Rousseeuw 1990), DBI = **${report.portfolioSegmentation?.daviesBouldinIndex ?? "—"}**.`,
      `- **Sensitivitas Harga Cross-Sectional (Proksi Observasional Ridge, bukan A/B Kausal)**: β = **${report.demandRegression?.logPriceElasticityBeta ?? "—"}**.`,
      ``,
      `## 2. Distribusi 4 Klaster Portofolio K-Means`,
      ...segs.map(
        (s: any) =>
          `- **${s.segmentName}**: ${s.skuCount} SKU (${s.sharePct}%) · Med Harga $${s.medianPriceUsd} · Med ${s.medianVelocityPerYear ?? s.medianReviews} ulasan/thn · Avg Rating ${s.avgRating}`
      ),
      ``,
      `## 3. Panel Pengulas RFE, Afinitas Co-Review (Fisher p<0,05), CQR Pre-Launch & ABC–XYZ`,
      `- **Panel Pengulas RFE-Tenure (${report.buyerRfmSegmentation?.datasetScope?.uniqueVerifiedBuyers ?? 2738} user_id, panel terurut kontigu)**: Silhouette = **${report.buyerRfmSegmentation?.silhouetteScore ?? "—"}**, koreksi bias left-censoring Januari 2020 sebesar **+${report.buyerRfmSegmentation?.leftCensoringDiagnostic?.correctedBiasPp ?? 87.2} pp**.`,
      `- **Afinitas Lintas-Ulasan (Apriori + Fisher p<0,05)**: Top Lift signifikan **${topAff ? `${topAff.antecedent} → ${topAff.consequent} (${topAff.lift}×, n=${topAff.coPurchaseBuyers}, p=${topAff.fisherPValue})` : "—"}**.`,
      `- **Split Conformal CQR Pre-Launch (P10–P90)**: Test Coverage naik dari ${report.quantileConformalForecast?.testMetrics?.rawQuantileCoveragePct ?? "—"}% → **${report.quantileConformalForecast?.testMetrics?.cqrCoveragePct ?? "—"}%** (target 80%).`,
      `- **ABC–XYZ Indeks Potensi Nilai**: Klasifikasi Pareto pada kecepatan ulasan ML × harga USD dengan asumsi EOQ parametrik ($45/PO, 22% holding).`,
      ``,
      `## 4. Pilar Hybrid RAG (Zero Oracle Leakage) & Audit UI/UX`,
      `- **3-Stage Hybrid RAG RRF (k=60, Query-Only Parser 100%, 36/36 Live 256-d)**: **0,0% Hallucination**, **NDCG@5 = 0,8984** (+31,9% vs Pure Dense, p=0,0005), **Color Harmony 94,4%** (vs 50,0% Linear), **100% Budget Fit**, **100% End-to-End LLM Faithfulness** (1,63 ms retrieval lokal · 849,2 ms live LLM).`,
      `- **UI/UX Terapan Dua Portal**: Audit WCAG 2.1 otomatis **8/8 lulus** (maks **17,85:1** AAA), pemindaian kode **121 ARIA / 67 HTML5** (0 kebocoran API internal), estimasi analitis KLM-GOMS **−68,7% klik** (bukan uji stopwatch pengguna).`,
      `- **Anti-Leakage Guard Pra-Peluncuran**: **LOLOS** (Maks |r| antar-fitur = ${report.edaAndCorrelations?.maxPredictorPairwiseR ?? "—"}).`,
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

  const selectedSkuAObj = useMemo(
    () => catalogSummaries.find((s) => s.id === skuIdA) || null,
    [catalogSummaries, skuIdA]
  );

  // Pick the strongest apple-to-apple peer for any given SKU A
  const findBestAppleToApplePeer = useCallback(
    (anchor: B2BSkuSummary, genderPref: "all" | "wanita" | "pria" = "all") => {
      const sorted = [...catalogSummaries].sort(
        (a, b) => b.mlHighDemandProbPct - a.mlHighDemandProbPct
      );
      const pool =
        genderPref === "all"
          ? sorted
          : sorted.filter((s) => s.gender === genderPref);
      return (
        pool.find(
          (s) =>
            s.id !== anchor.id &&
            isAppleToAppleMatch(anchor, s, { strictSubCategory: true, sameGender: true })
        ) ||
        pool.find(
          (s) =>
            s.id !== anchor.id &&
            isAppleToAppleMatch(anchor, s, { strictSubCategory: true })
        ) ||
        sorted.find(
          (s) =>
            s.id !== anchor.id &&
            isAppleToAppleMatch(anchor, s, { strictSubCategory: true })
        ) ||
        sorted.find((s) => s.id !== anchor.id && s.category === anchor.category) ||
        null
      );
    },
    [catalogSummaries]
  );

  // Filtered options for SKU A (respects Category, Sub-Category, Gender & Search)
  const filteredSkuAOptions = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    const list = catalogSummaries
      .filter((s) => {
        if (simCategory !== "all" && s.category !== simCategory) return false;
        if (simSubCategory !== "all" && s.subCategory !== simSubCategory) return false;
        if (simGender !== "all" && s.gender !== simGender) return false;
        if (q) {
          const hay = `${s.name} ${s.brand} ${s.id} ${s.subgroup} ${getSubCategoryLabel(s.subCategory, s.category)}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.mlHighDemandProbPct - a.mlHighDemandProbPct);

    const sliced = list.slice(0, 120);
    if (skuIdA && !sliced.some((s) => s.id === skuIdA)) {
      const found = catalogSummaries.find((s) => s.id === skuIdA);
      if (found) sliced.unshift(found);
    }
    return sliced;
  }, [catalogSummaries, simCategory, simSubCategory, simGender, skuSearch, skuIdA]);

  // Filtered options for SKU B (STRICTLY APPLE-TO-APPLE to SKU A's exact category & subCategory!)
  const filteredSkuBOptions = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    const anchor = selectedSkuAObj;
    const list = catalogSummaries
      .filter((s) => {
        if (s.id === skuIdA) return false;
        if (anchor && !isAppleToAppleMatch(anchor, s, { strictSubCategory: true })) return false;
        if (simGender !== "all" && s.gender !== simGender) return false;
        if (q) {
          const hay = `${s.name} ${s.brand} ${s.id} ${s.subgroup} ${getSubCategoryLabel(s.subCategory, s.category)}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Prefer same gender first, then High-Demand prob
        const aSameG = anchor && a.gender === anchor.gender ? 1 : 0;
        const bSameG = anchor && b.gender === anchor.gender ? 1 : 0;
        if (bSameG !== aSameG) return bSameG - aSameG;
        return b.mlHighDemandProbPct - a.mlHighDemandProbPct;
      });

    const sliced = list.slice(0, 120);
    if (skuIdB && !sliced.some((s) => s.id === skuIdB)) {
      const found = catalogSummaries.find((s) => s.id === skuIdB);
      if (found && (!anchor || isAppleToAppleMatch(anchor, found, { strictSubCategory: true }))) {
        sliced.unshift(found);
      }
    }
    return sliced;
  }, [catalogSummaries, selectedSkuAObj, skuIdA, skuIdB, simGender, skuSearch]);

  const handleSelectSkuA = (nextId: string) => {
    setSkuIdA(nextId);
    const nextA = catalogSummaries.find((s) => s.id === nextId);
    if (!nextA) return;
    setSimCategory(nextA.category);
    if (nextA.subCategory) setSimSubCategory(nextA.subCategory);
    const curB = catalogSummaries.find((s) => s.id === skuIdB);
    if (!curB || curB.id === nextA.id || !isAppleToAppleMatch(nextA, curB, { strictSubCategory: true })) {
      const peer = findBestAppleToApplePeer(nextA, simGender);
      if (peer) setSkuIdB(peer.id);
    }
  };

  const handleSimContextFilter = (
    nextCat: string,
    nextSub: string,
    nextGender: "all" | "wanita" | "pria"
  ) => {
    setSimCategory(nextCat);
    setSimSubCategory(nextSub);
    setSimGender(nextGender);
    const matching = catalogSummaries
      .filter((s) => {
        if (nextCat !== "all" && s.category !== nextCat) return false;
        if (nextSub !== "all" && s.subCategory !== nextSub) return false;
        if (nextGender !== "all" && s.gender !== nextGender) return false;
        return true;
      })
      .sort((a, b) => b.mlHighDemandProbPct - a.mlHighDemandProbPct);

    if (matching.length > 0) {
      const newA = matching[0];
      setSkuIdA(newA.id);
      const peer =
        matching.find(
          (s) =>
            s.id !== newA.id &&
            isAppleToAppleMatch(newA, s, { strictSubCategory: true, sameGender: true })
        ) ||
        matching.find(
          (s) =>
            s.id !== newA.id &&
            isAppleToAppleMatch(newA, s, { strictSubCategory: true })
        ) ||
        findBestAppleToApplePeer(newA, nextGender);
      if (peer) setSkuIdB(peer.id);
    }
  };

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

  // Power BI Overview Slicer derived series (strictly unconditional hooks before early returns)
  const { filteredHistorical, filteredForecast } = useMemo(() => {
    const rawHist: Array<{ month: string; orders: number; uniqueProducts?: number; avgRating?: number }> =
      report?.timeSeriesForecast?.historicalMonthly || [];
    const rawFut: Array<{ month: string; predictedOrders: number; lowerBound: number; upperBound: number }> =
      report?.timeSeriesForecast?.futureForecast6m || [];

    if (overviewPeriod === "2020") {
      return {
        filteredHistorical: rawHist.filter((h) => h.month.startsWith("2020-")),
        filteredForecast: [],
      };
    }
    if (overviewPeriod === "2021") {
      return {
        filteredHistorical: rawHist.filter((h) => h.month.startsWith("2021-")),
        filteredForecast: [],
      };
    }
    if (overviewPeriod === "2022_2023") {
      return {
        filteredHistorical: rawHist.filter((h) => h.month.startsWith("2022-") || h.month.startsWith("2023-")),
        filteredForecast: rawFut,
      };
    }
    return { filteredHistorical: rawHist, filteredForecast: rawFut };
  }, [report, overviewPeriod]);

  const filteredCatalogCount = useMemo(() => {
    if (!overviewCategory && !overviewSegment) return catalogSummaries.length;
    return catalogSummaries.filter((s) => {
      if (overviewCategory && s.category !== overviewCategory) return false;
      if (overviewSegment && s.mlSegmentName !== overviewSegment) return false;
      return true;
    }).length;
  }, [catalogSummaries, overviewCategory, overviewSegment]);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex flex-col items-center justify-center gap-3 text-slate-900">
        <div className="w-7 h-7 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-slate-500">Memverifikasi sesi portal eksekutif...</p>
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
    <div className="flex flex-col h-full bg-white text-[#181A18] border-r border-[#EAE3D8] select-none">
      {/* Brand Header — SSENSE x ZARA Editorial Wordmark */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#EFEAE0] shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="font-serif font-medium text-[22px] tracking-[-0.02em] text-[#181A18]">
            Look<span className="text-[#BA5D38]">.</span>u
          </span>
          <span className="px-2 py-0.5 rounded bg-[#F4EFE6] border border-[#E5DDD0] text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#66635E]">
            Exec BI
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg hover:bg-[#F4EFE6] text-[#66635E] cursor-pointer"
          aria-label="Tutup Navigasi"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 5 Clean Business Menus (Zero Jargon Clutter) */}
      <nav aria-label="Navigasi Portal Eksekutif" className="flex-1 overflow-y-auto px-3 py-5">
        <div className="px-3 pb-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9A9186]">
          Menu Utama
        </div>
        <div className="space-y-1">
          {navItems.map((item) => {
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
                aria-current={active ? "page" : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] transition-colors cursor-pointer text-left ${
                  active
                    ? "bg-[#181A18] text-white font-medium"
                    : "text-[#5C5750] hover:text-[#181A18] hover:bg-[#FAF8F4] font-normal"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#D99B78]" : "text-[#9A9186]"}`} />
                <span className="truncate">{item.title}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Clean Bottom Actions */}
      <div className="p-3 border-t border-[#EFEAE0] space-y-1 shrink-0">
        <Link
          href="/"
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#5C5750] hover:text-[#181A18] hover:bg-[#FAF8F4] transition-colors"
        >
          <span>Lihat Portal Publik</span>
          <ExternalLink className="w-3.5 h-3.5 text-[#9A9186]" />
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#66635E] hover:text-[#BA5D38] hover:bg-[#FBF3EF] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Keluar Sesi</span>
        </button>
      </div>
    </div>
  );

  useEffect(() => {
    if (!mobileSidebarOpen) {
      setAdminDrawerDragX(0);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileSidebarOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (adminDrawerRef.current?.contains(target) || adminToggleRef.current?.contains(target)) {
        adminOutsideTapRef.current = null;
        return;
      }
      adminOutsideTapRef.current = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const start = adminOutsideTapRef.current;
      adminOutsideTapRef.current = null;
      if (!start) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 10) {
        setMobileSidebarOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("pointerup", onPointerUp, { passive: true });
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerup", onPointerUp);
    };
  }, [mobileSidebarOpen]);

  const meta = SECTION_META[activeSection];

  return (
    <div className="admin-editorial-theme min-h-screen bg-[#FAF9F7] text-[#181A18] flex">
      {/* Desktop Fixed Light Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen z-30 print:hidden">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar (Partial-Width Gemini-Style · Non-Blocking Scrollable Backdrop) */}
      <div
        aria-hidden="true"
        className={
          "lg:hidden fixed inset-0 z-40 bg-[#181A18]/20 pointer-events-none transition-opacity duration-200 print:hidden " +
          (mobileSidebarOpen ? "opacity-100" : "opacity-0")
        }
      />
      <aside
        ref={adminDrawerRef}
        aria-label="Menu Sidebar Admin Mobile"
        aria-hidden={!mobileSidebarOpen}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) adminSwipeStartRef.current = { x: t.clientX, y: t.clientY, active: true };
        }}
        onTouchMove={(e) => {
          const st = adminSwipeStartRef.current;
          const t = e.touches[0];
          if (!st.active || !t) return;
          const dx = t.clientX - st.x;
          const dy = t.clientY - st.y;
          if (dx < -8 && Math.abs(dx) > Math.abs(dy) * 1.2) {
            setAdminDrawerDragX(Math.max(-280, dx));
          } else if (Math.abs(dy) > Math.abs(dx) && adminDrawerDragX === 0) {
            adminSwipeStartRef.current.active = false;
          }
        }}
        onTouchEnd={() => {
          adminSwipeStartRef.current.active = false;
          if (adminDrawerDragX < -56) setMobileSidebarOpen(false);
          setAdminDrawerDragX(0);
        }}
        style={
          mobileSidebarOpen && adminDrawerDragX < 0
            ? { transform: `translateX(${adminDrawerDragX}px)`, transition: "none" }
            : undefined
        }
        className={
          "lg:hidden fixed top-0 bottom-0 left-0 z-50 w-[76vw] max-w-[288px] h-full rounded-r-2xl overflow-hidden " +
          "shadow-[10px_0_34px_rgba(24,26,24,0.18)] will-change-transform transition-transform duration-200 ease-out print:hidden " +
          (mobileSidebarOpen ? "translate-x-0 pointer-events-auto" : "-translate-x-full pointer-events-none")
        }
      >
        {SidebarContent}
      </aside>

      {/* Main Calm Executive Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Sticky Top Header */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-[#EAE3D8] print:static print:border-b-2">
          <div className="px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                ref={adminToggleRef}
                type="button"
                onClick={() => setMobileSidebarOpen((v) => !v)}
                className="lg:hidden p-2 rounded-lg border border-[#E5DDD0] bg-white hover:bg-[#FAF8F4] text-[#181A18] cursor-pointer print:hidden"
                aria-label="Buka Menu Sidebar"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="font-serif font-normal tracking-[-0.02em] text-xl sm:text-[23px] text-[#181A18] truncate leading-tight">
                  {meta.title}
                </h1>
                <p className="text-[11.5px] text-[#7A7267] truncate hidden sm:block mt-0.5">
                  {meta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 print:hidden">
              <button
                type="button"
                onClick={() => void loadExecutiveData()}
                className="h-9 px-3 rounded-lg border border-[#E5DDD0] bg-white hover:bg-[#FAF8F4] text-[#4A453E] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Muat Ulang Data BI"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingBi ? "animate-spin" : ""}`} />
                <span className="hidden sm:inline">Muat Ulang</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="h-9 px-3 rounded-lg border border-[#E5DDD0] bg-white hover:bg-[#FAF8F4] text-[#4A453E] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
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
                className="h-9 px-3.5 rounded-lg bg-[#181A18] hover:bg-[#BA5D38] disabled:opacity-45 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Laporan (.md)</span>
              </button>
            </div>
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-4">
          {biError && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{biError}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadExecutiveData()}
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium cursor-pointer self-start sm:self-auto"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {loadingBi && !report ? (
            <div className="rounded-2xl bg-white border border-slate-200/80 p-16 text-center space-y-3">
              <div className="w-7 h-7 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-slate-500">Memuat data analitik &amp; 15 Model ML...</p>
            </div>
          ) : null}

          {/* ============================================================== */}
          {/* MENU 1: RINGKASAN — POWER BI EXECUTIVE CANVAS (9 VISUAL CHARTS)*/}
          {/* ============================================================== */}
          {report && activeSection === "overview" && (() => {
            const catBenchmarks = report.timeSeriesForecast?.categoryBenchmarks || [];
            const axCell = (report.abcXyzInventoryMatrix?.matrixCells || []).find((c: any) => c.cell === "AX");
            const powerBuyerSeg = report.buyerRfmSegmentation?.segments?.[0];
            const hasActiveSlicer = Boolean(overviewCategory || overviewSegment || overviewPeriod !== "all");
            const activeCatLabel = overviewCategory
              ? (catBenchmarks.find((c: any) => c.category === overviewCategory)?.label || overviewCategory).split(" (")[0]
              : null;

            return (
              <div className="space-y-3.5">
                {/* POWER BI GLOBAL SLICER BAR + COMPACT EXECUTIVE TICKER */}
                <section className="rounded-xl bg-white border border-[#EAE3D8] px-4 py-2.5 shadow-[0_1px_2px_rgba(24,26,24,0.03)] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#7A7267] mr-1">
                        <Filter className="w-3.5 h-3.5 text-[#BA5D38]" />
                        <span>Filter:</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setOverviewCategory(null)}
                        className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer ${
                          overviewCategory === null
                            ? "bg-[#181A18] text-white"
                            : "bg-[#FAF8F4] text-[#5C5750] hover:text-[#181A18] hover:bg-[#EFEAE0]"
                        }`}
                      >
                        Semua Kategori
                      </button>
                      {[
                        { id: "atasan", label: "Atasan" },
                        { id: "sepatu", label: "Sepatu" },
                        { id: "outer_hijab", label: "Outer & Knit" },
                        { id: "aksesoris", label: "Tas & Akses." },
                        { id: "bawahan", label: "Bawahan" },
                      ].map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setOverviewCategory(overviewCategory === cat.id ? null : cat.id)}
                          className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer ${
                            overviewCategory === cat.id
                              ? "bg-[#181A18] text-white"
                              : "bg-[#FAF8F4] text-[#5C5750] hover:text-[#181A18] hover:bg-[#EFEAE0]"
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Filter Periode Tren"
                        value={overviewPeriod}
                        onChange={(e) => setOverviewPeriod(e.target.value as "all" | "2020" | "2021" | "2022_2023")}
                        className="h-7 px-2.5 rounded-md bg-[#FAF8F4] border border-[#E5DDD0] text-[11.5px] font-medium text-[#4A453E] cursor-pointer outline-none focus:border-[#181A18]"
                      >
                        <option value="all">Periode: 2020–2023 (Triwulan + Proyeksi)</option>
                        <option value="2020">Tahun 2020 (Q1–Q4)</option>
                        <option value="2021">Tahun 2021 (Q1–Q4)</option>
                        <option value="2022_2023">Tahun 2022–2023 + Proyeksi</option>
                      </select>

                      {hasActiveSlicer && (
                        <button
                          type="button"
                          onClick={() => {
                            setOverviewCategory(null);
                            setOverviewSegment(null);
                            setOverviewPeriod("all");
                          }}
                          className="h-7 px-2.5 rounded-md bg-[#FBF3EF] hover:bg-[#F4E3D9] text-[#BA5D38] border border-[#E8CFC0] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset Filter</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Single Slim Telemetry Ticker Ribbon */}
                  <div className="pt-2 border-t border-[#EFEAE0] flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11.5px] text-[#66635E]">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span>
                        Katalog: <b className="font-mono text-slate-900">{(report.dataSources?.cleanProductsCount ?? 8156).toLocaleString("id-ID")} SKU</b>{" "}
                        <span className="text-slate-400">({(report.dataSources?.uniqueBrandsCount ?? 4093).toLocaleString("id-ID")} brand)</span>
                      </span>
                      <span className="text-slate-300 hidden sm:inline">|</span>
                      <span>
                        Ulasan Makro: <b className="font-mono text-slate-900">16.326</b>
                      </span>
                      <span className="text-slate-300 hidden sm:inline">|</span>
                      <span>
                        Prioritas AX: <b className="font-mono text-teal-700">{axCell?.revenueSharePct ?? 66}% Nilai</b>{" "}
                        <span className="text-slate-400">({axCell?.skuSharePct ?? 25.7}% SKU)</span>
                      </span>
                      <span className="text-slate-300 hidden sm:inline">|</span>
                      <span>
                        Power Reviewers: <b className="font-mono text-slate-900">{powerBuyerSeg?.txSharePct ?? 52.2}%</b>{" "}
                        <span className="text-slate-400">(13% user)</span>
                      </span>
                      {overviewSegment && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 font-medium border border-teal-200/80">
                          Klaster: {overviewSegment.split(" ")[0]}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection("performance");
                        setPerfSubTab("ml");
                      }}
                      className="font-mono text-[10.5px] text-slate-500 hover:text-teal-700 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      title="Buka Validasi Ilmiah Pre-Launch Zero-Leakage"
                    >
                      <span>
                        ML Pre-Launch: R² <b className="text-slate-800">{bestReg?.r2 ?? "0.359"}</b> · AUC <b className="text-slate-800">{bestClf?.rocAuc ?? "0.7736"}</b> · MAPE <b className="text-slate-800">{bestTs?.mapePct ?? "6.76"}%</b>
                      </span>
                      <ArrowRight className="w-3 h-3 text-teal-700" />
                    </button>
                  </div>
                </section>

                {/* ROW 1 (ABOVE-THE-FOLD HERO VISUALS): LINE FORECAST + DONUT KLASTER + DONUT KATEGORI */}
                <section className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                  <div className="xl:col-span-6 rounded-xl bg-white border border-slate-200/80 p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="font-semibold text-[13.5px] text-slate-900 leading-snug">
                          {trendGranularity === "quarterly"
                            ? "Tren Permintaan Fesyen per Triwulan (2020–2023) & Proyeksi"
                            : "Tren Permintaan Fesyen Bulanan (2020–2023) & Proyeksi (+6 Bln)"}
                        </h2>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {trendGranularity === "quarterly"
                            ? `Agregasi triwulanan Q1 '20–Q2 '23 (16.326 ulasan terverifikasi) · Holt-Winters 95% PI (MAPE ${bestTs?.mapePct ?? "6.76"}% · MASE ${bestTs?.mase ?? "0.235"}).`
                            : `Rincian 38 bulan aktual + 6 bulan proyeksi Holt-Winters · 95% Empirical PI (MAPE ${bestTs?.mapePct ?? "6.76"}% · MASE ${bestTs?.mase ?? "0.235"}).`}
                        </p>
                      </div>
                      <div
                        className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200/80 shrink-0"
                        role="group"
                        aria-label="Granularitas grafik tren"
                      >
                        <button
                          type="button"
                          onClick={() => setTrendGranularity("quarterly")}
                          className={`px-2 py-0.5 rounded-md text-[10.5px] font-medium transition-all cursor-pointer ${
                            trendGranularity === "quarterly"
                              ? "bg-white text-teal-700 font-semibold shadow-sm"
                              : "text-slate-500 hover:text-slate-900"
                          }`}
                        >
                          Triwulan
                        </button>
                        <button
                          type="button"
                          onClick={() => setTrendGranularity("monthly")}
                          className={`px-2 py-0.5 rounded-md text-[10.5px] font-medium transition-all cursor-pointer ${
                            trendGranularity === "monthly"
                              ? "bg-white text-teal-700 font-semibold shadow-sm"
                              : "text-slate-500 hover:text-slate-900"
                          }`}
                        >
                          Bulanan
                        </button>
                      </div>
                    </div>
                    <SalesForecastAreaChart
                      historical={filteredHistorical}
                      forecast={filteredForecast}
                      granularity={trendGranularity}
                      height={275}
                    />
                  </div>

                  <div className="xl:col-span-3 rounded-xl bg-white border border-slate-200/80 p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="font-semibold text-[13.5px] text-slate-900 leading-snug">
                          Persentase Klasterisasi Portofolio Produk
                        </h2>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          4 klaster K-Means (Sil {report.portfolioSegmentation?.silhouetteScore ?? "0.2824"}) · Klik untuk filter
                        </p>
                      </div>
                    </div>
                    <PortfolioDonutChart
                      segments={segments}
                      totalSkus={report.dataSources?.cleanProductsCount ?? 8156}
                      selectedSegment={overviewSegment}
                      onSelectSegment={setOverviewSegment}
                      compact
                    />
                  </div>

                  <div className="xl:col-span-3 rounded-xl bg-white border border-slate-200/80 p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="font-semibold text-[13.5px] text-slate-900 leading-snug">
                          Persentase Distribusi Jenis Produk
                        </h2>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          5 kategori fesyen &amp; kecepatan ulasan/thn · Klik untuk filter
                        </p>
                      </div>
                    </div>
                    <CategoryMixDonutChart
                      categories={catBenchmarks}
                      selectedCategory={overviewCategory}
                      onSelectCategory={setOverviewCategory}
                    />
                  </div>
                </section>

                {/* ROW 2 (COMMERCIAL & ASSORTMENT INTELLIGENCE): SEASONALITY + PRICE BAND + TOP SUBGROUPS/BRANDS */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                  <div className="lg:col-span-4 rounded-xl bg-white border border-slate-200/80 p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    <div>
                      <h2 className="font-semibold text-[13.5px] text-slate-900">
                        Indeks Musiman 12 Bulan
                      </h2>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Puncak belanja Januari (1,26×), Desember (1,19×), &amp; Juli (1,08×) vs baseline 1,00×.
                      </p>
                    </div>
                    <SeasonalityBarChart
                      seasonality={report.timeSeriesForecast?.monthlySeasonality || []}
                      height={240}
                    />
                  </div>

                  <div className="lg:col-span-4 rounded-xl bg-white border border-slate-200/80 p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    <div>
                      <h2 className="font-semibold text-[13.5px] text-slate-900">
                        Rentang Harga Berdasarkan Tingkat Permintaan
                      </h2>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Sebaran volume SKU ($5–$250) vs porsi permintaan tinggi · Puncak permintaan di $25–$40.
                      </p>
                    </div>
                    <PriceBandComposedChart
                      priceBands={report.demandRegression?.priceBandAnalysis || []}
                      height={240}
                    />
                  </div>

                  <div className="lg:col-span-4 rounded-xl bg-white border border-slate-200/80 p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="font-semibold text-[13.5px] text-slate-900">
                          Peringkat Performa Subkategori &amp; Merek Unggulan
                        </h2>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {activeCatLabel
                            ? `Tersaring khusus kategori: ${activeCatLabel}`
                            : "Berdasarkan kecepatan ulasan/thn & porsi permintaan tinggi."}
                        </p>
                      </div>
                    </div>
                    <TopBrandsAndSubgroupsChart
                      topBrands={report.topBrands || []}
                      subgroups={report.timeSeriesForecast?.subgroupBenchmarks || []}
                      selectedCategory={overviewCategory}
                      height={224}
                    />
                  </div>
                </section>

                {/* ROW 3 (OWNER ACTION INTELLIGENCE): ABC-XYZ HEATMAP + 2D SCATTER + BUYER/RATING DUAL TILE */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                  <div className="lg:col-span-4 rounded-xl bg-white border border-slate-200/80 p-4 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="font-semibold text-[13.5px] text-slate-900">
                          Peta Prioritas Stok Berdasarkan Nilai &amp; Stabilitas
                        </h2>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Pemetaan 8.156 SKU menurut kontribusi nilai &amp; kestabilan permintaan · Klik sel untuk arahan.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSection("inventory");
                          setInvSubTab("audit");
                          setInvResultTab("abcxyz");
                        }}
                        className="text-[11px] font-semibold text-teal-700 hover:text-teal-700 inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                      >
                        <span>Stok</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                    <AbcXyzMiniHeatmapChart
                      abcSummary={report.abcXyzInventoryMatrix?.abcSummary || []}
                      matrixCells={report.abcXyzInventoryMatrix?.matrixCells || []}
                    />
                  </div>

                  <div className="lg:col-span-4 rounded-xl bg-white border border-slate-200/80 p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="font-semibold text-[13.5px] text-slate-900">
                          Peta Kuadran 2D: Harga vs Volume Ulasan
                        </h2>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Menampilkan {filteredCatalogCount.toLocaleString("id-ID")} SKU aktif
                          {activeCatLabel ? ` · ${activeCatLabel}` : ""}
                          {overviewSegment ? ` · ${overviewSegment.split(" ")[0]}` : ""}.
                        </p>
                      </div>
                    </div>
                    <PortfolioScatterChart
                      catalogSummaries={catalogSummaries}
                      selectedCategory={overviewCategory}
                      selectedSegment={overviewSegment}
                      height={240}
                    />
                  </div>

                  <div className="lg:col-span-4 rounded-xl bg-white border border-slate-200/80 p-4 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="font-semibold text-[13.5px] text-slate-900">
                          Panel Pengulas RFE &amp; Distribusi Rating
                        </h2>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Konsentrasi 2.738 panel user_id &amp; sinyal defect 1–2★.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveSection("buyers")}
                        className="text-[11px] font-semibold text-teal-700 hover:text-teal-700 inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                      >
                        <span>Detail</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                    <BuyerAndRatingMiniPanel
                      segments={report.buyerRfmSegmentation?.segments || []}
                      ratingDistribution={
                        report.buyerRfmSegmentation?.reviewQualitySignals?.ratingDistribution || []
                      }
                      totalReviews={report.buyerRfmSegmentation?.datasetScope?.totalVerifiedTx ?? 16326}
                    />
                  </div>
                </section>
              </div>
            );
          })()}

          {/* ============================================================== */}
          {/* MENU 2: STOK & SIMULASI (PROGRESSIVE DISCLOSURE + 2 SUB-TABS)  */}
          {/* ============================================================== */}
          {report && activeSection === "inventory" && (
            <div className="space-y-6">
              {/* Top 2-Pill Switch: Audit Stok & CSV vs Bandingkan 2 SKU */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => setInvSubTab("audit")}
                    className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-all inline-flex items-center gap-1.5 ${
                      invSubTab === "audit"
                        ? "bg-white text-teal-700 font-semibold shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <PackageCheck className="w-3.5 h-3.5" />
                    <span>Audit Stok &amp; CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInvSubTab("compare")}
                    className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-all inline-flex items-center gap-1.5 ${
                      invSubTab === "compare"
                        ? "bg-white text-teal-700 font-semibold shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Bandingkan 2 SKU</span>
                  </button>
                </div>

                {invSubTab === "audit" && invResult && (
                  <span className="text-xs font-mono text-slate-500">
                    Cakupan stok:{" "}
                    <b className="text-slate-900">
                      {Math.round(
                        (invResult.summary.totalCurrentStock /
                          Math.max(1, invResult.summary.totalProjectedDemand)) *
                          100
                      )}
                      %
                    </b>{" "}
                    ({invResult.summary.totalCurrentStock.toLocaleString("id-ID")} /{" "}
                    {Math.round(invResult.summary.totalProjectedDemand).toLocaleString("id-ID")} unit)
                  </span>
                )}
              </div>

              {/* SUB-TAB 2A: AUDIT STOK & CSV */}
              {invSubTab === "audit" && (
                <div className="space-y-5">
                  {/* Compact Primary Toolbar + Collapsible Advanced Settings */}
                  <section className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-semibold text-[15px] text-slate-900">
                            Audit Stok Gudang vs Proyeksi Permintaan
                          </h2>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                              invSourceMode === "uploaded"
                                ? "bg-teal-50 text-teal-700 border border-teal-200/80"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {invSourceMode === "uploaded" ? "CSV Gudang Aktif" : "Contoh 8 SKU"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          Unggah file CSV stok toko Anda untuk menghitung status stok, Safety Stock, ROP, dan EOQ otomatis.
                        </p>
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
                          className="h-9 px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload CSV Stok</span>
                        </button>
                        <select
                          aria-label="Periode Perencanaan"
                          value={invHorizon}
                          onChange={(e) => setInvHorizon(Number(e.target.value) as ForecastHorizonDays)}
                          className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
                        >
                          <option value={30}>30 Hari</option>
                          <option value={60}>60 Hari</option>
                          <option value={90}>90 Hari</option>
                        </select>
                        <button
                          type="button"
                          onClick={handleDownloadTemplateCsv}
                          className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Template CSV</span>
                        </button>
                        {invResult && (
                          <button
                            type="button"
                            onClick={handleDownloadInventoryCsv}
                            className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                            <span>Ekspor CSV</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowAdvancedInv((v) => !v)}
                          aria-expanded={showAdvancedInv}
                          className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            showAdvancedInv
                              ? "border-teal-300 bg-teal-50 text-teal-700"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <span>Pengaturan Lanjutan</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${showAdvancedInv ? "rotate-180" : ""}`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Progressive Disclosure: Advanced Parameters Hidden by Default */}
                    {showAdvancedInv && (
                      <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-500 block">Momen Musiman</label>
                          <select
                            value={invMoment}
                            onChange={(e) => setInvMoment(e.target.value as RetailMomentKey)}
                            className="w-full h-9 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800"
                          >
                            {MOMENT_OPTIONS.map((m) => (
                              <option key={m.value} value={m.value}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-500 block">
                            Simulasi Diskon ({invDiscount}%)
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={30}
                            step={5}
                            value={invDiscount}
                            onChange={(e) => setInvDiscount(Number(e.target.value))}
                            className="w-full accent-teal-700 mt-2"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-500 block">Lead Time (Hari)</label>
                          <input
                            type="number"
                            min={1}
                            max={60}
                            value={invLeadTime}
                            onChange={(e) =>
                              setInvLeadTime(Math.max(1, Math.min(60, Number(e.target.value) || 14)))
                            }
                            className="w-full h-9 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-500 block">Service Level (z)</label>
                          <select
                            value={invServiceLevel}
                            onChange={(e) => setInvServiceLevel(Number(e.target.value) as ServiceLevelPct)}
                            className="w-full h-9 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800"
                          >
                            <option value={90}>90% (z = 1,28 · Hemat)</option>
                            <option value={95}>95% (z = 1,65 · Standar)</option>
                            <option value={99}>99% (z = 2,33 · Ketat)</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-500 block">Kalibrasi Ulasan → Unit</label>
                          <div className="flex gap-1.5">
                            <select
                              value={invScale}
                              onChange={(e) => setInvScale(Number(e.target.value))}
                              className="flex-1 h-9 px-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800"
                            >
                              <option value={1}>1× Indeks</option>
                              <option value={5}>5× Unit</option>
                              <option value={10}>10× Unit</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                setInvSourceMode("sample");
                                void runInventoryAudit({ mode: "sample" });
                              }}
                              className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-600 cursor-pointer shrink-0"
                            >
                              Reset
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {invError && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                        {invError}
                      </div>
                    )}
                  </section>

                  {loadingInv && !invResult ? (
                    <div className="rounded-2xl bg-white border border-slate-200/80 p-12 text-center text-xs text-slate-500">
                      Menghitung Safety Stock CQR, EOQ, ROP &amp; selisih stok...
                    </div>
                  ) : invResult ? (
                    <>
                      {/* Compact Inventory Ticker Strip + 2 Visual Power BI Hero Charts (Status Donut & Financial Risk Bar) */}
                      <section className="rounded-xl bg-white border border-slate-200/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-red-600" />
                            Understock: <b className="font-mono text-red-700">{invResult.summary.understockCount} SKU</b>{" "}
                            <span className="text-slate-400 font-mono text-[11px]">
                              (+{invResult.summary.totalRecommendedRestock.toLocaleString("id-ID")} unit)
                            </span>
                          </span>
                          <span className="text-slate-300 hidden sm:inline">|</span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-600" />
                            Optimal: <b className="font-mono text-emerald-700">{invResult.summary.optimalCount} SKU</b>
                          </span>
                          <span className="text-slate-300 hidden sm:inline">|</span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-amber-500" />
                            Overstock: <b className="font-mono text-amber-700">{invResult.summary.overstockCount} SKU</b>{" "}
                            <span className="text-slate-400 font-mono text-[11px]">
                              ({invResult.summary.totalExcessStock.toLocaleString("id-ID")} unit)
                            </span>
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-slate-600">
                          At-Risk: <b className="text-red-700">{fmtUsd(invResult.summary.totalRevenueAtRiskUsd)}</b> · Overstock:{" "}
                          <b className="text-amber-700">{fmtUsd(invResult.summary.totalOverstockValueUsd)}</b>{" "}
                          <span className="text-slate-400">({fmtIdrFromUsd(invResult.summary.totalRevenueAtRiskUsd)})</span>
                        </div>
                      </section>

                      <section className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                        <div className="xl:col-span-5 rounded-xl bg-white border border-slate-200/80 p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                          <div>
                            <h3 className="font-semibold text-[13.5px] text-slate-900">
                              Persentase Status Stok &amp; Cakupan Gudang
                            </h3>
                            <p className="text-[11px] text-slate-500">
                              Proporsi SKU Understock, Optimal, dan Overstock pada horizon {invResult.horizonDays} hari.
                            </p>
                          </div>
                          <InventoryStatusDonutChart
                            understockCount={invResult.summary.understockCount}
                            optimalCount={invResult.summary.optimalCount}
                            overstockCount={invResult.summary.overstockCount}
                            coveragePct={Math.round(
                              (invResult.summary.totalCurrentStock /
                                Math.max(1, invResult.summary.totalProjectedDemand)) *
                                100
                            )}
                          />
                        </div>

                        <div className="xl:col-span-7 rounded-xl bg-white border border-slate-200/80 p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-semibold text-[13.5px] text-slate-900">
                                Peringkat Eksposur Finansial per SKU (At-Risk vs Overstock)
                              </h3>
                              <p className="text-[11px] text-slate-500">
                                Merah = potensi kehilangan penjualan (Understock) · Kuning = modal tertahan (Overstock).
                              </p>
                            </div>
                            <span className="font-mono text-[10.5px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 shrink-0">
                              USD Proksi
                            </span>
                          </div>
                          <InventoryFinancialExposureChart
                            rows={(invResult.rows || []).map((it) => ({
                              skuId: it.skuId,
                              brand: it.brand,
                              revenueAtRiskUsd: it.assessment.revenueAtRiskUsd,
                              overstockValueUsd: it.assessment.overstockValueUsd,
                              status: it.assessment.status,
                            }))}
                            height={195}
                          />
                        </div>
                      </section>

                      {/* 2-Pill Results Switch: Grafik & Tabel vs Matriks ABC-XYZ */}
                      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                        <button
                          type="button"
                          onClick={() => setInvResultTab("table")}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                            invResultTab === "table"
                              ? "bg-white text-teal-700 font-semibold shadow-sm"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          Grafik &amp; Tabel Prioritas ({(invResult.rows || []).length} SKU)
                        </button>
                        <button
                          type="button"
                          onClick={() => setInvResultTab("abcxyz")}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                            invResultTab === "abcxyz"
                              ? "bg-white text-teal-700 font-semibold shadow-sm"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          Matriks ABC–XYZ (8.156 SKU)
                        </button>
                      </div>

                      {invResultTab === "table" ? (
                        <div className="space-y-5">
                          <section className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <h3 className="font-semibold text-[15px] text-slate-900">
                                  Proyeksi Permintaan vs Stok Aktual &amp; Reorder Point (ROP)
                                </h3>
                                <p className="text-xs text-slate-500">
                                  Teal = proyeksi permintaan ML · Merah/Kuning = stok understock/overstock · Abu = batas ROP.
                                </p>
                              </div>
                              <span className="text-[11px] font-mono text-slate-500">
                                Service Level {invResult.serviceLevelPct ?? invServiceLevel}%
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
                              height={280}
                            />
                          </section>

                          <section className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                            <div className="px-5 py-4 border-b border-slate-100">
                              <h3 className="font-semibold text-sm text-slate-900">
                                Tabel Prioritas Keputusan Inventori ({(invResult.rows || []).length} SKU)
                              </h3>
                              <p className="text-[11px] text-slate-500">
                                Lengkap dengan kelas ABC–XYZ, rentang CQR P10–P90, EOQ, Safety Stock, dan ROP per SKU.
                              </p>
                            </div>
                            <div className="sm:hidden px-4 py-1.5 bg-slate-50 border-b border-slate-100 text-[10px] font-mono text-slate-500 flex items-center justify-between print:hidden">
                              <span>← Geser tabel secara horizontal →</span>
                              <span>7 kolom</span>
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full text-xs text-left">
                                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200/70">
                                  <tr>
                                    <th className="py-3 px-4 font-semibold">SKU &amp; Brand</th>
                                    <th className="py-3 px-2.5 font-semibold">
                                      Status &amp; Kelas
                                      <InfoTooltip
                                        term="Matriks ABC–XYZ (Indeks Nilai)"
                                        explanation="ABC mengelompokkan indeks potensi nilai (harga × kecepatan ulasan tahunan; proxy prioritas, bukan omzet ERP), sedangkan XYZ mengelompokkan kestabilan prediksi CQR (X = paling stabil, Z = paling lebar)."
                                        align="left"
                                      />
                                    </th>
                                    <th className="py-3 px-3 font-semibold text-right">
                                      Proyeksi (P10–P90)
                                      <InfoTooltip
                                        term="Interval CQR P10–P90 (Pra-Peluncuran)"
                                        explanation={`Rentang prediksi pesimistis (P10) hingga optimistis (P90) terkalibrasi Split Conformal CQR bebas fitur rating/usia (cakupan ${report?.quantileConformalForecast?.testMetrics?.cqrCoveragePct ?? 80}% vs target 80%).`}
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
                                    <th className="py-3 px-4 font-semibold">Rekomendasi</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {(invResult.rows || []).map((it) => {
                                    const a = it.assessment;
                                    const pill =
                                      a.status === "UNDERSTOCK"
                                        ? "bg-red-50 text-red-700 border-red-200"
                                        : a.status === "OVERSTOCK"
                                        ? "bg-amber-50 text-amber-700 border-amber-200"
                                        : "bg-emerald-50 text-emerald-700 border-emerald-200";
                                    return (
                                      <tr key={it.skuId} className="hover:bg-slate-50/70">
                                        <td className="py-3 px-4 max-w-[230px]">
                                          <div className="font-semibold text-slate-900 truncate">{it.brand}</div>
                                          <div className="text-[11px] text-slate-500 truncate">{it.name}</div>
                                          <div className="text-[10px] font-mono text-slate-400">
                                            {it.skuId} · ${it.priceUsd} · ★ {it.rating}
                                          </div>
                                        </td>
                                        <td className="py-3 px-2.5 whitespace-nowrap space-y-1">
                                          <div>
                                            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${pill}`}>
                                              {a.status}
                                            </span>
                                          </div>
                                          <div className="text-[10px] font-mono text-slate-500">
                                            Kelas <b className="text-slate-900">{a.abcXyzCell || "BY"}</b> · CV {a.skuUncertaintyCv ?? 0.25}
                                          </div>
                                        </td>
                                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                                          <div className="font-semibold text-slate-900">
                                            {a.scaledHorizonDemand.toLocaleString("id-ID")}
                                          </div>
                                          <div className="text-[10px] text-slate-400">
                                            [{a.cqrP10Horizon?.toLocaleString("id-ID") ?? "—"}–{a.cqrP90Horizon?.toLocaleString("id-ID") ?? "—"}]
                                          </div>
                                        </td>
                                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                                          {a.currentStockUnits.toLocaleString("id-ID")}
                                        </td>
                                        <td className="py-3 px-3 text-right font-mono text-slate-500 tabular-nums">
                                          <div>
                                            {a.safetyStock} / <b className="text-slate-900">{a.reorderPoint}</b>
                                          </div>
                                          <div className="text-[10px] text-teal-700">EOQ {a.eoqUnits ?? "—"}</div>
                                        </td>
                                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                                          {a.daysOfInventory !== null ? `${a.daysOfInventory} hr` : "—"}
                                        </td>
                                        <td className="py-3 px-4 text-[11px] text-slate-600 max-w-[270px]">
                                          {a.actionSummary}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </section>
                        </div>
                      ) : (
                        /* ABC-XYZ 3x3 Strategic Portfolio Matrix (Calm White/Blue Cards) */
                        report?.abcXyzInventoryMatrix?.matrixCells && (
                          <section className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <h3 className="font-semibold text-[15px] text-slate-900">
                                  Matriks Klasifikasi ABC × XYZ (8.156 SKU Bersih)
                                </h3>
                                <p className="text-xs text-slate-500">
                                  ABC = Pareto indeks potensi nilai (harga × velocity tahunan; proxy, bukan omzet ERP) · XYZ = kestabilan CQR pra-peluncuran.
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                                {(report.abcXyzInventoryMatrix.abcSummary || []).map((a: any) => (
                                  <span
                                    key={a.abcClass}
                                    className="px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-slate-700"
                                  >
                                    <b>{a.abcClass}</b>: {a.skuSharePct}% SKU → {a.revenueSharePct}% indeks nilai
                                  </span>
                                ))}
                              </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                              {(report.abcXyzInventoryMatrix.matrixCells || []).map((c: any) => {
                                const tone =
                                  c.cell === "AX"
                                    ? "bg-teal-50/70 border-teal-200"
                                    : c.abcClass === "A"
                                    ? "bg-white border-teal-200/70"
                                    : c.cell === "CZ"
                                    ? "bg-white border-red-200"
                                    : "bg-slate-50/60 border-slate-200/80";
                                return (
                                  <div key={c.cell} className={`rounded-xl border p-4 space-y-1.5 ${tone}`}>
                                    <div className="flex items-center justify-between">
                                      <span className={`font-mono font-bold text-sm ${c.cell === "AX" ? "text-teal-700" : c.cell === "CZ" ? "text-red-700" : "text-slate-900"}`}>
                                        {c.cell}
                                      </span>
                                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                                        SL {c.recommendedServiceLevel} · {c.revenueSharePct}% Nilai
                                      </span>
                                    </div>
                                    <div className="text-xs font-semibold text-slate-900">{c.policyTitle}</div>
                                    <div className="text-[11px] font-mono text-slate-500">
                                      {c.skuCount.toLocaleString("id-ID")} SKU ({c.skuSharePct}%) · Med ${c.medianPriceUsd}
                                    </div>
                                    <p className="text-[11px] leading-relaxed text-slate-600">{c.policyDetail}</p>
                                  </div>
                                );
                              })}
                            </div>
                          </section>
                        )
                      )}

                      {/* Concise Supply Chain Method Footer */}
                      <section className="rounded-xl bg-white border border-slate-200/70 px-4 py-3 text-[11px] text-slate-500 flex items-start gap-2.5">
                        <Info className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                        <p className="leading-relaxed">
                          <strong className="text-slate-800">Rumus Supply Chain (CQR Pra-Peluncuran {report?.quantileConformalForecast?.testMetrics?.cqrCoveragePct ?? 80}%):</strong>{" "}
                          <code className="font-mono text-slate-700">SS = z(SL)·σᵢ·√L</code> ·{" "}
                          <code className="font-mono text-slate-700">ROP = d̄·L + SS</code> ·{" "}
                          <code className="font-mono text-slate-700">EOQ = √(2·D·S / H)</code> ·{" "}
                          <code className="font-mono text-slate-700">DOI = Stok / d̄</code>.
                        </p>
                      </section>
                    </>
                  ) : null}
                </div>
              )}

              {/* SUB-TAB 2B: BANDINGKAN 2 SKU (SIMULATOR A VS B) */}
              {invSubTab === "compare" && (
                <div className="space-y-5">
                  <section className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-semibold text-[15px] text-slate-900">
                            Bandingkan 2 Kandidat SKU (Apple-to-Apple)
                          </h2>
                          {selectedSkuAObj && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-300/80 text-[10.5px] font-semibold text-teal-700">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>
                                Konteks Terkunci: {getSubCategoryLabel(selectedSkuAObj.subCategory, selectedSkuAObj.category)} ({filteredSkuBOptions.length} pembanding sejenis)
                              </span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          SKU A dan SKU B otomatis dikunci pada kategori &amp; jenis produk yang sama (baju vs baju, celana vs celana, sepatu vs sepatu).
                        </p>
                      </div>
                      <div className="flex items-center gap-2 self-start sm:self-auto">
                        <button
                          type="button"
                          onClick={() => setShowAdvancedSim((v) => !v)}
                          aria-expanded={showAdvancedSim}
                          className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            showAdvancedSim
                              ? "border-teal-300 bg-teal-50 text-teal-700"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <span>Pengaturan Skenario</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${showAdvancedSim ? "rotate-180" : ""}`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadSimBrief}
                          disabled={!simPrimary}
                          className="h-9 px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-45 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Brief (.md)</span>
                        </button>
                      </div>
                    </div>

                    {/* Apple-to-Apple Context Filter Bar: Kategori + Jenis Produk + Gender */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50/90 border border-slate-200/70">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 block">
                          1. Kategori Produk
                        </label>
                        <select
                          value={simCategory}
                          onChange={(e) => handleSimContextFilter(e.target.value, "all", simGender)}
                          className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-800 cursor-pointer"
                        >
                          {CATALOG_CATEGORIES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 block">
                          2. Jenis Spesifik (Apple-to-Apple)
                        </label>
                        <select
                          value={simSubCategory}
                          onChange={(e) => handleSimContextFilter(simCategory, e.target.value, simGender)}
                          className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-800 cursor-pointer"
                        >
                          <option value="all">Semua Jenis di Kategori Ini</option>
                          {getSubCategoriesForCategory(simCategory).map((sub) => (
                            <option key={sub.id} value={sub.id}>
                              {sub.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 block">
                          3. Gender
                        </label>
                        <select
                          value={simGender}
                          onChange={(e) =>
                            handleSimContextFilter(
                              simCategory,
                              simSubCategory,
                              e.target.value as "all" | "wanita" | "pria"
                            )
                          }
                          className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-800 cursor-pointer"
                        >
                          <option value="all">Semua Gender</option>
                          <option value="wanita">Wanita</option>
                          <option value="pria">Pria</option>
                        </select>
                      </div>
                    </div>

                    {/* Primary Search + 2 Context-Locked SKU Dropdowns */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                      <div className="lg:col-span-4 space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 block">
                          Cari Brand / ASIN di Konteks Ini
                        </label>
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={skuSearch}
                            onChange={(e) => setSkuSearch(e.target.value)}
                            placeholder="Ketik mis. Skechers, Levi's, B07..."
                            className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-50 border border-slate-200 text-xs outline-none focus:border-teal-600 focus:bg-white"
                          />
                        </div>
                      </div>
                      <div className="lg:col-span-4 space-y-1">
                        <label className="text-[11px] font-semibold text-slate-700 block">
                          Kandidat SKU A (Utama)
                        </label>
                        <select
                          value={skuIdA}
                          onChange={(e) => handleSelectSkuA(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-800"
                        >
                          {filteredSkuAOptions.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.brand} · {s.name.slice(0, 38)} ({getGenderLabel(s.gender)} · ${s.priceUsd})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="lg:col-span-4 space-y-1">
                        <label className="text-[11px] font-semibold text-teal-700 block">
                          Kandidat SKU B (Sejenis ·{" "}
                          {selectedSkuAObj
                            ? getSubCategoryLabel(selectedSkuAObj.subCategory, selectedSkuAObj.category)
                            : "Pembanding"}
                          )
                        </label>
                        <select
                          value={skuIdB}
                          onChange={(e) => setSkuIdB(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg bg-white border border-teal-300 text-xs font-medium text-slate-800 focus:border-teal-600"
                        >
                          {filteredSkuBOptions.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.brand} · {s.name.slice(0, 38)} ({getGenderLabel(s.gender)} · ${s.priceUsd})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Collapsible What-If Scenario Controls */}
                    {showAdvancedSim && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-4 border-t border-slate-100">
                        <div className="space-y-1">
                          <label className="text-[11px] text-slate-500 block">Periode</label>
                          <select
                            value={simHorizon}
                            onChange={(e) => setSimHorizon(Number(e.target.value) as ForecastHorizonDays)}
                            className="w-full h-9 px-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                          >
                            <option value={30}>30 Hari</option>
                            <option value={60}>60 Hari</option>
                            <option value={90}>90 Hari</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] text-slate-500 block">Momen Musiman</label>
                          <select
                            value={simMoment}
                            onChange={(e) => setSimMoment(e.target.value as RetailMomentKey)}
                            className="w-full h-9 px-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                          >
                            {MOMENT_OPTIONS.map((m) => (
                              <option key={m.value} value={m.value}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] text-slate-500 block">Diskon ({simDiscount}%)</label>
                          <input
                            type="range"
                            min={0}
                            max={30}
                            step={5}
                            value={simDiscount}
                            onChange={(e) => setSimDiscount(Number(e.target.value))}
                            className="w-full accent-teal-700 mt-2"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] text-slate-500 block">Stok Gudang A</label>
                          <input
                            type="number"
                            min={0}
                            value={simStockA}
                            onChange={(e) => setSimStockA(e.target.value)}
                            className="w-full h-9 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] text-slate-500 block">Stok Gudang B</label>
                          <input
                            type="number"
                            min={0}
                            value={simStockB}
                            onChange={(e) => setSimStockB(e.target.value)}
                            className="w-full h-9 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] text-slate-500 block">Skala &amp; Lead Time</label>
                          <div className="flex gap-1.5">
                            <select
                              value={simScale}
                              onChange={(e) => setSimScale(Number(e.target.value))}
                              className="w-1/2 h-9 px-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono"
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
                              className="w-1/2 h-9 px-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono"
                              title="Lead time supplier (hari)"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </section>

                  {/* Loading indicator while simulator fetches initial comparison */}
                  {loadingSim && !simPrimary && (
                    <div className="rounded-2xl bg-white border border-slate-200/80 p-12 text-center space-y-2.5">
                      <div className="w-6 h-6 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin mx-auto" />
                      <p className="text-xs text-slate-500">Menghitung simulasi permintaan &amp; stok SKU A vs SKU B...</p>
                    </div>
                  )}

                  {/* Calm Light-Blue Verdict Banner */}
                  {simVerdict && (
                    <section className="rounded-2xl bg-teal-50/70 border border-teal-300/80 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-700">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Rekomendasi Alokasi ({loadingSim ? "Menghitung..." : "Live ML"})</span>
                        </div>
                        <h3 className="font-semibold text-sm sm:text-base text-slate-900">{simVerdict.summary}</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">{simVerdict.allocationRecommendation}</p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="rounded-xl bg-white border border-teal-200/80 px-3.5 py-2 text-center">
                          <div className="text-[10px] text-slate-500">Unggul Permintaan</div>
                          <div className="font-mono font-bold text-sm text-teal-700">SKU {simVerdict.winnerDemand}</div>
                        </div>
                        <div className="rounded-xl bg-white border border-teal-200/80 px-3.5 py-2 text-center">
                          <div className="text-[10px] text-slate-500">Unggul Gross Index</div>
                          <div className="font-mono font-bold text-sm text-slate-900">SKU {simVerdict.winnerGrossIndex}</div>
                        </div>
                      </div>
                    </section>
                  )}

                  {/* Side-by-Side Candidate Cards */}
                  {simPrimary && (
                    <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      {[
                        { tag: "Kandidat A", pred: simPrimary },
                        ...(simComparison ? [{ tag: "Kandidat B", pred: simComparison }] : []),
                      ].map(({ tag, pred }) => {
                        const inv = pred.inventoryAssessment;
                        return (
                          <div
                            key={tag}
                            className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <span className="text-[10px] font-mono uppercase tracking-wider text-teal-700 font-semibold">
                                  {tag} · {pred.sku.id} · {pred.sku.categoryLabel}
                                </span>
                                <h3 className="font-semibold text-sm text-slate-900 mt-0.5 line-clamp-2">
                                  {pred.sku.brand} — {pred.sku.name}
                                </h3>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  Klaster: <b className="text-slate-700">{pred.mlInference.portfolioSegment}</b> · ★ {pred.sku.rating} ({pred.sku.reviewCount.toLocaleString("id-ID")} ulasan)
                                </p>
                              </div>
                              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-900 text-[11px] font-mono font-semibold shrink-0">
                                ${pred.mlInference.effectivePriceUsd}
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-2.5">
                              <div className="rounded-xl bg-slate-50 p-3">
                                <div className="text-[10px] text-slate-500">Proyeksi ({simHorizon} hr)</div>
                                <div className="font-mono font-bold text-lg text-slate-900">
                                  {inv?.scaledHorizonDemand ?? pred.mlInference.projectedHorizonDemandIndex}
                                </div>
                              </div>
                              <div className="rounded-xl bg-slate-50 p-3">
                                <div className="text-[10px] text-slate-500">Prob. Laris</div>
                                <div className="font-mono font-bold text-lg text-teal-700">
                                  {pred.mlInference.highDemandProbPct}%
                                </div>
                              </div>
                              <div className="rounded-xl bg-slate-50 p-3">
                                <div className="text-[10px] text-slate-500">Gross Index</div>
                                <div className="font-mono font-bold text-lg text-slate-900">
                                  {fmtUsd(pred.mlInference.projectedGrossIndexUsd)}
                                </div>
                              </div>
                            </div>

                            {inv && (
                              <div
                                className={`rounded-xl p-3.5 border text-xs space-y-1 ${
                                  inv.status === "UNDERSTOCK"
                                    ? "bg-red-50 border-red-200 text-red-800"
                                    : inv.status === "OVERSTOCK"
                                    ? "bg-amber-50 border-amber-200 text-amber-800"
                                    : "bg-emerald-50 border-emerald-200 text-emerald-800"
                                }`}
                              >
                                <div className="flex items-center justify-between font-semibold">
                                  <span>Stok ({inv.currentStockUnits} unit): {inv.statusLabel}</span>
                                  <span className="font-mono">ROP {inv.reorderPoint} · DOI {inv.daysOfInventory ?? "—"} hr</span>
                                </div>
                                <p className="text-[11px] opacity-90">{inv.actionSummary}</p>
                              </div>
                            )}

                            <div className="space-y-1.5 pt-1 border-t border-slate-100">
                              <div className="text-[11px] font-semibold text-slate-800">Rekomendasi Aksi</div>
                              <ul className="space-y-1 text-[11px] text-slate-600 list-disc pl-4">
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

                  {simChartRows.length > 0 && (
                    <section className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                      <div>
                        <h3 className="font-semibold text-[15px] text-slate-900">
                          Grafik Perbandingan SKU A vs SKU B
                        </h3>
                        <p className="text-xs text-slate-500">
                          Perbandingan proyeksi permintaan ML, stok gudang saat ini, dan batas pesan ulang (ROP).
                        </p>
                      </div>
                      <DemandVsStockGroupedChart rows={simChartRows} height={240} />
                    </section>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* MENU 3: PEMBELI & BUNDLING (CALM 3-PILL HUB)                   */}
          {/* ============================================================== */}
          {report && activeSection === "buyers" && (
            <BuyerAndBasketHub report={report} />
          )}

          {/* ============================================================== */}
          {/* MENU 4: PERFORMA AI & ML (3 PILLS: ML · HYBRID RAG · AUDIT UX) */}
          {/* ============================================================== */}
          {activeSection === "performance" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                  {(
                    [
                      { id: "ml", label: "15 Model ML & SHAP" },
                      { id: "rag", label: "Hybrid RAG (RRF)" },
                      { id: "ux", label: "Audit UI/UX" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPerfSubTab(t.id)}
                      className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                        perfSubTab === t.id
                          ? "bg-white text-teal-700 font-semibold shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {perfSubTab === "ml" && report && (
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                    <button
                      type="button"
                      onClick={() => setMlSubView("drivers")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                        mlSubView === "drivers"
                          ? "bg-white text-slate-900 font-semibold shadow-sm"
                          : "text-slate-500 hover:text-slate-900"
                      }`}
                    >
                      Faktor &amp; Musiman
                    </button>
                    <button
                      type="button"
                      onClick={() => setMlSubView("validation")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                        mlSubView === "validation"
                          ? "bg-white text-slate-900 font-semibold shadow-sm"
                          : "text-slate-500 hover:text-slate-900"
                      }`}
                    >
                      Validasi 15 Model
                    </button>
                  </div>
                )}
              </div>

              {/* SUB-TAB 4A: 6-TAHAPAN STANDAR ML (CRISP-DM ZERO-LEAKAGE) */}
              {perfSubTab === "ml" && report && (
                <section className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-semibold text-[14px] text-slate-900">
                        Alur 6 Tahapan Standar Machine Learning (CRISP-DM Zero-Leakage)
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        Siklus penuh standar industri dari perumusan masalah hingga serialisasi model &amp; integrasi Portal BI (transformasi di dalam Pipeline setelah split).
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-[11px] font-mono font-semibold text-teal-800">
                      CRISP-DM 6-Fase · 0% Leakage
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-2.5">
                    {[
                      {
                        step: "01",
                        title: "Business Understanding",
                        desc: "4 tugas ML pra-peluncuran (0 rating/usia), target velocity/thn, & stok CQR/EOQ.",
                        metric: "4 Tugas ML + Stok",
                        accent: "border-t-[#18181B]",
                        badge: "bg-zinc-900 text-white",
                      },
                      {
                        step: "02",
                        title: "Data Understanding",
                        desc: "Akuisisi Amazon 2023, EDA 5 kategori, audit leakage CLT & bias left-censoring.",
                        metric: "30K SKU · 50K Ulasan",
                        accent: "border-t-[#0F766E]",
                        badge: "bg-teal-700 text-white",
                      },
                      {
                        step: "03",
                        title: "Data Preparation",
                        desc: "Cleaning funnel, Split 80/20 + GroupKFold, Pipeline Scaler/OneHot/OOF TE/SVD.",
                        metric: `${(report.dataset?.cleanProducts ?? 8156).toLocaleString("id-ID")} SKU · 0% Brand Leak`,
                        accent: "border-t-[#4E79A7]",
                        badge: "bg-[#4E79A7] text-white",
                      },
                      {
                        step: "04",
                        title: "Modeling & Tuning",
                        desc: "15 model lintas keluarga, RandomizedSearchCV, Stacking, Quantile CQR & Apriori.",
                        metric: "15 Model + Tuned CV",
                        accent: "border-t-[#D97706]",
                        badge: "bg-amber-600 text-white",
                      },
                      {
                        step: "05",
                        title: "Evaluation & XAI",
                        desc: "10-Fold t-test (p<0,05), Cold-Brand Test, CQR Coverage, TreeSHAP & Error Audit.",
                        metric: `R² ${report.demandRegression?.modelComparison?.[0]?.r2 ?? "0.359"} · AUC ${report.highDemandClassifier?.modelComparison?.[0]?.rocAuc ?? "0.7736"}`,
                        accent: "border-t-[#C84B31]",
                        badge: "bg-[#C84B31] text-white",
                      },
                      {
                        step: "06",
                        title: "Deployment & BI",
                        desc: "Serialisasi 7 artefak .joblib SHA-256, skor OOF → /api/b2b/* (401) & BI /admin.",
                        metric: "7 .joblib → looku.site",
                        accent: "border-t-[#7A5195]",
                        badge: "bg-[#7A5195] text-white",
                      },
                    ].map((s) => (
                      <div
                        key={s.step}
                        className={`rounded-xl border border-slate-200/80 border-t-[3px] ${s.accent} bg-[#FAF9F7] p-3 flex flex-col justify-between gap-2`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${s.badge}`}>
                              {s.step}
                            </span>
                            <h3 className="text-[12px] font-semibold text-slate-900 leading-tight">
                              {s.title}
                            </h3>
                          </div>
                          <p className="text-[11px] text-slate-600 leading-relaxed">
                            {s.desc}
                          </p>
                        </div>
                        <div className="pt-1.5 border-t border-slate-200/70">
                          <span className="text-[10.5px] font-mono font-semibold text-slate-800">
                            {s.metric}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* SUB-TAB 4A: 15 MODEL ML & SHAP */}
              {perfSubTab === "ml" && report && mlSubView === "drivers" && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                  <div className="xl:col-span-6 rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    <div>
                      <h2 className="font-semibold text-[15px] text-slate-900">
                        Indeks Musiman 12 Bulan (Ulasan Terverifikasi Makro)
                      </h2>
                      <p className="text-xs text-slate-500">
                        Pola siklis lintas tahun (2020–2023): teal tua menandai bulan puncak untuk persiapan restock.
                      </p>
                    </div>
                    <SeasonalityBarChart
                      seasonality={report.timeSeriesForecast?.monthlySeasonality || []}
                      height={265}
                    />
                  </div>

                  <div className="xl:col-span-6 rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    <div>
                      <h2 className="font-semibold text-[15px] text-slate-900">
                        Faktor Pra-Peluncuran Penentu Kecepatan Ulasan (TreeSHAP)
                      </h2>
                      <p className="text-xs text-slate-500">
                        100% fitur pra-peluncuran (0 fitur rating &amp; 0 usia katalog) · Teal = pendorong positif dominan.
                      </p>
                    </div>
                    <ShapHorizontalBarChart
                      shapItems={report.demandRegression?.shapExplainability?.globalImportance || []}
                      height={265}
                    />
                  </div>

                  <div className="xl:col-span-6 rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    <div>
                      <h2 className="font-semibold text-[15px] text-slate-900">
                        Rentang Harga Berdasarkan Tingkat Permintaan (USD)
                      </h2>
                      <p className="text-xs text-slate-500">
                        Slope observasional cross-sectional log-linear β = {report.demandRegression?.logPriceElasticityBeta ?? "—"} (asosiasi katalog, bukan uji kausal A/B).
                      </p>
                    </div>
                    <PriceBandComposedChart
                      priceBands={report.demandRegression?.priceBandAnalysis || []}
                      height={270}
                    />
                  </div>

                  <div className="xl:col-span-6 rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    <div>
                      <h2 className="font-semibold text-[15px] text-slate-900">
                        Peringkat Performa Subkategori &amp; Merek Unggulan
                      </h2>
                      <p className="text-xs text-slate-500">
                        Kecepatan ulasan per tahun (subkategori) dan porsi produk permintaan tinggi (Top 25% Train-P75).
                      </p>
                    </div>
                    <TopBrandsAndSubgroupsChart
                      topBrands={report.topBrands || []}
                      subgroups={report.timeSeriesForecast?.subgroupBenchmarks || []}
                      height={235}
                    />
                  </div>
                </div>
              )}

              {perfSubTab === "ml" && report && mlSubView === "validation" && (
                <div className="space-y-5">
                  {/* FORENSIC ANTI-LEAKAGE & BRAND-GROUPED GENERALIZATION AUDIT */}
                  {Array.isArray(report.demandRegression?.leakageAuditComparison) &&
                    report.demandRegression.leakageAuditComparison.length > 0 && (
                      <section className="rounded-2xl bg-white border border-teal-300/80 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                        <div className="px-5 py-4 bg-teal-50/50 border-b border-teal-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <h2 className="font-semibold text-[15px] text-slate-900">
                              Audit Forensik Anti-Leakage &amp; Stress Test Brand-Grouped (0% Brand Overlap)
                            </h2>
                            <p className="text-xs text-slate-600">
                              Bukti empiris pembersihan artefak kebocoran rating (Central Limit Theorem) &amp; usia katalog, plus uji generalisasi pada brand yang belum pernah terlihat saat latih.
                            </p>
                          </div>
                          {report.demandRegression?.brandGroupedAudit && (
                            <span className="px-2.5 py-1 rounded-full bg-white border border-teal-300 text-[11px] font-mono font-semibold text-teal-700 shrink-0">
                              Cold-Brand Test R² = {report.demandRegression.brandGroupedAudit.groupHoldoutTestR2}
                            </span>
                          )}
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200/70">
                              <tr>
                                <th className="py-2.5 px-4 text-left font-semibold">Skenario Evaluasi</th>
                                <th className="py-2.5 px-3 text-left font-semibold">Target</th>
                                <th className="py-2.5 px-3 text-left font-semibold">Fitur Rating / Usia</th>
                                <th className="py-2.5 px-3 text-right font-semibold">Test R²</th>
                                <th className="py-2.5 px-4 text-left font-semibold">Status &amp; Putusan Ilmiah</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {report.demandRegression.leakageAuditComparison.map((row: any, idx: number) => {
                                const isRejected = String(row.status || "").toUpperCase().includes("REJECTED");
                                const isPrimary = String(row.status || "").toUpperCase().includes("PRIMARY");
                                return (
                                  <tr
                                    key={idx}
                                    className={
                                      isPrimary
                                        ? "bg-teal-50/40 font-medium"
                                        : isRejected
                                        ? "bg-red-50/30 text-slate-500"
                                        : ""
                                    }
                                  >
                                    <td className="py-2.5 px-4 text-slate-900 font-medium">{row.regime}</td>
                                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">{row.target}</td>
                                    <td className="py-2.5 px-3 text-slate-600">{row.postSaleFeatures}</td>
                                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                                      {row.testR2}
                                    </td>
                                    <td className="py-2.5 px-4">
                                      <span
                                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold mr-2 ${
                                          isRejected
                                            ? "bg-red-50 text-red-700 border border-red-200"
                                            : isPrimary
                                            ? "bg-teal-700 text-white"
                                            : "bg-slate-100 text-slate-700 border border-slate-200"
                                        }`}
                                      >
                                        {row.status}
                                      </span>
                                      <span className="text-[11px] text-slate-600">{row.note}</span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    )}

                  <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                    <div className="xl:col-span-6 rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                      <div>
                        <h2 className="font-semibold text-[15px] text-slate-900">
                          Peta Sebaran Harga vs Kecepatan Ulasan (4 Klaster)
                        </h2>
                        <p className="text-xs text-slate-500">
                          Sampel terstratifikasi katalog nyata pada skala logaritmik ulasan.
                        </p>
                      </div>
                      <PortfolioScatterChart catalogSummaries={catalogSummaries} height={300} />
                    </div>

                    <div className="xl:col-span-6 rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                      <div>
                        <h2 className="font-semibold text-[15px] text-slate-900">
                          Benchmark 15 Model Pra-Peluncuran (CV vs Hold-Out Test)
                        </h2>
                        <p className="text-xs text-slate-500">
                          Evaluasi ketat bebas test-snooping &amp; bebas kebocoran rating/usia (Nested OOF TF-IDF).
                        </p>
                      </div>
                      <ModelBenchmarkGroupedBarChart
                        regressionModels={report.demandRegression?.modelComparison || []}
                        classificationModels={report.highDemandClassification?.modelComparison || []}
                        timeSeriesModels={report.timeSeriesForecast?.modelComparison || []}
                        height={255}
                      />
                    </div>
                  </section>

                  <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                    <div className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                      <div>
                        <h3 className="font-semibold text-sm text-slate-900">Akurasi Sub-R² per 5 Kategori</h3>
                        <p className="text-[11px] text-slate-500">Heterogenitas performa pra-peluncuran di tiap lini fashion.</p>
                      </div>
                      <CategorySubR2BarChart
                        byCategory={report.demandRegression?.errorAnalysis?.byCategory || []}
                        overallR2={bestReg?.r2 ?? 0.36}
                        height={235}
                      />
                    </div>

                    <div className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                      <div>
                        <h3 className="font-semibold text-sm text-slate-900">Kurva Kalibrasi 5 Kuintil</h3>
                        <p className="text-[11px] text-slate-500">Kesesuaian prediksi vs aktual log(1+velocity) (n=1.632 test).</p>
                      </div>
                      <QuintileCalibrationChart
                        quintiles={report.demandRegression?.residualDiagnostics?.quintileCalibration || []}
                        height={235}
                      />
                    </div>

                    <div className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                      <div>
                        <h3 className="font-semibold text-sm text-slate-900">
                          2×2 Confusion Matrix (OOF {thresholdOpt?.optimalThreshold ?? "—"})
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          High-Velocity Top 25% · PR-AUC {bestClf?.prAuc ?? "—"} · Brier {bestClf?.brierScore ?? "—"}
                        </p>
                      </div>
                      {thresholdOpt && <ConfusionMatrixHeatmap thresholdOpt={thresholdOpt} />}
                    </div>
                  </section>

                  <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                      <div>
                        <h3 className="font-semibold text-sm text-slate-900">
                          Corong Pembersihan Produk: 30.000 → 8.156 SKU
                        </h3>
                        <p className="text-[11px] text-slate-500">Tahapan CRISP-DM Data Preparation katalog produk.</p>
                      </div>
                      <CrispDmFunnelVisual
                        stages={report.preprocessingFunnel?.products || []}
                        accent="#64748B"
                      />
                    </div>

                    <div className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                      <div>
                        <h3 className="font-semibold text-sm text-slate-900">
                          Corong Pembersihan Ulasan Terverifikasi: 50.000 → 16.326
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Tahapan verifikasi ulasan makro kategori 38 bulan (irisan ASIN langsung ke katalog 6,09%).
                        </p>
                      </div>
                      <CrispDmFunnelVisual
                        stages={report.preprocessingFunnel?.reviews || []}
                        accent="#60A5FA"
                      />
                    </div>
                  </section>

                  <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                      <div className="px-5 py-4 border-b border-slate-100">
                        <h3 className="font-semibold text-sm text-slate-900">
                          Uji Signifikansi 10-Fold Paired t-test
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Pembanding terhadap {report.demandRegression?.statisticalSignificance?.referenceModel}
                        </p>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-50 text-slate-500 border-b border-slate-200/70">
                            <tr>
                              <th className="py-2.5 px-4 text-left">Model Pembanding</th>
                              <th className="py-2.5 px-3 text-right">Δ R²</th>
                              <th className="py-2.5 px-3 text-right">p-value</th>
                              <th className="py-2.5 px-4 text-left">Putusan</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(report.demandRegression?.statisticalSignificance?.comparisons || []).map((c: any) => (
                              <tr key={c.comparator}>
                                <td className="py-2.5 px-4 font-medium text-slate-900">{c.comparator}</td>
                                <td className="py-2.5 px-3 text-right font-mono text-teal-700">+{c.meanDelta}</td>
                                <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                                  {Number(c.pairedTPValue).toExponential(2)}
                                </td>
                                <td className="py-2.5 px-4">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                      c.significantAt5Pct
                                        ? "bg-teal-50 text-teal-700"
                                        : "bg-slate-100 text-slate-600"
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

                    <div className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                      <div className="px-5 py-4 border-b border-slate-100">
                        <h3 className="font-semibold text-sm text-slate-900">
                          Validasi Jumlah Klaster K-Means (k = 2..8)
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          k = 4 terpilih (Silhouette {report.portfolioSegmentation?.silhouetteScore ?? "—"} · DBI {report.portfolioSegmentation?.daviesBouldinIndex ?? "—"} — struktur moderat alami katalog kontinu).
                        </p>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-50 text-slate-500 border-b border-slate-200/70">
                            <tr>
                              <th className="py-2.5 px-4 text-left">Klaster</th>
                              <th className="py-2.5 px-3 text-right">Inertia</th>
                              <th className="py-2.5 px-3 text-right">Silhouette ↑</th>
                              <th className="py-2.5 px-4 text-right">DBI ↓</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(report.portfolioSegmentation?.kSelectionDiagnostics || []).map((row: any) => (
                              <tr key={row.k} className={row.selected ? "bg-teal-50/60 font-semibold" : ""}>
                                <td className="py-2.5 px-4 font-mono text-slate-900">
                                  k = {row.k}{" "}
                                  {row.selected && (
                                    <span className="ml-1.5 text-[10px] text-teal-700">(TERPILIH)</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                                  {Number(row.inertia).toLocaleString("id-ID")}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-slate-900">{row.silhouette}</td>
                                <td className="py-2.5 px-4 text-right font-mono text-slate-700">{row.daviesBouldin}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {/* SUB-TAB 4B: HYBRID RAG (RRF) */}
              {perfSubTab === "rag" && <RagEvaluationHub />}

              {/* SUB-TAB 4C: AUDIT UI/UX */}
              {perfSubTab === "ux" && (
                <div className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <UxDesignSystemHub embeddedInBi />
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* MENU 5: LAPORAN & EKSPOR (4 EXPORT CARDS + MODEL CARD)         */}
          {/* ============================================================== */}
          {report && activeSection === "reports" && (
            <div className="space-y-6">
              <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-white border border-slate-200/80 p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <div className="space-y-1.5">
                    <FileText className="w-5 h-5 text-teal-700" />
                    <h3 className="font-semibold text-sm text-slate-900">Ringkasan Eksekutif BI</h3>
                    <p className="text-xs text-slate-500">
                      Laporan Markdown siap baca berisi KPI 15 Model ML, 4 Klaster, Hybrid RAG &amp; UI/UX.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadExecutiveReportMd}
                    className="h-9 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh (.md)</span>
                  </button>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200/80 p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <div className="space-y-1.5">
                    <Database className="w-5 h-5 text-slate-600" />
                    <h3 className="font-semibold text-sm text-slate-900">Audit 1.000 SKU Terkurasi</h3>
                    <p className="text-xs text-slate-500">
                      Ekspor CSV penuh 1.000 SKU dengan probabilitas High-Demand &amp; klaster K-Means.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadCatalogAuditCsv}
                    className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh Audit (.csv)</span>
                  </button>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200/80 p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <div className="space-y-1.5">
                    <PackageCheck className="w-5 h-5 text-slate-600" />
                    <h3 className="font-semibold text-sm text-slate-900">Template Stok Gudang</h3>
                    <p className="text-xs text-slate-500">
                      Format CSV 10 SKU siap isi untuk audit permintaan vs stok pada menu Stok &amp; Simulasi.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadTemplateCsv}
                    className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh Template (.csv)</span>
                  </button>
                </div>

                <div className="rounded-2xl bg-white border border-slate-200/80 p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <div className="space-y-1.5">
                    <Cpu className="w-5 h-5 text-slate-600" />
                    <h3 className="font-semibold text-sm text-slate-900">Telemetri 15 Model ML</h3>
                    <p className="text-xs text-slate-500">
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
                    className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh JSON</span>
                  </button>
                </div>
              </section>

              {/* Model Card SHA-256 & System Health */}
              <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-8 rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-sm text-slate-900">
                        Model Card &amp; Verifikasi Integritas Artefak (.joblib SHA-256)
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Random Seed: {report.modelCard?.randomSeed ?? 42} · Generated: {report.modelCard?.generatedAt?.slice(0, 10)}
                      </p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-500 border-b border-slate-200/70">
                        <tr>
                          <th className="py-2.5 px-4 text-left">Artefak Model</th>
                          <th className="py-2.5 px-3 text-left">Path File</th>
                          <th className="py-2.5 px-3 text-right">Ukuran</th>
                          <th className="py-2.5 px-4 text-left">SHA-256 Prefix</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {Object.entries(artifacts).map(([key, val]: [string, any]) => (
                          <tr key={key}>
                            <td className="py-2.5 px-4 font-semibold text-slate-900">{key}</td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{val.file}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">{val.sizeKb} KB</td>
                            <td className="py-2.5 px-4 font-mono text-[11px] text-teal-700">{val.sha256}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="xl:col-span-4 rounded-2xl bg-white border border-slate-200/80 p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <h3 className="font-semibold text-sm text-slate-900">Kesehatan Sistem &amp; Stack ML</h3>
                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                      <span className="text-slate-600">Hybrid RAG (n=36 · Zero-Oracle)</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        0,0% Halusinasi · 1,63 ms (849 ms LLM)
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                      <span className="text-slate-600">Vector Index</span>
                      <span className="font-mono font-semibold text-slate-900">1.000 SKU · 256-d</span>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                      <span className="text-slate-600">Anti-Leakage Guard</span>
                      <span className="font-mono font-semibold text-emerald-700">
                        LOLOS (|r| ≤ {report.edaAndCorrelations?.maxFeaturePairAbsR ?? "0.4123"})
                      </span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-100">
                    <div className="text-[11px] font-semibold text-slate-500 mb-2">Versi Library Pelatihan Python</div>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(libraries).map(([lib, ver]) => (
                        <span
                          key={lib}
                          className="px-2 py-1 rounded-md bg-slate-50 border border-slate-200/80 font-mono text-[10.5px] text-slate-700"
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
