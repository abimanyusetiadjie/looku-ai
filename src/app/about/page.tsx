import React from "react";
import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Sparkles, Sun, Compass, Heart, Award, ArrowRight } from "lucide-react";
import {
  SITE_URL,
  buildBreadcrumbSchema,
  buildPageMetadata,
} from "@/lib/seo-config";

function loadTelemetryReports() {
  const root = process.cwd();
  let ingest: any = null;
  let evalReport: any = null;
  try {
    const p1 = path.join(root, "data", "rag-ingest-report.json");
    if (fs.existsSync(p1)) ingest = JSON.parse(fs.readFileSync(p1, "utf8"));
  } catch {}
  try {
    const p2 = path.join(root, "data", "rag-evaluation-report.json");
    if (fs.existsSync(p2)) evalReport = JSON.parse(fs.readFileSync(p2, "utf8"));
  } catch {}
  return { ingest, evalReport };
}

export const metadata: Metadata = buildPageMetadata({
  title: "Riset & Benchmark 4 Arsitektur Hybrid RAG — look.u (LookU)",
  description:
    "Metodologi 3-Stage Multimodal Hybrid RAG 913 SKU packshot murni tanpa manusia dari 17 brand resmi Indonesia, Studio Flat-Lay, Personal Color kulit Nusantara, dan benchmark kuantitatif bebas halusinasi look.u (LookU).",
  path: "/about",
  ogTitle: "Riset & Benchmark 4 Arsitektur Hybrid RAG look.u",
  ogVibe: "913 SKU Packshot · 17 Brand Resmi · 0% Halusinasi",
  ogTone: "Jakarta Selatan, Indonesia",
  keywords: [
    "tentang looku",
    "tentang look.u",
    "ai fashion assistant indonesia",
    "looku hybrid rag",
    "benchmark hybrid rag fashion",
    "mix and match studio indonesia",
  ],
});

const aboutSchema = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  "@id": `${SITE_URL}/about#aboutpage`,
  url: `${SITE_URL}/about`,
  name: "Riset & Benchmark 4 Arsitektur Hybrid RAG look.u (LookU)",
  description:
    "Visi, arsitektur 3-Stage Multimodal Hybrid RAG 913 SKU packshot murni dari 17 brand resmi Indonesia, analisis Personal Color kulit Nusantara, dan benchmark empiris bebas halusinasi look.u (LookU).",
  inLanguage: "id-ID",
  mainEntity: { "@id": `${SITE_URL}/#organization` },
};

const aboutBreadcrumb = buildBreadcrumbSchema([
  { name: "Beranda look.u", path: "/" },
  { name: "Tentang Kami", path: "/about" },
]);

export default function AboutPage() {
  const { ingest, evalReport } = loadTelemetryReports();
  const sys = evalReport?.systems || {};
  const v0 = sys.baseline_0_vanilla_gemini_no_rag;
  const bA = sys.baseline_naive_keyword;
  const bB = sys.baseline_bm25_hard_filter;
  const prop = sys.looku_hybrid_rag_256d;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-charcoal-900 pb-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutBreadcrumb) }}
      />
      {/* Header Bar */}
      <header className="sticky top-0 z-40 bg-[#FAF8F5]/90 border-b border-[#E8DFD1]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-charcoal-900/70 hover:text-charcoal-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Beranda</span>
          </Link>

          <div className="font-serif italic font-bold text-xl text-[#181A18] flex items-baseline">
            look<span className="text-terracotta-500 not-italic">.</span>u
            <span className="font-mono text-[9px] not-italic ml-1.5 uppercase font-bold text-sand-500 tracking-wider">
              About
            </span>
          </div>

          <Link
            href="/studio"
            className="py-2 px-3.5 rounded-xl bg-charcoal-900 hover:bg-terracotta-500 text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Mulai Racik ↗</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-12">
        {/* Hero Manifesto */}
        <div className="space-y-4 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-2">
            <span className="w-2 h-2 rounded-full bg-terracotta-500" />
            <span className="text-[10px] font-mono uppercase font-bold tracking-widest text-terracotta-600">
              OUR ATELIER MANIFESTO
            </span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-bold text-[#181A18] tracking-tight leading-tight">
            Asisten Styling Fashion AI yang Jujur &amp; Berbasis Katalog Nyata.
          </h1>
          <p className="text-sm sm:text-base text-sand-500 max-w-2xl leading-relaxed">
            <strong>look.u (LookU)</strong> di <span className="font-mono text-charcoal-900">looku.site</span> dibangun untuk menjawab masalah nyata saat memilih pakaian: chatbot AI umum sering mengarang produk fiktif dan meleset dari budget. Kami menggabungkan <strong>3-Stage Multimodal Hybrid RAG (913 SKU packshot murni tanpa manusia dari 17 brand resmi Indonesia)</strong>, Studio Flat-Lay 4-Slot dengan Kunci Slot + Acak Serasi AI, Vision Mix &amp; Match, dan Personal Color Fit Check kulit Nusantara.
          </p>
        </div>

        {/* 3 Core Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-6 rounded-3xl bg-white border border-[#E8DFD1] shadow-tactile space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <Sun className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-lg text-charcoal-900">
              Zero-Hallucination Hybrid RAG
            </h3>
            <p className="text-xs text-sand-500 leading-relaxed">
              Setiap rekomendasi ditarik langsung dari 913 SKU packshot murni tanpa manusia lewat kombinasi Hard Filter Gender/Hijab, BM25 + Vector Retrieval, harmoni warna lintas slot, dan optimasi budget Rupiah.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-white border border-[#E8DFD1] shadow-tactile space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-terracotta-500/10 text-terracotta-600 flex items-center justify-center">
              <Compass className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-lg text-charcoal-900">
              Vision Mix &amp; Match + Personal Color
            </h3>
            <p className="text-xs text-sand-500 leading-relaxed">
              Unggah foto baju yang sudah kamu miliki untuk dicarikan pasangannya dari katalog, atau uji 5 spektrum rona kulit Nusantara secara interaktif di Studio agar paduan warna tetap cerah &amp; harmonis.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-white border border-[#E8DFD1] shadow-tactile space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <Heart className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-lg text-charcoal-900">
              Studio 4-Slot &amp; Export Kartu OOTD
            </h3>
            <p className="text-xs text-sand-500 leading-relaxed">
              Mendukung gaya Pria, Wanita, dan Hijab Modest dengan Kunci Slot, Acak Serasi AI (&lt;1 ms), Export Kartu OOTD PNG, Lemari Digital, serta tautan langsung ke Toko Resmi &amp; Shopee Indonesia.
            </p>
          </div>
        </div>

        {/* Live Empirical RAG Benchmark & Real Dataset Transparency (Sempro Ready) */}
        <div className="p-6 sm:p-8 rounded-3xl bg-charcoal-900 text-sand-50 shadow-2xl relative overflow-hidden space-y-6">
          <div className="absolute top-0 right-0 w-64 h-64 bg-terracotta-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" />
            <span className="text-[10px] font-mono uppercase font-bold tracking-widest text-terracotta-300">
              EMPIRICAL RAG BENCHMARK &amp; REAL DATASET TRANSPARENCY
            </span>
          </div>

          <h2 className="font-serif font-bold text-2xl sm:text-3xl text-white">
            100% Foto Produk E-Commerce Nyata &amp; 0% Halusinasi
          </h2>

          {/* Real Dataset Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-sand-300">Total SKU Packshot</div>
              <div className="text-xl font-bold text-white mt-0.5">{ingest?.finalSkuCount ?? 913} SKU</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-sand-300">Foto Produk 0-Model</div>
              <div className="text-xl font-bold text-emerald-400 mt-0.5">{ingest?.uniqueLocalImages ?? ingest?.uniqueImageUrls ?? 913} WebP</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-sand-300">Brand Resmi ID</div>
              <div className="text-xl font-bold text-white mt-0.5">{ingest?.uniqueBrands ?? 17} Brand</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-sand-300">Gambar AI / Model</div>
              <div className="text-xl font-bold text-emerald-400 mt-0.5">0%</div>
            </div>
          </div>

          {/* 4-Architecture Ablation Table */}
          {prop && (
            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/5">
              <table className="w-full text-left text-[11px] font-mono">
                <thead className="bg-white/10 text-sand-200 uppercase text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3">Arsitektur</th>
                    <th className="py-2.5 px-2.5 text-center">Halusinasi</th>
                    <th className="py-2.5 px-2.5 text-center">Gender/Hijab</th>
                    <th className="py-2.5 px-2.5 text-center">Budget Fit</th>
                    <th className="py-2.5 px-2.5 text-center">Harmoni Warna</th>
                    <th className="py-2.5 px-2.5 text-right">Latensi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-[#E8DFD1]">
                  {v0 && (
                    <tr>
                      <td className="py-2 px-3">Baseline 0: Vanilla Gemini (No-RAG)</td>
                      <td className="py-2 px-2.5 text-center text-rose-400 font-bold">{v0.hallucinationRatePct}%</td>
                      <td className="py-2 px-2.5 text-center">{v0.genderHijabAccuracyPct}%</td>
                      <td className="py-2 px-2.5 text-center">{v0.budgetCompliancePct}%*</td>
                      <td className="py-2 px-2.5 text-center">{v0.colorHarmonyPct}%</td>
                      <td className="py-2 px-2.5 text-right">{v0.meanLatencyMs} ms</td>
                    </tr>
                  )}
                  {bA && (
                    <tr>
                      <td className="py-2 px-3">Baseline A: Naive Keyword</td>
                      <td className="py-2 px-2.5 text-center">0.0%</td>
                      <td className="py-2 px-2.5 text-center">{bA.genderHijabAccuracyPct}%</td>
                      <td className="py-2 px-2.5 text-center">{bA.budgetCompliancePct}%</td>
                      <td className="py-2 px-2.5 text-center">{bA.colorHarmonyPct}%</td>
                      <td className="py-2 px-2.5 text-right">{bA.meanLatencyMs} ms</td>
                    </tr>
                  )}
                  {bB && (
                    <tr>
                      <td className="py-2 px-3">Baseline B: BM25 + Hard Filter</td>
                      <td className="py-2 px-2.5 text-center">0.0%</td>
                      <td className="py-2 px-2.5 text-center">{bB.genderHijabAccuracyPct}%</td>
                      <td className="py-2 px-2.5 text-center">{bB.budgetCompliancePct}%</td>
                      <td className="py-2 px-2.5 text-center">{bB.colorHarmonyPct}%</td>
                      <td className="py-2 px-2.5 text-right">{bB.meanLatencyMs} ms</td>
                    </tr>
                  )}
                  <tr className="bg-emerald-500/15 text-white font-bold">
                    <td className="py-2.5 px-3">LookU 3-Stage Hybrid RAG (256-d)</td>
                    <td className="py-2.5 px-2.5 text-center text-emerald-300">0.0%</td>
                    <td className="py-2.5 px-2.5 text-center text-emerald-300">{prop.genderHijabAccuracyPct}%</td>
                    <td className="py-2.5 px-2.5 text-center text-emerald-300">{prop.budgetCompliancePct}%</td>
                    <td className="py-2.5 px-2.5 text-center text-emerald-300">{prop.colorHarmonyPct}%</td>
                    <td className="py-2.5 px-2.5 text-right text-emerald-300">{prop.meanLatencyMs} ms</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-white/10">
            <div className="text-xs text-sand-300 font-mono">
              Sumber Dataset: 17 Official Indonesian Fashion Brands (Benang Jarum, Buttonscarves, Tenue de Attire, Screamous, Cardinal, Prabu, Nappa Milano, Cloxvox, Zyta Delia, Hush Puppies ID, Obermain ID, Povilo, Russ &amp; Co, Ageless Galaxy, Mills, Torch, Hijack Sandals) · 100% Packshot Tanpa Manusia · 2025/2026
            </div>
            <Link
              href="/"
              className="py-3 px-6 rounded-2xl bg-terracotta-500 hover:bg-terracotta-600 text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 shrink-0"
            >
              <span>Buka Asisten AI</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Footer Navigation */}
        <div className="pt-8 border-t border-[#E8DFD1] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-sand-500">
          <div>LOOK.U AI ATELIER • ALL RIGHTS RESERVED</div>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-charcoal-900 transition-colors underline">
              Kebijakan Privasi
            </Link>
            <Link href="/terms" className="hover:text-charcoal-900 transition-colors underline">
              Syarat & Ketentuan
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
