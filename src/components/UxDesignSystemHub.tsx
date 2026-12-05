"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Layers,
  Palette,
  Users,
  CheckCircle2,
  ArrowUpRight,
  Copy,
  Check,
  FileText,
  Sparkles,
  ShieldCheck,
  Compass,
  SlidersHorizontal,
} from "lucide-react";
import {
  UX_REDUCTION_METRICS,
  UX_QUANTITATIVE_AUDIT,
  DESIGN_TOKENS,
  BEFORE_AFTER_CASES,
  B2B_PERSONAS,
  NIELSEN_HEURISTICS,
  SITE_ARCHITECTURE_ROUTES,
  generateUxHeuristicBab4Markdown,
} from "@/lib/ux-audit-data";

type UxTab = "before_after" | "klm_wcag" | "design_system" | "ucd_sitemap" | "heuristics";

const HEURISTIC_STORAGE_KEY = "looku_ux_heuristic_eval_v1";

const SEVERITY_LABELS: Record<number, { label: string; badge: string }> = {
  0: { label: "0 — Tidak Ada Masalah", badge: "bg-[#EDF5F0] text-[#1F5E3B] border-[#BFE0CB]" },
  1: { label: "1 — Masalah Kosmetik", badge: "bg-[#FAF4EE] text-[#9A4929] border-[#E5C5B2]" },
  2: { label: "2 — Masalah Minor", badge: "bg-[#FAF4EE] text-[#9A4929] border-[#E5C5B2]" },
  3: { label: "3 — Masalah Mayor", badge: "bg-red-50 text-red-700 border-red-200" },
  4: { label: "4 — Masalah Kritis", badge: "bg-red-100 text-red-900 border-red-300" },
};

function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function UxDesignSystemHub({ embeddedInBi = false }: { embeddedInBi?: boolean } = {}) {
  const [activeTab, setActiveTab] = useState<UxTab>("before_after");
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [demoTab, setDemoTab] = useState<"btn" | "card" | "status">("btn");

  // Interactive Heuristic Evaluation State (persisted locally for Anggota 2 review)
  const [severities, setSeverities] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    NIELSEN_HEURISTICS.forEach((h) => (init[h.id] = h.defaultSeverity));
    return init;
  });
  const [notes, setNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(HEURISTIC_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.severities) setSeverities((prev) => ({ ...prev, ...parsed.severities }));
        if (parsed?.notes) setNotes(parsed.notes);
      }
    } catch {}
  }, []);

  const persistHeuristicState = (nextSev: Record<string, number>, nextNotes: Record<string, string>) => {
    try {
      localStorage.setItem(
        HEURISTIC_STORAGE_KEY,
        JSON.stringify({ severities: nextSev, notes: nextNotes })
      );
    } catch {}
  };

  const handleSeverityChange = (id: string, val: number) => {
    const next = { ...severities, [id]: val };
    setSeverities(next);
    persistHeuristicState(next, notes);
  };

  const handleNoteChange = (id: string, val: string) => {
    const next = { ...notes, [id]: val };
    setNotes(next);
    persistHeuristicState(severities, next);
  };

  const handleCopyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      setTimeout(() => setCopiedHex(null), 1800);
    } catch {}
  };

  const heuristicStats = useMemo(() => {
    const vals = NIELSEN_HEURISTICS.map((h) => severities[h.id] ?? h.defaultSeverity);
    const mean = Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2));
    const passedZero = vals.filter((v) => v === 0).length;
    const minorOrCosmetic = vals.filter((v) => v === 1 || v === 2).length;
    const critical = vals.filter((v) => v >= 3).length;
    return { mean, passedZero, minorOrCosmetic, critical };
  }, [severities]);

  return (
    <div className={embeddedInBi ? "p-5 sm:p-6 space-y-6" : "max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-8 sm:py-10 space-y-8"}>
      {/* ================================================================ */}
      {/* 1. EDITORIAL HEADER & UCD METRICS STRIP                          */}
      {/* ================================================================ */}
      <header className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200/80 pb-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-slate-400">
              Divisi Perancangan UI/UX — Anggota 2 (Rafly Yogtavia Ramadhan · 41823010057) · UCD &amp; 10 Heuristik Jakob Nielsen
            </p>
            <h1 className={`font-semibold tracking-tight text-slate-900 leading-tight ${embeddedInBi ? "text-xl sm:text-2xl" : "text-3xl sm:text-4xl"}`}>
              Hub Design System, Before–After Redesign &amp; Audit Heuristik
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              Dokumentasi hidup rancangan antarmuka LookU: studi transformasi Pra vs Pasca Redesign, token desain WCAG AAA, persona pengguna, peta informasi situs, serta instrumen Evaluasi 10 Heuristik Nielsen.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!embeddedInBi && (
              <Link
                href="/admin"
                className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:border-slate-400 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Portal Eksekutif BI</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            )}
            <button
              type="button"
              onClick={() =>
                downloadMarkdown(
                  "BAB4_UIUX_HEURISTIK_LOOKU.md",
                  generateUxHeuristicBab4Markdown(severities, notes)
                )
              }
              className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Ekspor Laporan Bab 4 (.md)</span>
            </button>
          </div>
        </div>

        {/* 4 UCD Quantitative KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#8E8A84]">
              <span>Pemangkasan Kebisingan UI</span>
              <Layers className="w-4 h-4 text-[#B85D3B]" />
            </div>
            <p className="font-semibold tracking-tight text-2xl sm:text-[26px] text-[#141414]">
              −{UX_REDUCTION_METRICS.netLinesReduced} baris kode
            </p>
            <p className="text-xs text-[#66635E]">
              Commit <code className="font-mono">{UX_REDUCTION_METRICS.redesignCommit}</code> (−1.690 / +932 baris)
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#8E8A84]">
              <span>Rata Severity Heuristik</span>
              <ShieldCheck className="w-4 h-4 text-[#1F5E3B]" />
            </div>
            <p className="font-semibold tracking-tight text-2xl sm:text-[26px] text-[#141414]">
              {heuristicStats.mean} / 4.00
            </p>
            <p className="text-xs text-[#66635E]">
              {heuristicStats.passedZero}/10 prinsip skor 0 · {heuristicStats.critical} isu kritis
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#8E8A84]">
              <span>Kebersihan Foto &amp; Ruang</span>
              <Sparkles className="w-4 h-4 text-[#141414]" />
            </div>
            <p className="font-semibold tracking-tight text-2xl sm:text-[26px] text-[#141414]">
              {UX_REDUCTION_METRICS.totalVerifiedPackshots.toLocaleString("id-ID")} SKU UCSD 2023
            </p>
            <p className="text-xs text-[#66635E]">
              0 overlay menutupi foto · 0 floating FAB di {UX_REDUCTION_METRICS.floatingFabHiddenOnPrimaryRoutes} rute
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#8E8A84]">
              <span>Kontras &amp; Kinerja Bundle</span>
              <Palette className="w-4 h-4 text-[#B85D3B]" />
            </div>
            <p className="font-semibold tracking-tight text-2xl sm:text-[26px] text-[#141414]">
              {UX_QUANTITATIVE_AUDIT.wcagContrastAudit.maxContrastRatio}:1 WCAG AAA
            </p>
            <p className="text-xs text-[#66635E]">
              First-Load JS ringan (≤ {UX_REDUCTION_METRICS.primaryRouteMaxBundleKb} kB di rute utama)
            </p>
          </div>
        </div>
      </header>

      {/* ================================================================ */}
      {/* 2. NAVIGATION UNDERLINE TABS                                     */}
      {/* ================================================================ */}
      <div className="border-b border-black/[0.08] flex items-center gap-6 overflow-x-auto no-scrollbar">
        {[
          { id: "before_after" as const, label: "Studi Kasus Before vs After", icon: Layers },
          { id: "klm_wcag" as const, label: "KLM-GOMS & Audit WCAG 2.1", icon: ShieldCheck },
          { id: "design_system" as const, label: "Design System & UI Kit", icon: Palette },
          { id: "ucd_sitemap" as const, label: "Persona & Arsitektur Info", icon: Compass },
          { id: "heuristics" as const, label: "Evaluasi 10 Heuristik Nielsen", icon: SlidersHorizontal },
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
      {/* TAB 1: BEFORE VS AFTER REDESIGN CASE STUDY                       */}
      {/* ================================================================ */}
      {activeTab === "before_after" && (
        <section className="space-y-6">
          <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#B85D3B]">
              Transformasi Antarmuka · Referensi Global Indyx × COS × Alta × SSENSE
            </p>
            <h2 className="font-semibold tracking-tight text-2xl text-[#141414]">
              Perbandingan Kondisi Sebelum vs Sesudah Redesign Minimalis B2B
            </h2>
            <p className="text-xs sm:text-sm text-[#66635E] leading-relaxed max-w-3xl">
              Perombakan ini berangkat dari masukan pembimbing agar antarmuka publik tampil ringkas bebas duplikasi dan terpisah tegas dari Portal Eksekutif BI Admin yang menampilkan multi-chart analitik menyeluruh tanpa grid katalog mentah.
            </p>
          </div>

          <div className="space-y-4">
            {BEFORE_AFTER_CASES.map((item) => (
              <article
                key={item.area}
                className="rounded-2xl bg-white border border-black/[0.08] overflow-hidden"
              >
                <div className="px-5 py-3.5 bg-[#FAF9F7] border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-semibold tracking-tight text-lg text-[#141414]">{item.area}</h3>
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white border border-black/10 text-[#66635E]">
                      {item.route}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-[#1F5E3B] bg-[#EDF5F0] border border-[#BFE0CB] px-2.5 py-0.5 rounded-full">
                    {item.measurableGain}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-black/[0.06]">
                  <div className="p-5 space-y-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9A4929]">
                      Sebelum Redesign (Masalah Awal)
                    </span>
                    <p className="text-xs sm:text-[13px] text-[#66635E] leading-relaxed">
                      {item.beforeProblem}
                    </p>
                  </div>
                  <div className="p-5 space-y-1.5 bg-white">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#1F5E3B]">
                      Sesudah Redesign (Solusi UCD Aktif)
                    </span>
                    <p className="text-xs sm:text-[13px] text-[#141414] leading-relaxed">
                      {item.afterSolution}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ================================================================ */}
      {/* TAB 2: DESIGN SYSTEM TOKENS & LIVE INTERACTIVE UI KIT            */}
      {/* ================================================================ */}
      {activeTab === "design_system" && (
        <section className="space-y-6">
          {/* Color Tokens Grid */}
          <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                  Master Color Tokens · Klik Kartu untuk Menyalin Kode HEX
                </p>
                <h2 className="font-semibold tracking-tight text-xl text-[#141414]">Sistem Warna Editorial B2B LookU</h2>
              </div>
              <span className="text-xs text-[#66635E]">WCAG 2.1 AA / AAA Verified</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {DESIGN_TOKENS.map((tok) => (
                <button
                  key={tok.hex}
                  type="button"
                  onClick={() => handleCopyHex(tok.hex)}
                  className="text-left rounded-xl border border-black/[0.09] overflow-hidden hover:border-black/40 transition-colors cursor-pointer bg-white"
                >
                  <div
                    className="h-20 p-3 flex items-end justify-between border-b border-black/[0.06]"
                    style={{ backgroundColor: tok.hex }}
                  >
                    <span
                      className={`font-mono text-xs font-semibold ${
                        tok.textLight ? "text-white" : "text-[#141414]"
                      }`}
                    >
                      {tok.hex}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-black/15 ${
                        tok.textLight ? "text-white" : "text-[#141414] bg-white/80"
                      }`}
                    >
                      {copiedHex === tok.hex ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedHex === tok.hex ? "Disalin" : "Salin"}
                    </span>
                  </div>
                  <div className="p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#141414]">{tok.name}</span>
                      <span className="text-[10px] font-mono text-[#8E8A84]">{tok.contrastOnWhite}</span>
                    </div>
                    <p className="text-[11px] text-[#66635E] leading-relaxed">{tok.role}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Typography + Live Component Patterns */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 sm:p-6 space-y-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                Hierarki Tipografi 3-Lapis
              </p>
              <div className="space-y-4 divide-y divide-black/[0.06]">
                <div className="pt-1 space-y-1">
                  <span className="text-[11px] font-medium text-[#B85D3B]">Display Sans · Inter Semibold (-0.025em)</span>
                  <p className="font-semibold tracking-[-0.025em] text-3xl text-[#141414]">Judul Utama &amp; KPI Eksekutif</p>
                </div>
                <div className="pt-3 space-y-1">
                  <span className="text-[11px] font-medium text-[#B85D3B]">UI &amp; Body Sans · Inter Regular/Medium</span>
                  <p className="font-sans text-sm text-[#4A4844]">
                    Teks deskriptif, navigasi, label formulir, serta penjelasan strategi B2B dengan keterbacaan tinggi pada ukuran 13–15px.
                  </p>
                </div>
                <div className="pt-3 space-y-1">
                  <span className="text-[11px] font-medium text-[#B85D3B]">Tabular Monospace · JetBrains Mono (Angka &amp; SKU)</span>
                  <p className="font-mono tabular-nums text-xs text-[#141414]">
                    1.000 SKU · $29.99 · Pre-Launch Zero-Leakage · WCAG {UX_QUANTITATIVE_AUDIT.wcagContrastAudit.maxContrastRatio}:1
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                    Live UI Kit Standards
                  </p>
                  <h3 className="font-semibold tracking-tight text-xl text-[#141414]">Komponen Baku Sistem</h3>
                </div>
                <div className="flex gap-1.5 text-xs">
                  {[
                    { id: "btn" as const, label: "Tombol & Aksi" },
                    { id: "card" as const, label: "Kartu & Packshot" },
                    { id: "status" as const, label: "Badge & Status" },
                  ].map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setDemoTab(b.id)}
                      className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                        demoTab === b.id
                          ? "bg-[#141414] text-white border-[#141414]"
                          : "bg-[#FAF9F7] text-[#66635E] border-black/10"
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              {demoTab === "btn" && (
                <div className="p-4 rounded-xl bg-[#FAF9F7] border border-black/[0.06] space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="button" className="h-9 px-4 rounded-lg bg-[#141414] text-white text-xs font-medium">
                      Primary CTA
                    </button>
                    <button type="button" className="h-9 px-4 rounded-lg bg-white border border-black/15 text-[#141414] text-xs font-medium">
                      Secondary Outline
                    </button>
                    <button type="button" className="h-9 px-4 rounded-lg bg-[#FAF4EE] border border-[#E5C5B2] text-[#9A4929] text-xs font-medium">
                      Accent Insight
                    </button>
                  </div>
                  <p className="text-[11px] text-[#66635E]">
                    Semua tombol interaktif memakai tinggi seragam 36–44 px, sudut <code className="font-mono">rounded-lg</code>, dan garis fokus keyboard tinggi kontras (<code className="font-mono">:focus-visible</code>).
                  </p>
                </div>
              )}

              {demoTab === "card" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-black/[0.08] p-3 bg-white flex items-center gap-3">
                    <img
                      src="https://m.media-amazon.com/images/I/91-mgHZCfWL._AC_UL1500_.jpg"
                      alt="Contoh Kartu Produk Katalog UCSD"
                      className="w-16 h-20 object-contain bg-[#FAF9F7] rounded-lg p-1.5"
                    />
                    <div className="space-y-0.5 text-xs">
                      <p className="text-[10px] font-mono uppercase text-[#8E8A84]">ADIDAS · UCSD 2023</p>
                      <p className="font-medium text-[#141414]">Aturan 0-Overlay</p>
                      <p className="text-[11px] text-[#66635E]">Foto produk bebas stiker/teks.</p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-black/[0.08] p-4 bg-[#FAF9F7] space-y-1">
                    <span className="text-[10px] uppercase tracking-wider text-[#8E8A84]">Standar KPI B2B</span>
                    <p className="font-semibold tracking-tight text-2xl text-[#141414]">1.000 SKU</p>
                    <p className="text-[11px] text-[#66635E]">1 angka fokus + 1 keterangan ringkas.</p>
                  </div>
                </div>
              )}

              {demoTab === "status" && (
                <div className="p-4 rounded-xl bg-[#FAF9F7] border border-black/[0.06] flex flex-wrap gap-2 text-xs">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#141414] text-white">Best-Seller</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FAF4EE] text-[#9A4929] border border-[#E7CFC0]">Fast-Moving</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EDF5F0] text-[#1F5E3B] border border-[#BFE0CB]">0% Halusinasi RAG</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white text-[#66635E] border border-black/15">Slow-Moving Watchlist</span>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ================================================================ */}
      {/* TAB 3: UCD PERSONAS & B2B INFORMATION ARCHITECTURE               */}
      {/* ================================================================ */}
      {activeTab === "ucd_sitemap" && (
        <section className="space-y-6">
          {/* 3 Personas */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {B2B_PERSONAS.map((p) => (
              <article
                key={p.id}
                className="rounded-2xl bg-white border border-black/[0.08] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#B85D3B]">
                        Persona {p.id} · {p.ageRange}
                      </span>
                      <h3 className="font-semibold tracking-tight text-lg text-[#141414]">{p.name}</h3>
                      <p className="text-xs text-[#66635E]">{p.role}</p>
                    </div>
                    <Users className="w-4 h-4 text-[#8E8A84] shrink-0" />
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <p className="font-semibold text-[#141414] text-[11px] uppercase tracking-wider">Kebutuhan Utama</p>
                    <ul className="space-y-1 text-[#4A4844]">
                      {p.goals.map((g, i) => (
                        <li key={i}>• {g}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <p className="font-semibold text-[#9A4929] text-[11px] uppercase tracking-wider">Pain Points</p>
                    <ul className="space-y-1 text-[#66635E]">
                      {p.painPoints.map((pt, i) => (
                        <li key={i}>• {pt}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-black/[0.06] space-y-2">
                  <p className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#8E8A84]">Solusi Rute LookU</p>
                  {p.lookuSolutions.map((sol) => (
                    <Link
                      key={sol.label}
                      href={sol.route}
                      className="block p-2.5 rounded-lg bg-[#FAF9F7] hover:bg-[#EFECE6] border border-black/[0.06] text-xs transition-colors"
                    >
                      <div className="flex items-center justify-between font-medium text-[#141414]">
                        <span>{sol.label}</span>
                        <span className="font-mono text-[10px] text-[#B85D3B]">{sol.route} →</span>
                      </div>
                      <p className="text-[11px] text-[#66635E] mt-0.5">{sol.detail}</p>
                    </Link>
                  ))}
                </div>
              </article>
            ))}
          </div>

          {/* Information Architecture Sitemap Table */}
          <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                Information Architecture (IA)
              </p>
              <h2 className="font-semibold tracking-tight text-xl text-[#141414]">
                Peta Rute Terintegrasi LookU B2B E-Commerce Fashion
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-black/10 text-[10px] uppercase tracking-wider text-[#8E8A84]">
                    <th className="py-2.5 pr-3">Rute URL</th>
                    <th className="py-2.5 px-3">Modul / Halaman</th>
                    <th className="py-2.5 px-3">Penanggung Jawab</th>
                    <th className="py-2.5 pl-3">Peran Strategis B2B &amp; Riset</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06]">
                  {SITE_ARCHITECTURE_ROUTES.map((item) => (
                    <tr key={item.route} className="hover:bg-[#FAF9F7]/70">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#B85D3B]">
                        <Link href={item.route} className="hover:underline">
                          {item.route}
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#141414]">{item.title}</td>
                      <td className="py-2.5 px-3 text-[#66635E]">{item.owner}</td>
                      <td className="py-2.5 pl-3 text-[#4A4844]">{item.b2bRole}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================ */}
      {/* TAB 4: INTERACTIVE 10 JAKOB NIELSEN HEURISTIC EVALUATION          */}
      {/* ================================================================ */}
      {activeTab === "heuristics" && (
        <section className="space-y-5">
          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#B85D3B]">
                Skala Keparahan Jakob Nielsen (0 = Bebas Masalah · 4 = Kritis)
              </p>
              <h2 className="font-semibold tracking-tight text-xl text-[#141414]">
                Lembar Audit Interaktif 10 Prinsip Heuristik
              </h2>
              <p className="text-xs text-[#66635E]">
                Evaluator dapat menyesuaikan nilai Severity (0–4) dan catatan temuan tiap prinsip untuk kebutuhan Bab 4, lalu mengekspor hasilnya langsung ke Markdown.
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[10px] font-mono uppercase text-[#8E8A84]">Skor Rata Severity</div>
              <div className="font-semibold tracking-tight text-3xl text-[#141414]">{heuristicStats.mean}</div>
            </div>
          </div>

          <div className="space-y-3.5">
            {NIELSEN_HEURISTICS.map((h) => {
              const sev = severities[h.id] ?? h.defaultSeverity;
              const sevMeta = SEVERITY_LABELS[sev] || SEVERITY_LABELS[0];
              return (
                <article
                  key={h.id}
                  className="rounded-2xl bg-white border border-black/[0.08] p-5 space-y-3"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#141414] text-white font-mono text-[10px] font-semibold">
                          {h.code}
                        </span>
                        <h3 className="text-sm font-semibold text-[#141414]">
                          {h.principle}{" "}
                          <span className="font-normal text-[#66635E]">— {h.principleEn}</span>
                        </h3>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border font-mono ${sevMeta.badge}`}>
                          {sevMeta.label}
                        </span>
                      </div>
                      <p className="text-xs text-[#4A4844] leading-relaxed">{h.evidenceInLooku}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <label htmlFor={`sev-${h.id}`} className="text-[11px] text-[#66635E]">
                        Severity:
                      </label>
                      <select
                        id={`sev-${h.id}`}
                        value={sev}
                        onChange={(e) => handleSeverityChange(h.id, Number(e.target.value))}
                        className="h-8 px-2.5 rounded-lg bg-[#FAF9F7] border border-black/15 text-xs font-mono text-[#141414] outline-none cursor-pointer"
                      >
                        <option value={0}>0 (Lolos Bersih)</option>
                        <option value={1}>1 (Kosmetik)</option>
                        <option value={2}>2 (Minor)</option>
                        <option value={3}>3 (Mayor)</option>
                        <option value={4}>4 (Kritis)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-black/[0.06] text-xs items-center">
                    <div className="lg:col-span-5 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-mono uppercase text-[#8E8A84] mr-1">Rute Uji:</span>
                      {h.routesVerified.map((rt) => (
                        <span
                          key={rt}
                          className="px-2 py-0.5 rounded bg-[#FAF9F7] border border-black/[0.07] font-mono text-[10px] text-[#141414]"
                        >
                          {rt}
                        </span>
                      ))}
                    </div>
                    <div className="lg:col-span-7">
                      <input
                        type="text"
                        value={notes[h.id] ?? ""}
                        onChange={(e) => handleNoteChange(h.id, e.target.value)}
                        placeholder={`Catatan rekomendasi: ${h.recommendation}`}
                        className="w-full h-8 px-3 rounded-lg bg-[#FAF9F7] border border-black/10 focus:border-black/35 text-xs text-[#141414] outline-none"
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ================================================================ */}
      {/* TAB 2: KLM-GOMS TASK EFFICIENCY & AUTOMATED W3C WCAG 2.1 AUDIT   */}
      {/* ================================================================ */}
      {activeTab === "klm_wcag" && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
              <div className="text-[11px] font-mono text-slate-500">Reduksi Klik KLM-GOMS</div>
              <div className="font-mono font-bold text-2xl text-blue-700 mt-1">
                −{UX_QUANTITATIVE_AUDIT.klmGomsAudit.avgClickReductionPct}%
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {UX_QUANTITATIVE_AUDIT.klmGomsAudit.totalClicksBefore} → {UX_QUANTITATIVE_AUDIT.klmGomsAudit.totalClicksAfter} klik pada 6 tugas inti
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
              <div className="text-[11px] font-mono text-slate-500">Efisiensi Waktu KLM</div>
              <div className="font-mono font-bold text-2xl text-slate-900 mt-1">
                −{UX_QUANTITATIVE_AUDIT.klmGomsAudit.avgTimeReductionPct}%
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Card, Moran &amp; Newell (1983) · 6 tugas
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
              <div className="text-[11px] font-mono text-slate-500">Audit W3C WCAG 2.1</div>
              <div className="font-mono font-bold text-2xl text-emerald-700 mt-1">
                {UX_QUANTITATIVE_AUDIT.wcagContrastAudit.aaOrHigherCount}/{UX_QUANTITATIVE_AUDIT.wcagContrastAudit.pairsTested} Lulus
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {UX_QUANTITATIVE_AUDIT.wcagContrastAudit.aaaCount} AAA · Maks {UX_QUANTITATIVE_AUDIT.wcagContrastAudit.maxContrastRatio}:1
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
              <div className="text-[11px] font-mono text-slate-500">Audit Kode &amp; Isolasi Portal</div>
              <div className="font-mono font-bold text-2xl text-slate-900 mt-1">
                {UX_QUANTITATIVE_AUDIT.codebaseAudit.ariaAttributesCount} ARIA / {UX_QUANTITATIVE_AUDIT.codebaseAudit.semanticLandmarksCount} HTML5
              </div>
              <div className="text-[11px] text-emerald-700 mt-0.5">
                {UX_QUANTITATIVE_AUDIT.codebaseAudit.publicB2bApiLeakCount} kebocoran API internal di portal publik
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-black/[0.08] overflow-hidden">
            <div className="px-5 py-4 border-b border-black/[0.06]">
              <h3 className="font-semibold text-sm text-[#141414]">
                Estimasi Analitis Efisiensi Tugas KLM-GOMS &amp; Click-Depth (Pra vs Pasca Redesign 2 Portal)
              </h3>
              <p className="text-[11px] text-[#66635E]">
                Model prediktif HCI (bukan uji stopwatch pengguna): Point (P = 1,1s), Click (B = 0,2s), Mental Prep (M = 1,2s), Homing (H = 0,4s), Keystroke (K = 0,28s).
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAF9F7] border-b border-black/[0.06] text-[10px] font-mono uppercase tracking-[0.06em] text-[#8E8A84]">
                  <tr>
                    <th className="py-2.5 px-4">ID</th>
                    <th className="py-2.5 px-3">Portal</th>
                    <th className="py-2.5 px-3">Alur Tugas Inti</th>
                    <th className="py-2.5 px-3 text-right">Klik (Pra → Pasca)</th>
                    <th className="py-2.5 px-3 text-right">Waktu KLM (s)</th>
                    <th className="py-2.5 px-4 text-right">Efisiensi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {UX_QUANTITATIVE_AUDIT.klmGomsAudit.tasks.map((t) => (
                    <tr key={t.id} className="hover:bg-[#FAF9F7]/70">
                      <td className="py-2.5 px-4 font-mono font-semibold text-[#141414]">{t.id}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-[#66635E]">{t.portal}</td>
                      <td className="py-2.5 px-3 text-[#141414]">
                        <div className="font-medium">{t.task}</div>
                        <div className="text-[10px] text-[#8E8A84] mt-0.5">{t.improvementNote}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {t.beforeClicks} → <b>{t.afterClicks}</b>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {t.beforeTimeSec}s → <b>{t.afterTimeSec}s</b>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <span className="px-2 py-0.5 rounded-full bg-[#EDF5F0] text-[#1F5E3B] font-mono text-[10px] font-semibold">
                          −{t.timeReductionPct}%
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
                Verifikasi Matematis Rasio Kontras W3C WCAG 2.1 (8 Pasangan Token Editorial)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAF9F7] border-b border-black/[0.06] text-[10px] font-mono uppercase tracking-[0.06em] text-[#8E8A84]">
                  <tr>
                    <th className="py-2.5 px-4">Pasangan Token</th>
                    <th className="py-2.5 px-3">Hex FG / BG</th>
                    <th className="py-2.5 px-3 text-right">Rasio W3C</th>
                    <th className="py-2.5 px-3">Standar</th>
                    <th className="py-2.5 px-4">Peran Antarmuka</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {UX_QUANTITATIVE_AUDIT.wcagContrastAudit.pairs.map((p) => (
                    <tr key={p.pair} className="hover:bg-[#FAF9F7]/70">
                      <td className="py-2.5 px-4 font-medium text-[#141414]">{p.pair}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#66635E]">
                        <span className="inline-block w-2.5 h-2.5 rounded-full mr-1 border border-black/15 align-middle" style={{ backgroundColor: p.fg }} />
                        {p.fg} / {p.bg}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#141414]">{p.contrastRatio}:1</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold ${p.grade === "WCAG AAA" ? "bg-[#EDF5F0] text-[#1F5E3B]" : "bg-[#FAF9F7] text-[#141414] border border-black/10"}`}>
                          {p.grade}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-[#66635E]">{p.usage}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
