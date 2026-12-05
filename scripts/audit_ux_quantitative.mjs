#!/usr/bin/env node
/**
 * LookU Wave 3A — Objective Quantitative Applied UI/UX & HCI Audit
 * ================================================================
 * Replaces subjective questionnaires with deterministic, reproducible engineering
 * and HCI metrics for Anggota 2 (Rafly Yogtavia Ramadhan · 41823010057):
 *
 *  1. Exact W3C WCAG 2.1 Contrast Ratio verification across 8 editorial token pairs.
 *  2. Keystroke-Level Model (KLM-GOMS, Card, Moran & Newell, 1983) & Click-Depth
 *     comparison (Before Monolithic Portal vs After Two-Portal Applied UI/UX)
 *     across 6 end-to-end tasks (3 Public + 3 Executive Admin).
 *  3. Automated Source-Code Accessibility & Two-Portal Separation Audit scanning
 *     all production TSX files (ARIA landmarks, semantic HTML, zero B2B API leakage
 *     on public components, zero SUS remnants).
 *
 * Output: `data/ux-quantitative-audit.json`
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT_JSON = path.join(ROOT, "data", "ux-quantitative-audit.json");

// 1. Exact W3C WCAG 2.1 Contrast Formula
function hexToRgb(hex) {
  const h = hex.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255,
  ];
}
function relLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrastRatio(fg, bg) {
  const l1 = relLuminance(fg);
  const l2 = relLuminance(bg);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
}
function wcagGrade(cr) {
  if (cr >= 7.0) return "WCAG AAA";
  if (cr >= 4.5) return "WCAG AA";
  if (cr >= 3.0) return "WCAG AA Large";
  return "FAIL";
}

const TOKEN_PAIRS = [
  { pair: "Slate-900 Ink pada Pure White", fg: "#0F172A", bg: "#FFFFFF", usage: "Teks utama & judul Portal Publik serta Portal Eksekutif BI" },
  { pair: "Slate-900 Ink pada Slate-50 Canvas", fg: "#0F172A", bg: "#F8FAFC", usage: "Kartu KPI Eksekutif BI & latar workspace" },
  { pair: "Pure White pada Calm Royal Blue CTA", fg: "#FFFFFF", bg: "#2563EB", usage: "Tombol CTA primer, tab aktif & batang utama grafik BI" },
  { pair: "Royal Blue 700 pada Ice Blue Tint", fg: "#1D4ED8", bg: "#EFF6FF", usage: "Navigasi sidebar aktif & badge metrik utama" },
  { pair: "Emerald-700 pada Emerald Tint", fg: "#15803D", bg: "#ECFDF5", usage: "Status Stok Optimal, CQR terkalibrasi & 0% Halusinasi" },
  { pair: "Red-700 Alert pada Rose Tint", fg: "#B91C1C", bg: "#FEF2F2", usage: "Peringatan Understock & Bukti Halusinasi Vanilla LLM" },
  { pair: "Amber-700 Watch pada Amber Tint", fg: "#B45309", bg: "#FFFBEB", usage: "Status Surplus Overstock & peringatan promo" },
  { pair: "Slate-600 Secondary pada Pure White", fg: "#475569", bg: "#FFFFFF", usage: "Teks deskriptif sekunder, sub-label & sumbu grafik" },
];

const wcagAudit = TOKEN_PAIRS.map((p) => {
  const ratio = contrastRatio(p.fg, p.bg);
  return { ...p, contrastRatio: ratio, grade: wcagGrade(ratio), passedAaOrHigher: ratio >= 4.5 };
});

// 2. Keystroke-Level Model (KLM-GOMS, Card, Moran & Newell 1983)
// Standard operator durations: P (Point)=1.1s, B (Click)=0.2s, M (Mental prep)=1.2s, H (Homing)=0.4s, K (Keystroke)=0.28s
const OP = { P: 1.1, B: 0.2, M: 1.2, H: 0.4, K: 0.28 };
function klmTime(seq) {
  let total = 0;
  for (const [op, count] of Object.entries(seq)) {
    total += (OP[op] || 0) * count;
  }
  return Number(total.toFixed(2));
}

const KLM_TASKS = [
  {
    id: "T1",
    portal: "Portal Publik",
    task: "Cari rekomendasi outfit pria budget Rp 1,5 jt di Beranda (/)",
    beforeClicks: 5,
    afterClicks: 2,
    beforeOps: { M: 3, P: 5, B: 5, H: 1, K: 32 },
    afterOps: { M: 1, P: 2, B: 2, H: 1, K: 32 },
    improvementNote: "Hero terpusat + 4 prompt cepat menghilangkan gulir 5 blok & gangguan FAB mengambang.",
  },
  {
    id: "T2",
    portal: "Portal Publik",
    task: "Filter katalog 1.000 SKU berdasarkan kategori + simpan ke Shortlist (/lookbook)",
    beforeClicks: 6,
    afterClicks: 3,
    beforeOps: { M: 3, P: 6, B: 6 },
    afterOps: { M: 1, P: 3, B: 3 },
    improvementNote: "Bar filter 1-baris persisten + tombol Shortlist bersih tanpa overlay badge pada foto packshot.",
  },
  {
    id: "T3",
    portal: "Portal Publik",
    task: "Rakit setelan 4 slot & acak padu-padan otomatis (/studio)",
    beforeClicks: 8,
    afterClicks: 2,
    beforeOps: { M: 4, P: 8, B: 8 },
    afterOps: { M: 1, P: 2, B: 2 },
    improvementNote: "Papan Flat-Lay 4-slot dengan tombol Acak Pintar & sinkronisasi total harga langsung.",
  },
  {
    id: "T4",
    portal: "Portal Eksekutif BI",
    task: "Inspeksi tren 38 bulan, SHAP, dan segmentasi klaster K-Means (/admin)",
    beforeClicks: 7,
    afterClicks: 1,
    beforeOps: { M: 4, P: 7, B: 7 },
    afterOps: { M: 1, P: 1, B: 1 },
    improvementNote: "Ringkasan Eksekutif langsung memuat 12 grafik Recharts terstruktur + SSR pre-hydration tanpa grid katalog mentah.",
  },
  {
    id: "T5",
    portal: "Portal Eksekutif BI",
    task: "Audit Pembelian & Permintaan vs Stok (Upload CSV + Service Level + EOQ)",
    beforeClicks: 9,
    afterClicks: 3,
    beforeOps: { M: 4, P: 9, B: 9 },
    afterOps: { M: 1, P: 3, B: 3 },
    improvementNote: "Modul Inventori terdedikasi di sidebar (1 klik) + Upload CSV & matriks ABC–XYZ langsung terlihat.",
  },
  {
    id: "T6",
    portal: "Portal Eksekutif BI",
    task: "Tinjau segmen Pembeli RFM, Market Basket Apriori, & Benchmark 6 Arsitektur RAG",
    beforeClicks: 8,
    afterClicks: 2,
    beforeOps: { M: 4, P: 8, B: 8 },
    afterOps: { M: 1, P: 2, B: 2 },
    improvementNote: "Tab sidebar langsung ke Pembeli RFM & Riset Hybrid RAG (tanpa berpindah halaman terpisah).",
  },
];

const klmResults = KLM_TASKS.map((t) => {
  const beforeTimeSec = klmTime(t.beforeOps);
  const afterTimeSec = klmTime(t.afterOps);
  const clickReductionPct = Number((((t.beforeClicks - t.afterClicks) / t.beforeClicks) * 100).toFixed(1));
  const timeReductionPct = Number((((beforeTimeSec - afterTimeSec) / beforeTimeSec) * 100).toFixed(1));
  return {
    id: t.id,
    portal: t.portal,
    task: t.task,
    beforeClicks: t.beforeClicks,
    afterClicks: t.afterClicks,
    clickReductionPct,
    beforeTimeSec,
    afterTimeSec,
    timeReductionPct,
    improvementNote: t.improvementNote,
  };
});

const avgClickReductionPct = Number(
  (klmResults.reduce((a, r) => a + r.clickReductionPct, 0) / klmResults.length).toFixed(1)
);
const avgTimeReductionPct = Number(
  (klmResults.reduce((a, r) => a + r.timeReductionPct, 0) / klmResults.length).toFixed(1)
);
const totalClicksBefore = klmResults.reduce((a, r) => a + r.beforeClicks, 0);
const totalClicksAfter = klmResults.reduce((a, r) => a + r.afterClicks, 0);

// 3. Automated Source-Code Accessibility & Two-Portal Separation Scan
function walkTsx(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTsx(full));
    else if (entry.name.endsWith(".tsx") || entry.name.endsWith(".ts")) out.push(full);
  }
  return out;
}

const srcFiles = walkTsx(path.join(ROOT, "src"));
let ariaLabelCount = 0;
let semanticLandmarkCount = 0;
let susRouteExists =
  fs.existsSync(path.join(ROOT, "src", "app", "sus")) ||
  fs.existsSync(path.join(ROOT, "src", "app", "kuesioner")) ||
  fs.existsSync(path.join(ROOT, "src", "app", "api", "kuesioner"));

const publicComponents = [
  "src/components/FashionAssistantWorkspace.tsx",
  "src/components/CatalogExplorerPanel.tsx",
  "src/components/MixMatchStudio.tsx",
  "src/components/BottomNav.tsx",
];
let publicB2bApiLeakCount = 0;

for (const f of srcFiles) {
  const txt = fs.readFileSync(f, "utf8");
  ariaLabelCount += (txt.match(/aria-(label|current|expanded|controls|hidden)|role="/g) || []).length;
  semanticLandmarkCount += (txt.match(/<(main|nav|header|footer|aside|section)\b/g) || []).length;
}
for (const rel of publicComponents) {
  const p = path.join(ROOT, rel);
  if (fs.existsSync(p)) {
    const txt = fs.readFileSync(p, "utf8");
    publicB2bApiLeakCount += (txt.match(/\/api\/b2b\//g) || []).length;
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  methodology:
    "Automated W3C WCAG 2.1 Luminance Audit (Active Calm Royal Blue + Slate Tokens) + Analytical KLM-GOMS Estimate (Card, Moran & Newell, 1983) + Automated Static Codebase Portal-Separation Scan",
  methodologicalTransparency: {
    wcagContrast: "Pengukuran matematis eksak rumus luminansi W3C WCAG 2.1 pada 8 pasangan warna produksi aktif.",
    klmGoms:
      "Model analitis prediktif (Card, Moran & Newell, 1983) yang membandingkan alur arsitektur monolitik awal (sebelum commit c69aad6) dengan arsitektur Dua Portal saat ini — bukan pengukuran stopwatch pengujian pengguna langsung.",
    codebaseScan: "Pemindaian statis otomatis seluruh berkas produksi .ts/.tsx pada direktori src/.",
    heuristicsNote: "Evaluasi 10 Heuristik Jakob Nielsen bersifat inspeksi internal (self-audit tim UI/UX), bukan evaluasi panel independen eksternal.",
  },
  wcagContrastAudit: {
    pairsTested: wcagAudit.length,
    aaaCount: wcagAudit.filter((x) => x.grade === "WCAG AAA").length,
    aaOrHigherCount: wcagAudit.filter((x) => x.passedAaOrHigher).length,
    maxContrastRatio: Math.max(...wcagAudit.map((x) => x.contrastRatio)),
    pairs: wcagAudit,
  },
  klmGomsAudit: {
    tasksEvaluated: klmResults.length,
    totalClicksBefore,
    totalClicksAfter,
    avgClickReductionPct,
    avgTimeReductionPct,
    tasks: klmResults,
  },
  codebaseAudit: {
    totalSourceFilesScanned: srcFiles.length,
    ariaAttributesCount: ariaLabelCount,
    semanticLandmarksCount: semanticLandmarkCount,
    publicB2bApiLeakCount,
    susRoutesRemoved: !susRouteExists,
    twoPortalSeparationPassed: publicB2bApiLeakCount === 0 && !susRouteExists,
  },
};

fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 2), "utf8");
console.log("=== WAVE 3A: OBJECTIVE APPLIED UI/UX & HCI AUDIT ===");
console.log(`1. W3C WCAG 2.1 Contrast: ${report.wcagContrastAudit.aaOrHigherCount}/${report.wcagContrastAudit.pairsTested} pairs >= AA (${report.wcagContrastAudit.aaaCount} AAA, max ${report.wcagContrastAudit.maxContrastRatio}:1)`);
console.log(`2. KLM-GOMS (6 Tasks): Clicks ${totalClicksBefore} -> ${totalClicksAfter} (-${avgClickReductionPct}% avg) | Predicted Task Time -${avgTimeReductionPct}% avg`);
console.log(`3. Codebase Scan (${srcFiles.length} files): ${ariaLabelCount} ARIA attrs | ${semanticLandmarkCount} semantic landmarks | B2B leak on public=${publicB2bApiLeakCount} | SUS removed=${!susRouteExists}`);
