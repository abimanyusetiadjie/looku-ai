import React from "react";
import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { ArrowUpRight, Layers, ClipboardCheck, TrendingUp, ShieldCheck, CheckCircle2 } from "lucide-react";
import {
  SITE_URL,
  buildBreadcrumbSchema,
  buildPageMetadata,
} from "@/lib/seo-config";

function loadTelemetryReports() {
  const root = process.cwd();
  let ingest: any = null;
  let evalReport: any = null;
  let b2bReport: any = null;
  let uxReport: any = null;
  try {
    const p1 = path.join(root, "data", "rag-ingest-report.json");
    if (fs.existsSync(p1)) ingest = JSON.parse(fs.readFileSync(p1, "utf8"));
  } catch {}
  try {
    const p2 = path.join(root, "data", "rag-evaluation-report.json");
    if (fs.existsSync(p2)) evalReport = JSON.parse(fs.readFileSync(p2, "utf8"));
  } catch {}
  try {
    const p3 = path.join(root, "data", "b2b-sales-analytics.json");
    if (fs.existsSync(p3)) b2bReport = JSON.parse(fs.readFileSync(p3, "utf8"));
  } catch {}
  try {
    const p4 = path.join(root, "data", "ux-quantitative-audit.json");
    if (fs.existsSync(p4)) uxReport = JSON.parse(fs.readFileSync(p4, "utf8"));
  } catch {}
  return { ingest, evalReport, b2bReport, uxReport };
}

export const metadata: Metadata = buildPageMetadata({
  title: "Riset & Arsitektur 3 Pilar Platform Fashion AI LookU",
  description:
    "Pusat riset 3 divisi Capstone LookU Fashion AI & Analitik Ritel berbasis dataset resmi McAuley-Lab/Amazon-Reviews-2023 (UC San Diego): Prediksi ML & Stok Barang, Pendalaman 3-Stage Hybrid RAG, serta UI/UX Terapan Dua Portal.",
  path: "/about",
  ogTitle: "Riset 3 Pilar & Benchmark LookU",
  ogVibe: "1.000 SKU UCSD Amazon 2023 · Prediksi ML · Hybrid RAG · UI/UX Terapan",
  ogTone: "Editorial Research Hub",
  keywords: [
    "looku fashion ai research",
    "prediksi permintaan fashion ml",
    "hybrid rag fashion ecommerce",
    "amazon reviews 2023 fashion",
    "heuristik nielsen ecommerce",
  ],
});

const aboutSchema = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  "@id": `${SITE_URL}/about#aboutpage`,
  url: `${SITE_URL}/about`,
  name: "Riset & Arsitektur 3 Divisi LookU Fashion AI",
  description:
    "Integrasi Prediksi Permintaan & Stok ML, Pendalaman 3-Stage Hybrid RAG 0% Halusinasi, dan UI/UX Terapan Dua Portal pada 1.000 SKU terkurasi dari McAuley-Lab/Amazon-Reviews-2023 (UCSD).",
  inLanguage: "id-ID",
  mainEntity: { "@id": `${SITE_URL}/#organization` },
};

const aboutBreadcrumb = buildBreadcrumbSchema([
  { name: "Beranda look.u", path: "/" },
  { name: "Riset & Benchmark", path: "/about" },
]);

export default function AboutPage() {
  const { ingest, evalReport, b2bReport, uxReport } = loadTelemetryReports();
  const sys = evalReport?.systems || {};
  const v0 = sys.baseline_0_vanilla_gemini_no_rag;
  const bA = sys.baseline_naive_keyword;
  const bB = sys.baseline_bm25_hard_filter;
  const bC = sys.baseline_dense_vector_only;
  const bD1 = sys.baseline_rrf_2signal_no_meta;
  const bD2 = sys.baseline_linear_hybrid_knapsack;
  const prop = sys.looku_hybrid_rag_256d;

  const bestReg = b2bReport?.demandRegression?.modelComparison?.[0];
  const brandReg = b2bReport?.demandRegression?.brandGroupedAudit;
  const bestClf = b2bReport?.highDemandClassification?.modelComparison?.[0];
  const bestTs = b2bReport?.timeSeriesForecast?.modelComparison?.[0];
  const sil = b2bReport?.portfolioSegmentation?.silhouetteScore;
  const ds = b2bReport?.dataSources;
  const wcag = uxReport?.wcagContrastAudit;
  const klm = uxReport?.klmGomsAudit;
  const cb = uxReport?.codebaseAudit;
  const heu = uxReport?.nielsenHeuristicAudit;
  const liveFaith = evalReport?.endToEndFaithfulnessAudit;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F7] text-[#181A18]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutBreadcrumb) }}
      />

      <Navbar />

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-10 sm:py-12 space-y-12">
        {/* 1. Unified Editorial Hero */}
        <header className="space-y-4 border-b border-[#E8DFD1] pb-8 max-w-3xl">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#BA5D38]">
            Peta Riset Capstone &amp; Tugas Akhir · Tim 3 Divisi · Audit Bebas Leakage
          </p>
          <h1 className="font-serif font-medium tracking-tight text-3xl sm:text-5xl text-[#181A18] leading-[1.12]">
            Platform Fashion AI &amp; Analitik Ritel Berbasis{" "}
            <span className="italic font-normal">Prediksi ML, Hybrid RAG, &amp; UI/UX Terapan.</span>
          </h1>
          <p className="text-sm sm:text-base text-[#66635E] leading-relaxed">
            <strong>Look.u</strong> di <span className="font-mono text-[#141414]">looku.site</span> menggunakan satu sumber dataset riset publik resmi{" "}
            <strong>McAuley-Lab/Amazon-Reviews-2023 (Clothing, Shoes &amp; Jewelry — Hou et al., 2024, UC San Diego)</strong>{" "}
            dari hulu ke hilir: <strong>30.000 metadata produk mentah → {(ds?.cleanProductsCount ?? 8156).toLocaleString("id-ID")} SKU bersih</strong> &amp;{" "}
            <strong>50.000 ulasan mentah → {(ds?.cleanReviewsCount ?? 16326).toLocaleString("id-ID")} ulasan terverifikasi (2020–2023)</strong>, dengan <strong>{(ingest?.finalSkuCount ?? 1000).toLocaleString("id-ID")} SKU terkurasi</strong> aktif di katalog, Studio, Hybrid RAG, dan Simulator Analitik. Seluruh eksperimen telah diaudit bebas kebocoran data (zero rating/age leakage &amp; zero oracle leakage).
          </p>
        </header>

        {/* 2. Three Capstone / TA Division Hubs */}
        <section className="space-y-4">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#BA5D38]">
              Pembagian Kerja &amp; Pendalaman 3 Anggota
            </p>
            <h2 className="font-serif font-medium tracking-tight text-2xl sm:text-3xl text-[#181A18]">
              Tiga Pilar Utama Ekosistem Look.u
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Anggota 1 — Abimanyu Setiadjie (Prediksi ML & Analisis Permintaan vs Stok) */}
            <Link
              href="/admin"
              className="group rounded-2xl bg-[#141414] text-white border border-[#141414] p-6 flex flex-col justify-between gap-5 transition-colors hover:bg-[#222222]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white/10 text-[#93C5FD]">
                    Anggota 1 · Prediksi ML &amp; Stok Ritel
                  </span>
                  <TrendingUp className="w-4 h-4 text-[#93C5FD] shrink-0" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-semibold tracking-tight text-xl text-white">
                    Prediksi ML Pra-Peluncuran &amp; Stok
                  </h3>
                  <p className="text-[11px] font-mono text-white/60">
                    Abimanyu Setiadjie · 41823010115
                  </p>
                </div>
                <p className="text-xs text-white/75 leading-relaxed">
                  Pipeline CRISP-DM ketat bebas leakage (0 fitur rating &amp; 0 usia) memprediksi kecepatan ulasan tahunan: 5 model regresi ({bestReg?.model ?? "Stacking Ensemble"} Within-Brand Test R² {bestReg?.r2 ?? "—"} · Brand-Grouped R² {brandReg?.groupHoldoutTestR2 ?? "—"}), 5 klasifikasi High-Demand (AUC {bestClf?.rocAuc ?? "—"} · PR-AUC {bestClf?.prAuc ?? "—"}), Deret Waktu 38 bulan (Rolling CV MAPE {bestTs?.rollingCvMapePct ?? "—"}%), K-Means 4 klaster (Silhouette {sil ?? "—"}), &amp; Decision Engine Stok (CQR, Safety Stock, ROP, EOQ).
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-white/15 text-xs font-medium text-white">
                <span>Portal Eksekutif BI (Khusus Admin)</span>
                <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>

            {/* Anggota 2 — Rafly Yogtavia Ramadhan (UI/UX, Design System & 10 Heuristik) */}
            <Link
              href="/lookbook"
              className="group rounded-2xl bg-[#FAF9F7] border border-black/[0.08] hover:border-black/40 p-6 flex flex-col justify-between gap-5 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white border border-black/10 text-[#141414]">
                    Anggota 2 · UI/UX &amp; Heuristik
                  </span>
                  <Layers className="w-4 h-4 text-[#2563EB] shrink-0" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-semibold tracking-tight text-xl text-[#141414]">
                    Design System Minimalis &amp; Audit Heuristik
                  </h3>
                  <p className="text-[11px] font-mono text-[#66635E]">
                    Rafly Yogtavia Ramadhan · 41823010057
                  </p>
                </div>
                <p className="text-xs text-[#66635E] leading-relaxed">
                  Arsitektur Dua Portal terpisah, verifikasi W3C WCAG 2.1 otomatis pada token aktif Calm Royal Blue + Slate ({wcag?.aaOrHigherCount ?? 8}/{wcag?.pairsTested ?? 8} lolos AA · maks {wcag?.maxContrastRatio ?? 17.85}:1 AAA), {cb?.ariaAttributesCount ?? 121} atribut ARIA &amp; {cb?.semanticLandmarksCount ?? 67} landmark HTML5, estimasi analitis KLM-GOMS (−{klm?.avgClickReductionPct ?? 68.7}% klik · −{klm?.avgTimeReductionPct ?? 64.8}% waktu), serta self-audit internal 10 Heuristik Nielsen (mean severity {heu?.meanSeverity ?? 0.2}/4,0).
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-black/[0.06] text-xs font-medium text-[#141414]">
                <span>Jelajahi Katalog Publik (/lookbook)</span>
                <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>

            {/* Anggota 3 — Fauzan Nur Hidayat (Pendalaman 3-Stage Hybrid RAG & QA) */}
            <Link
              href="/"
              className="group rounded-2xl bg-[#FAF9F7] border border-black/[0.08] hover:border-black/40 p-6 flex flex-col justify-between gap-5 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white border border-black/10 text-[#141414]">
                    Anggota 3 · Pendalaman Hybrid RAG &amp; QA
                  </span>
                  <ClipboardCheck className="w-4 h-4 text-[#141414] shrink-0" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-semibold tracking-tight text-xl text-[#141414]">
                    3-Stage Hybrid RAG RRF (k=60) &amp; QA
                  </h3>
                  <p className="text-[11px] font-mono text-[#66635E]">
                    Fauzan Nur Hidayat · 41823010032
                  </p>
                </div>
                <p className="text-xs text-[#66635E] leading-relaxed">
                  Ablasi 7 arsitektur Zero-Oracle-Leakage pada 36/36 live 256-d vektor (parser kueri murni 100% akurat): RRF (k=60) + Knapsack + Harmoni meraih NDCG@5 {prop?.ndcgAt5 ?? "—"}, MRR {prop?.mrr ?? "—"}, Harmoni Warna {prop?.colorHarmonyPct ?? "—"}%, 0,0% halusinasi, retrieval lokal {prop?.meanLatencyMs ?? "—"} ms (live LLM {liveFaith?.meanGenerationMs ?? 849.2} ms), &amp; 100% Faithfulness ASIN/Harga.
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-black/[0.06] text-xs font-medium text-[#141414]">
                <span>Coba Asisten Hybrid RAG (/)</span>
                <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          </div>
        </section>

        {/* 3. Quantitative Benchmarks Side-by-Side (ML Sales + Hybrid RAG) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Hybrid RAG 7-Architecture Benchmark */}
          <div className="lg:col-span-7 rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#2563EB]">
                  Evaluasi Zero-Oracle-Leakage · 36/36 Live 256-d Vektor · {ingest?.finalSkuCount ?? 1000} SKU Aktif
                </p>
                <h2 className="font-semibold tracking-tight text-2xl text-[#141414]">
                  Benchmark 7 Arsitektur Hybrid RAG (0% Halusinasi)
                </h2>
              </div>
              <ShieldCheck className="w-5 h-5 text-[#15803D] shrink-0" />
            </div>

            {prop && (
              <div className="overflow-x-auto rounded-xl border border-black/[0.07] bg-white">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-[#FAF9F7] border-b border-black/[0.08] text-[10px] uppercase text-[#8E8A84]">
                    <tr>
                      <th className="py-2.5 px-3">Arsitektur</th>
                      <th className="py-2.5 px-2 text-center">Halusinasi</th>
                      <th className="py-2.5 px-2 text-center">NDCG@5</th>
                      <th className="py-2.5 px-2 text-center">Budget</th>
                      <th className="py-2.5 px-2 text-center">Harmoni</th>
                      <th className="py-2.5 px-2 text-right">Latensi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {v0 && (
                      <tr>
                        <td className="py-2.5 px-3 font-sans">Vanilla Gemini (No-RAG)</td>
                        <td className="py-2.5 px-2 text-center text-[#B91C1C] font-semibold">
                          {v0.hallucinationRatePct}%
                        </td>
                        <td className="py-2.5 px-2 text-center text-[#8E8A84]">—</td>
                        <td className="py-2.5 px-2 text-center">{v0.budgetCompliancePct}%*</td>
                        <td className="py-2.5 px-2 text-center text-[#8E8A84]">—</td>
                        <td className="py-2.5 px-2 text-right">{v0.meanLatencyMs} ms (LLM)</td>
                      </tr>
                    )}
                    {bA && (
                      <tr>
                        <td className="py-2.5 px-3 font-sans">Naive Keyword</td>
                        <td className="py-2.5 px-2 text-center">0.0%</td>
                        <td className="py-2.5 px-2 text-center">{bA.ndcgAt5}</td>
                        <td className="py-2.5 px-2 text-center">{bA.budgetCompliancePct}%</td>
                        <td className="py-2.5 px-2 text-center">{bA.colorHarmonyPct}%</td>
                        <td className="py-2.5 px-2 text-right">{bA.meanLatencyMs} ms</td>
                      </tr>
                    )}
                    {bB && (
                      <tr>
                        <td className="py-2.5 px-3 font-sans">Sparse BM25 + Parsed Filter</td>
                        <td className="py-2.5 px-2 text-center">0.0%</td>
                        <td className="py-2.5 px-2 text-center">{bB.ndcgAt5}</td>
                        <td className="py-2.5 px-2 text-center">{bB.budgetCompliancePct}%</td>
                        <td className="py-2.5 px-2 text-center">{bB.colorHarmonyPct}%</td>
                        <td className="py-2.5 px-2 text-right">{bB.meanLatencyMs} ms</td>
                      </tr>
                    )}
                    {bC && (
                      <tr>
                        <td className="py-2.5 px-3 font-sans">Dense 256-d + Parsed Filter</td>
                        <td className="py-2.5 px-2 text-center">0.0%</td>
                        <td className="py-2.5 px-2 text-center">{bC.ndcgAt5}</td>
                        <td className="py-2.5 px-2 text-center">{bC.budgetCompliancePct}%</td>
                        <td className="py-2.5 px-2 text-center">{bC.colorHarmonyPct}%</td>
                        <td className="py-2.5 px-2 text-right">{bC.meanLatencyMs} ms</td>
                      </tr>
                    )}
                    {bD1 && (
                      <tr>
                        <td className="py-2.5 px-3 font-sans">2-Signal RRF (Dense + BM25, No Meta)</td>
                        <td className="py-2.5 px-2 text-center">0.0%</td>
                        <td className="py-2.5 px-2 text-center">{bD1.ndcgAt5}</td>
                        <td className="py-2.5 px-2 text-center">{bD1.budgetCompliancePct}%</td>
                        <td className="py-2.5 px-2 text-center">{bD1.colorHarmonyPct}%</td>
                        <td className="py-2.5 px-2 text-right">{bD1.meanLatencyMs} ms</td>
                      </tr>
                    )}
                    {bD2 && (
                      <tr>
                        <td className="py-2.5 px-3 font-sans">Linear Hybrid + Knapsack</td>
                        <td className="py-2.5 px-2 text-center">0.0%</td>
                        <td className="py-2.5 px-2 text-center">{bD2.ndcgAt5}</td>
                        <td className="py-2.5 px-2 text-center">{bD2.budgetCompliancePct}%</td>
                        <td className="py-2.5 px-2 text-center">{bD2.colorHarmonyPct}%</td>
                        <td className="py-2.5 px-2 text-right">{bD2.meanLatencyMs} ms</td>
                      </tr>
                    )}
                    <tr className="bg-[#EFF6FF] text-[#141414] font-semibold">
                      <td className="py-2.5 px-3 font-sans">LookU RRF (k=60) + Knapsack + Harmony</td>
                      <td className="py-2.5 px-2 text-center text-[#15803D]">0.0%</td>
                      <td className="py-2.5 px-2 text-center text-[#1D4ED8]">{prop.ndcgAt5}</td>
                      <td className="py-2.5 px-2 text-center text-[#15803D]">{prop.budgetCompliancePct}%</td>
                      <td className="py-2.5 px-2 text-center text-[#15803D]">{prop.colorHarmonyPct}%</td>
                      <td className="py-2.5 px-2 text-right text-[#1D4ED8]">{prop.meanLatencyMs} ms</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
              <div className="rounded-xl bg-white border border-black/[0.06] p-3">
                <span className="text-[10px] font-mono uppercase text-[#8E8A84] block">Katalog Aktif</span>
                <span className="font-semibold tracking-tight text-xl text-[#141414]">{ingest?.finalSkuCount ?? 1000} SKU</span>
              </div>
              <div className="rounded-xl bg-white border border-black/[0.06] p-3">
                <span className="text-[10px] font-mono uppercase text-[#8E8A84] block">Pool Bersih ML</span>
                <span className="font-semibold tracking-tight text-xl text-[#15803D]">{(ds?.cleanProductsCount ?? 8156).toLocaleString("id-ID")}</span>
              </div>
              <div className="rounded-xl bg-white border border-black/[0.06] p-3">
                <span className="text-[10px] font-mono uppercase text-[#8E8A84] block">Brand Katalog</span>
                <span className="font-semibold tracking-tight text-xl text-[#141414]">{ingest?.uniqueBrandsInCatalog ?? 732}</span>
              </div>
              <div className="rounded-xl bg-white border border-black/[0.06] p-3">
                <span className="text-[10px] font-mono uppercase text-[#8E8A84] block">Harmoni Warna</span>
                <span className="font-semibold tracking-tight text-xl text-[#1D4ED8]">{prop?.colorHarmonyPct ?? "—"}%</span>
              </div>
            </div>

            <p className="text-[11px] text-[#66635E] leading-relaxed">
              *Baseline 0 (<code>{v0?.modelUsed ?? "gemini-2.5-flash"}</code>) menebak harga &amp; URL ASIN Amazon fiktif (<strong>{v0?.hallucinationRatePct ?? 100}% halusinasi</strong>).{" "}
              Latensi <code>{prop?.meanLatencyMs ?? "—"} ms</code> adalah waktu retrieval indeks lokal (tanpa generasi LLM), sedangkan latensi end-to-end live Gemini 2.5 Flash tercatat <strong>{liveFaith?.meanGenerationMs ?? 849.2} ms</strong> dengan <strong>100% Faithfulness ASIN &amp; Harga</strong>. Seluruh 7 arsitektur hanya membaca teks kueri mentah (0 kebocoran label ground-truth).
            </p>
          </div>

          {/* ML Predictive Summary Card */}
          <div className="lg:col-span-5 rounded-2xl bg-white border border-black/[0.08] p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                  Evaluasi ML Pra-Peluncuran Bebas Leakage ({(ds?.cleanProductsCount ?? 8156).toLocaleString("id-ID")} SKU · {(ds?.cleanReviewsCount ?? 16326).toLocaleString("id-ID")} Ulasan)
                </p>
                <h2 className="font-semibold tracking-tight text-2xl text-[#141414]">
                  Akurasi Prediksi Kecepatan Ulasan &amp; Portofolio
                </h2>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-black/[0.06] flex justify-between items-center gap-2">
                  <div>
                    <p className="font-semibold text-[#141414]">Regresi Kecepatan Ulasan (0 Rating, 0 Usia)</p>
                    <p className="text-[#66635E]">
                      {bestReg?.model ?? "Stacking Ensemble"} · Brand-Grouped R² {brandReg?.groupHoldoutTestR2 ?? "—"}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-[#1D4ED8] shrink-0">
                    R² {bestReg?.r2 ?? "—"}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-black/[0.06] flex justify-between items-center gap-2">
                  <div>
                    <p className="font-semibold text-[#141414]">Klasifikasi High-Velocity (Top 25% Train-P75)</p>
                    <p className="text-[#66635E]">
                      {bestClf?.model ?? "Stacking Ensemble"} · PR-AUC {bestClf?.prAuc ?? "—"} · Brier {bestClf?.brierScore ?? "—"}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-[#15803D] shrink-0">
                    AUC {bestClf?.rocAuc ?? "—"}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-black/[0.06] flex justify-between items-center gap-2">
                  <div>
                    <p className="font-semibold text-[#141414]">Deret Waktu Ulasan Makro (38 Bln)</p>
                    <p className="text-[#66635E]">
                      {bestTs?.model ?? "Holt-Winters"} · Rolling CV {bestTs?.rollingCvMapePct ?? "—"}% · MASE {bestTs?.mase ?? "—"}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-[#141414] shrink-0">
                    MAPE {bestTs?.mapePct ?? "—"}%
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-black/[0.06] flex justify-between items-center gap-2">
                  <div>
                    <p className="font-semibold text-[#141414]">Segmentasi Portofolio K-Means (k=4)</p>
                    <p className="text-[#66635E]">
                      Harga × Velocity × Rating (struktur moderat alami ritel)
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-[#1D4ED8] shrink-0">
                    Silh. {sil ?? "—"}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 pt-1 text-xs text-[#66635E]">
                <p className="inline-flex items-center gap-1.5 text-[#141414] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
                  <span>Sitasi Dataset Resmi Akademik (Sumber Tunggal)</span>
                </p>
                <p className="leading-relaxed text-[11px]">
                  Hou, Y., Li, J., He, Z., Yan, A., Chen, X., &amp; McAuley, J. (2024).{" "}
                  <em>Bridging Language and Items for Retrieval and Recommendation</em> (arXiv:2403.03952).
                  McAuley Lab, University of California San Diego — Kategori{" "}
                  <code className="font-mono text-[#141414]">Clothing_Shoes_and_Jewelry</code>.
                </p>
              </div>
            </div>

            <Link
              href="/admin"
              className="h-10 px-5 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>Masuk Portal Eksekutif BI (Khusus Admin)</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
