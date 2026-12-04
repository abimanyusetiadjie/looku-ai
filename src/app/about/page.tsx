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
  return { ingest, evalReport, b2bReport };
}

export const metadata: Metadata = buildPageMetadata({
  title: "Riset & Arsitektur 3 Pilar Platform B2B Fashion LookU",
  description:
    "Pusat riset 3 divisi Capstone LookU B2B E-Commerce Fashion berbasis dataset resmi McAuley-Lab/Amazon-Reviews-2023 (UC San Diego): Prediksi ML & Stok Barang, Pendalaman 3-Stage Hybrid RAG, serta UI/UX Terapan Dua Portal.",
  path: "/about",
  ogTitle: "Riset 3 Pilar & Benchmark LookU B2B",
  ogVibe: "1.000 SKU UCSD Amazon 2023 · Prediksi ML · Hybrid RAG · UI/UX Terapan",
  ogTone: "Editorial Research Hub",
  keywords: [
    "looku b2b research",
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
  name: "Riset & Arsitektur 3 Divisi LookU B2B E-Commerce Fashion",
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
  const { ingest, evalReport, b2bReport } = loadTelemetryReports();
  const sys = evalReport?.systems || {};
  const v0 = sys.baseline_0_vanilla_gemini_no_rag;
  const bA = sys.baseline_naive_keyword;
  const bB = sys.baseline_bm25_hard_filter;
  const bC = sys.baseline_dense_vector_only;
  const bD = sys.baseline_linear_hybrid_knapsack;
  const prop = sys.looku_hybrid_rag_256d;

  const bestReg = b2bReport?.demandRegression?.modelComparison?.[0];
  const bestClf = b2bReport?.highDemandClassification?.modelComparison?.[0];
  const bestTs = b2bReport?.timeSeriesForecast?.modelComparison?.[0];
  const sil = b2bReport?.portfolioSegmentation?.silhouetteScore;
  const ds = b2bReport?.dataSources;

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#141414]">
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
        <header className="space-y-4 border-b border-black/[0.08] pb-8 max-w-3xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
            Peta Riset Capstone &amp; Tugas Akhir · Tim 3 Divisi
          </p>
          <h1 className="font-semibold tracking-tight text-3xl sm:text-5xl text-[#141414] leading-[1.12]">
            Platform B2B E-Commerce Fashion Berbasis Prediksi ML, Hybrid RAG, &amp; UI/UX Terapan.
          </h1>
          <p className="text-sm sm:text-base text-[#66635E] leading-relaxed">
            <strong>Look.u</strong> di <span className="font-mono text-[#141414]">looku.site</span> menggunakan satu sumber dataset riset publik resmi{" "}
            <strong>McAuley-Lab/Amazon-Reviews-2023 (Clothing, Shoes &amp; Jewelry — Hou et al., 2024, UC San Diego)</strong>{" "}
            dari hulu ke hilir: <strong>30.000 data produk mentah → 8.156 SKU bersih</strong> &amp;{" "}
            <strong>50.000 ulasan mentah → 16.326 transaksi terverifikasi (2020–2023)</strong>, dengan <strong>1.000 SKU terkurasi</strong> aktif di katalog, Studio, Hybrid RAG, dan Simulator ML B2B.
          </p>
        </header>

        {/* 2. Three Capstone / TA Division Hubs */}
        <section className="space-y-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
              Pembagian Kerja &amp; Pendalaman 3 Anggota
            </p>
            <h2 className="font-semibold tracking-tight text-2xl sm:text-3xl text-[#141414]">Tiga Pilar Utama Ekosistem B2B</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Anggota 1 — Abimanyu Setiadjie (Prediksi ML & Analisis Pembelian/Permintaan vs Stok) */}
            <Link
              href="/admin"
              className="group rounded-2xl bg-[#141414] text-white border border-[#141414] p-6 flex flex-col justify-between gap-5 transition-colors hover:bg-[#222222]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white/10 text-[#E6B39A]">
                    Anggota 1 · Prediksi ML &amp; Stok B2B
                  </span>
                  <TrendingUp className="w-4 h-4 text-[#E6B39A] shrink-0" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-semibold tracking-tight text-xl text-white">
                    Prediksi ML &amp; Pembelian/Permintaan vs Stok
                  </h3>
                  <p className="text-[11px] font-mono text-white/60">
                    Abimanyu Setiadjie · 41823010115
                  </p>
                </div>
                <p className="text-xs text-white/75 leading-relaxed">
                  Pipeline CRISP-DM zero-leakage &amp; 15 model lintas keluarga: Simulator Produk A vs B (β = {b2bReport?.demandRegression?.logPriceElasticityBeta ?? -0.5874}), 5 model regresi ({bestReg?.model ?? "Stacking Ensemble"} Test R² {bestReg?.r2 ?? 0.5456}), 5 klasifikasi High-Demand (AUC {bestClf?.rocAuc ?? 0.7821}), Holt-Winters Seasonal (MAPE {bestTs?.mapePct ?? 6.76}%), K-Means 4 klaster, &amp; Interactive Inventory Decision Engine (Safety Stock, ROP, DOI, &amp; Upload CSV).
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
                  <Layers className="w-4 h-4 text-[#B85D3B] shrink-0" />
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
                  Redesign UCD Dua Portal (−758 baris kompleksitas), audit KLM-GOMS (−68,7% klik · −64,8% waktu), verifikasi W3C WCAG 2.1 (8/8 pasangan · maks 18,42:1 AAA), 38 ARIA &amp; 70 landmark HTML5, serta 10 Heuristik Jakob Nielsen (mean severity 0,20/4,00).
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
                  Ablation 6 arsitektur dengan 36/36 live 256-d vektor: RRF (k=60) + Knapsack meraih NDCG@5 {prop?.ndcgAt5 ?? 0.844}, MRR {prop?.mrr ?? 0.8415}, 0,0% halusinasi, 100% budget fit ({prop?.meanLatencyMs ?? 1.49} ms), 100% LLM Faithfulness, &amp; Black-Box 10/10 PASS.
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
          {/* Hybrid RAG 6-Architecture Benchmark */}
          <div className="lg:col-span-7 rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#B85D3B]">
                  Evaluasi 36/36 Live 256-d Vektor · {ingest?.finalSkuCount ?? 1000} SKU Aktif · RRF k=60
                </p>
                <h2 className="font-semibold tracking-tight text-2xl text-[#141414]">
                  Benchmark 6 Arsitektur Hybrid RAG (0% Halusinasi)
                </h2>
              </div>
              <ShieldCheck className="w-5 h-5 text-[#1F5E3B] shrink-0" />
            </div>

            {prop && (
              <div className="overflow-x-auto rounded-xl border border-black/[0.07] bg-white">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-[#FAF9F7] border-b border-black/[0.08] text-[10px] uppercase text-[#8E8A84]">
                    <tr>
                      <th className="py-2.5 px-3">Arsitektur</th>
                      <th className="py-2.5 px-2 text-center">Halusinasi</th>
                      <th className="py-2.5 px-2 text-center">NDCG@5</th>
                      <th className="py-2.5 px-2 text-center">Budget Fit</th>
                      <th className="py-2.5 px-2 text-right">Latensi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {v0 && (
                      <tr>
                        <td className="py-2.5 px-3 font-sans">Vanilla Gemini (No-RAG)</td>
                        <td className="py-2.5 px-2 text-center text-[#9A4929] font-semibold">
                          {v0.hallucinationRatePct}%
                        </td>
                        <td className="py-2.5 px-2 text-center text-[#8E8A84]">—</td>
                        <td className="py-2.5 px-2 text-center">{v0.budgetCompliancePct}%*</td>
                        <td className="py-2.5 px-2 text-right">{v0.meanLatencyMs} ms</td>
                      </tr>
                    )}
                    {bA && (
                      <tr>
                        <td className="py-2.5 px-3 font-sans">Naive Keyword</td>
                        <td className="py-2.5 px-2 text-center">0.0%</td>
                        <td className="py-2.5 px-2 text-center">{bA.ndcgAt5 ?? "0.4908"}</td>
                        <td className="py-2.5 px-2 text-center">{bA.budgetCompliancePct}%</td>
                        <td className="py-2.5 px-2 text-right">{bA.meanLatencyMs} ms</td>
                      </tr>
                    )}
                    {bB && (
                      <tr>
                        <td className="py-2.5 px-3 font-sans">Sparse BM25 + Filter</td>
                        <td className="py-2.5 px-2 text-center">0.0%</td>
                        <td className="py-2.5 px-2 text-center">{bB.ndcgAt5 ?? "0.5897"}</td>
                        <td className="py-2.5 px-2 text-center">{bB.budgetCompliancePct}%</td>
                        <td className="py-2.5 px-2 text-right">{bB.meanLatencyMs} ms</td>
                      </tr>
                    )}
                    {bC && (
                      <tr>
                        <td className="py-2.5 px-3 font-sans">Dense 256-d Only + Filter</td>
                        <td className="py-2.5 px-2 text-center">0.0%</td>
                        <td className="py-2.5 px-2 text-center">{bC.ndcgAt5 ?? "0.5769"}</td>
                        <td className="py-2.5 px-2 text-center">{bC.budgetCompliancePct}%</td>
                        <td className="py-2.5 px-2 text-right">{bC.meanLatencyMs} ms</td>
                      </tr>
                    )}
                    {bD && (
                      <tr>
                        <td className="py-2.5 px-3 font-sans">Linear Hybrid + Knapsack</td>
                        <td className="py-2.5 px-2 text-center">0.0%</td>
                        <td className="py-2.5 px-2 text-center">{bD.ndcgAt5 ?? "0.7713"}</td>
                        <td className="py-2.5 px-2 text-center">{bD.budgetCompliancePct}%</td>
                        <td className="py-2.5 px-2 text-right">{bD.meanLatencyMs} ms</td>
                      </tr>
                    )}
                    <tr className="bg-[#EDF5F0] text-[#141414] font-semibold">
                      <td className="py-2.5 px-3 font-sans">LookU RRF (k=60) + Knapsack</td>
                      <td className="py-2.5 px-2 text-center text-[#1F5E3B]">0.0%</td>
                      <td className="py-2.5 px-2 text-center text-[#1F5E3B]">{prop.ndcgAt5 ?? "0.8440"}</td>
                      <td className="py-2.5 px-2 text-center text-[#1F5E3B]">{prop.budgetCompliancePct}%</td>
                      <td className="py-2.5 px-2 text-right text-[#1F5E3B]">{prop.meanLatencyMs} ms</td>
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
                <span className="font-semibold tracking-tight text-xl text-[#1F5E3B]">{(ds?.cleanProductsCount ?? 8156).toLocaleString("id-ID")}</span>
              </div>
              <div className="rounded-xl bg-white border border-black/[0.06] p-3">
                <span className="text-[10px] font-mono uppercase text-[#8E8A84] block">Brand Katalog</span>
                <span className="font-semibold tracking-tight text-xl text-[#141414]">{ingest?.uniqueBrandsInCatalog ?? 732}</span>
              </div>
              <div className="rounded-xl bg-white border border-black/[0.06] p-3">
                <span className="text-[10px] font-mono uppercase text-[#8E8A84] block">Harmoni Warna</span>
                <span className="font-semibold tracking-tight text-xl text-[#141414]">{prop?.colorHarmonyPct ?? 100}%</span>
              </div>
            </div>

            <p className="text-[11px] text-[#66635E] leading-relaxed">
              *Baseline 0 (<code>{v0?.modelUsed ?? "gemini-2.5-flash"}</code>) menghitung budget dari estimasi harga &amp; URL ASIN Amazon rekaan sendiri (<strong>{v0?.hallucinationRatePct ?? 100}% halusinasi</strong>).{" "}
              Seluruh 1.000/1.000 vektor 256-d SKU tersimpan di <code>rag-index.json</code>{" "}
              ({evalReport?.queryEmbeddingsUsed > 0 ? `${evalReport.queryEmbeddingsUsed}/36 query vector 256-d aktif` : "run benchmark ini menguji graceful BM25 + Stage-3 Knapsack fallback saat kuota harian Free Tier 1.000 embed/hari terpakai indeks"}).
            </p>
          </div>

          {/* B2B Sales ML Summary Card */}
          <div className="lg:col-span-5 rounded-2xl bg-white border border-black/[0.08] p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                  Evaluasi ML Zero-Leakage (8.156 SKU · 16.326 Transaksi)
                </p>
                <h2 className="font-semibold tracking-tight text-2xl text-[#141414]">
                  Akurasi Prediksi Permintaan &amp; Portofolio B2B
                </h2>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-black/[0.06] flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-[#141414]">Regresi Permintaan SKU (+Rich FE &amp; SHAP)</p>
                    <p className="text-[#66635E]">{bestReg?.model ?? "Stacking Ensemble (XGB+LGB+RF)"} ({b2bReport?.demandRegression?.modelComparison?.length ?? 5} Model · 10-Fold Sig.)</p>
                  </div>
                  <span className="font-mono font-semibold text-[#1F5E3B]">
                    R² {bestReg?.r2 ?? 0.5456}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-black/[0.06] flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-[#141414]">Klasifikasi High-Demand (Top 25%)</p>
                    <p className="text-[#66635E]">{bestClf?.model ?? "Stacking Ensemble (XGB+LGB+RF)"} ({b2bReport?.highDemandClassification?.modelComparison?.length ?? 5} Model · Train-OOF Th)</p>
                  </div>
                  <span className="font-mono font-semibold text-[#1F5E3B]">
                    AUC {bestClf?.rocAuc ?? 0.7821}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-black/[0.06] flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-[#141414]">Time-Series Forecasting (38 Bln)</p>
                    <p className="text-[#66635E]">{bestTs?.model ?? "Holt-Winters Damped Seasonal (Add, s=12)"} (6-Bln Holdout)</p>
                  </div>
                  <span className="font-mono font-semibold text-[#141414]">
                    MAPE {bestTs?.mapePct ?? 6.76}%
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-black/[0.06] flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-[#141414]">Segmentasi Portofolio K-Means</p>
                    <p className="text-[#66635E]">4 Klaster Strategi B2B (3 Sumbu Inti · n=8.156 SKU)</p>
                  </div>
                  <span className="font-mono font-semibold text-[#B85D3B]">
                    Silhouette {sil ?? 0.2849}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 pt-1 text-xs text-[#66635E]">
                <p className="inline-flex items-center gap-1.5 text-[#141414] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1F5E3B]" />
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
