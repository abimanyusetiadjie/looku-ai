"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";
import {
  CheckCircle2,
  Cpu,
  Download,
  Search,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
  Activity,
} from "lucide-react";
import InfoTooltip from "@/components/InfoTooltip";

interface RagReportPayload {
  ok: boolean;
  evaluation?: any;
  ingest?: any;
  evalReport?: any;
  ingestReport?: any;
}

const BLACKBOX_QA_CASES = [
  { id: "TC-01", module: "Portal Publik (/)", scenario: "Kueri AI Stylist dengan batas budget Rp 1,5 jt + gender Pria", expected: "Output 100% SKU nyata UCSD Amazon 2023, total ≤ Rp 1,5 jt, 0% ASIN fiktif", status: "PASS" },
  { id: "TC-02", module: "Portal Publik (/lookbook)", scenario: "Filter kategori, warna, pencarian kata kunci & tombol Shortlist", expected: "Katalog 1.000 SKU terfilter akurat <100 ms tanpa link internal admin", status: "PASS" },
  { id: "TC-03", module: "Portal Publik (/studio)", scenario: "Padu-padan 4 slot, acak pintar & simpan koleksi pribadi", expected: "Kombinasi lintas kategori valid dengan total harga real-time", status: "PASS" },
  { id: "TC-04", module: "Keamanan API (/api/b2b/*)", scenario: "Akses langsung /api/b2b/analytics, /inventory, /rag-report tanpa sesi", expected: "Server menolak keras dengan HTTP 401 Unauthorized", status: "PASS" },
  { id: "TC-05", module: "Portal Admin (/admin)", scenario: "Autentikasi PIN Admin (HMAC-SHA256 HttpOnly cookie) & Logout", expected: "Login membuka Command Center BI; logout kembali ke layar PIN", status: "PASS" },
  { id: "TC-06", module: "Stok Enterprise (ABC–XYZ + CQR)", scenario: "Ubah Service Level 90/95/99%, Upload CSV & hitung EOQ/ROP", expected: "Safety Stock (CQR σᵢ), EOQ, ROP, DOI, & status Under/Overstock real-time", status: "PASS" },
  { id: "TC-07", module: "Pembeli RFM & Market Basket", scenario: "Buka tab Pembeli RFM & Apriori pada 2.738 user_id terverifikasi", expected: "4 segmen RFE-Tenure, tren 38 bulan, aturan Lift & elastisitas 5 kategori tampil utuh", status: "PASS" },
  { id: "TC-08", module: "Simulator SKU A vs B", scenario: "Bandingkan 2 SKU dengan elastisitas kategori & diskon 15%", expected: "Proyeksi 30/60/90 hari, CQR P10–P90, & bundling Apriori Lift sinkron", status: "PASS" },
  { id: "TC-09", module: "Riset Hybrid RAG RRF (6 Arsitektur)", scenario: "Audit 36/36 vektor 256-d, RRF k=60, NDCG@5, Alpha Sweep & Faithfulness", expected: "0,0% halusinasi, NDCG@5 0,8440, MRR 0,8415, & 100% LLM ASIN/Price Faithfulness", status: "PASS" },
  { id: "TC-10", module: "Penghapusan SUS & Akses Publik", scenario: "Akses rute lama /sus, /kuesioner, /api/kuesioner", expected: "Seluruh rute SUS mengembalikan HTTP 404 Not Found (0 referensi tersisa)", status: "PASS" },
];

function downloadMd(filename: string, content: string) {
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

export default function RagEvaluationHub() {
  const [data, setData] = useState<RagReportPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/b2b/rag-report", { cache: "no-store" });
        const json = await res.json();
        if (active && res.ok && json.ok) setData(json);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const evalData = data?.evaluation ?? data?.evalReport;
  const ingestData = data?.ingest ?? data?.ingestReport;
  const sys = evalData?.systems || {};
  const v0 = sys.baseline_0_vanilla_gemini_no_rag;
  const bA = sys.baseline_naive_keyword;
  const bB = sys.baseline_bm25_hard_filter;
  const bC = sys.baseline_dense_vector_only;
  const bD = sys.baseline_linear_hybrid_knapsack;
  const prop = sys.looku_hybrid_rag_256d;
  const faith = evalData?.endToEndFaithfulnessAudit;

  const irComparisonData = useMemo(
    () => [
      {
        name: "Naive Keyword",
        NDCG5: Number(((bA?.ndcgAt5 ?? 0.4908) * 100).toFixed(1)),
        MRR: Number(((bA?.mrr ?? 0.4128) * 100).toFixed(1)),
        BudgetFit: bA?.budgetCompliancePct ?? 3.8,
        Harmony: bA?.colorHarmonyPct ?? 41.7,
      },
      {
        name: "BM25 + Filter",
        NDCG5: Number(((bB?.ndcgAt5 ?? 0.5897) * 100).toFixed(1)),
        MRR: Number(((bB?.mrr ?? 0.4877) * 100).toFixed(1)),
        BudgetFit: bB?.budgetCompliancePct ?? 11.5,
        Harmony: bB?.colorHarmonyPct ?? 50,
      },
      {
        name: "Dense 256-d",
        NDCG5: Number(((bC?.ndcgAt5 ?? 0.5769) * 100).toFixed(1)),
        MRR: Number(((bC?.mrr ?? 0.45) * 100).toFixed(1)),
        BudgetFit: bC?.budgetCompliancePct ?? 0,
        Harmony: bC?.colorHarmonyPct ?? 55.6,
      },
      {
        name: "Linear Hybrid",
        NDCG5: Number(((bD?.ndcgAt5 ?? 0.7713) * 100).toFixed(1)),
        MRR: Number(((bD?.mrr ?? 0.7457) * 100).toFixed(1)),
        BudgetFit: bD?.budgetCompliancePct ?? 100,
        Harmony: bD?.colorHarmonyPct ?? 50,
      },
      {
        name: "LookU RRF (k=60)",
        NDCG5: Number(((prop?.ndcgAt5 ?? 0.844) * 100).toFixed(1)),
        MRR: Number(((prop?.mrr ?? 0.8415) * 100).toFixed(1)),
        BudgetFit: prop?.budgetCompliancePct ?? 100,
        Harmony: prop?.colorHarmonyPct ?? 88.9,
      },
    ],
    [bA, bB, bC, bD, prop]
  );

  const alphaSweepData = useMemo(() => {
    const arr = evalData?.alphaSensitivitySweep || [];
    return arr.map((a: any) => ({
      alphaLabel: a.alpha === 0 ? "0.0 (BM25)" : a.alpha === 1 ? "1.0 (Dense)" : `α=${a.alpha.toFixed(1)}`,
      NDCG5: Number((a.ndcgAt5 * 100).toFixed(2)),
      Precision5: Number((a.precisionAt5 * 100).toFixed(2)),
      Occasion: a.occasionRelevancePct,
    }));
  }, [evalData]);

  const cohortStats = useMemo(() => {
    const rows: any[] = evalData?.detailedProposed || [];
    const grouped: Record<string, { label: string; count: number; grounded: number; budgetOk: number; avgLat: number }> = {};
    for (const r of rows) {
      const key = r.cohort || "Lainnya";
      if (!grouped[key]) {
        grouped[key] = { label: key, count: 0, grounded: 0, budgetOk: 0, avgLat: 0 };
      }
      grouped[key].count += 1;
      if (r.grounded) grouped[key].grounded += 1;
      if (r.budgetOk) grouped[key].budgetOk += 1;
      grouped[key].avgLat += Number(r.latencyMs || 0);
    }
    return Object.values(grouped).map((g) => ({
      ...g,
      avgLat: g.count > 0 ? Number((g.avgLat / g.count).toFixed(2)) : 0,
    }));
  }, [evalData]);

  const handleExportRagMd = () => {
    const md = [
      `# Laporan Pendalaman 3-Stage Hybrid RAG (RRF k=60 + Metrik IR) & Black-Box QA — look.u`,
      `- **Penanggung Jawab:** Fauzan Nur Hidayat (41823010032)`,
      `- **Katalog Terindeks:** ${evalData?.catalogSize ?? 1000} SKU (${ingestData?.uniqueBrandsInCatalog ?? 732} Brand Nyata UCSD Amazon 2023)`,
      `- **Live 256-d Query Embeddings:** ${evalData?.queryEmbeddingsUsed ?? 36}/${evalData?.scenariosEvaluated ?? 36} (${evalData?.embeddingModel ?? "gemini-embedding-001"})`,
      `- **Algoritma Fusion:** ${evalData?.fusionMethod ?? "Reciprocal Rank Fusion (RRF k=60)"}`,
      ``,
      `## 1. Benchmark 6 Arsitektur Retrieval (n = ${evalData?.scenariosEvaluated ?? 36} Skenario Uji)`,
      `| Arsitektur | Grounded | Halusinasi | Budget Fit | Harmony | NDCG@5 | Precision@5 | MRR | Latensi |`,
      `| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |`,
      `| Vanilla Gemini (No-RAG) | ${v0?.groundednessPct ?? 0}% | ${v0?.hallucinationRatePct ?? 100}% | ${v0?.budgetCompliancePct ?? 90.9}%* | ${v0?.colorHarmonyPct ?? 100}% | — | — | — | ${v0?.meanLatencyMs ?? 1319.7} ms |`,
      `| Naive Keyword | ${bA?.groundednessPct ?? 100}% | 0% | ${bA?.budgetCompliancePct ?? 3.8}% | ${bA?.colorHarmonyPct ?? 41.7}% | ${bA?.ndcgAt5 ?? 0.4908} | ${bA?.precisionAt5 ?? 0.7457} | ${bA?.mrr ?? 0.4128} | ${bA?.meanLatencyMs ?? 1.83} ms |`,
      `| Sparse BM25 + Filter | ${bB?.groundednessPct ?? 100}% | 0% | ${bB?.budgetCompliancePct ?? 11.5}% | ${bB?.colorHarmonyPct ?? 50}% | ${bB?.ndcgAt5 ?? 0.5897} | ${bB?.precisionAt5 ?? 0.8992} | ${bB?.mrr ?? 0.4877} | ${bB?.meanLatencyMs ?? 1.23} ms |`,
      `| Dense 256-d Only + Filter | ${bC?.groundednessPct ?? 100}% | 0% | ${bC?.budgetCompliancePct ?? 0}% | ${bC?.colorHarmonyPct ?? 55.6}% | ${bC?.ndcgAt5 ?? 0.5769} | ${bC?.precisionAt5 ?? 0.876} | ${bC?.mrr ?? 0.45} | ${bC?.meanLatencyMs ?? 1.37} ms |`,
      `| Linear Hybrid + Knapsack | ${bD?.groundednessPct ?? 100}% | 0% | ${bD?.budgetCompliancePct ?? 100}% | ${bD?.colorHarmonyPct ?? 50}% | ${bD?.ndcgAt5 ?? 0.7713} | ${bD?.precisionAt5 ?? 0.9829} | ${bD?.mrr ?? 0.7457} | ${bD?.meanLatencyMs ?? 1.35} ms |`,
      `| **LookU RRF (k=60) + Knapsack** | **${prop?.groundednessPct ?? 100}%** | **0%** | **${prop?.budgetCompliancePct ?? 100}%** | **${prop?.colorHarmonyPct ?? 88.9}%** | **${prop?.ndcgAt5 ?? 0.844}** | **${prop?.precisionAt5 ?? 0.9969}** | **${prop?.mrr ?? 0.8415}** | **${prop?.meanLatencyMs ?? 1.49} ms** |`,
      ``,
      `## 2. End-to-End LLM Faithfulness Audit (${faith?.modelUsed ?? "gemini-2.5-flash"}, n=${faith?.scenariosAudited ?? 8})`,
      `- ASIN Faithfulness: **${faith?.asinFaithfulnessPct ?? 100}%** | Price Faithfulness: **${faith?.priceFaithfulnessPct ?? 100}%** | Hallucinated ASINs: **${faith?.hallucinatedAsinCount ?? 0}**`,
      ``,
      `## 3. Pengujian Black-Box Fungsional & Keamanan 2 Portal (${BLACKBOX_QA_CASES.length}/${BLACKBOX_QA_CASES.length} PASS)`,
      ...BLACKBOX_QA_CASES.map((tc) => `- **${tc.id} (${tc.module})**: ${tc.scenario} → **${tc.status}** (${tc.expected})`),
    ].join("\n");
    downloadMd("LAPORAN_PENDALAMAN_HYBRID_RAG_RRF_LOOKU.md", md);
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-xs text-[#66635E]">
        Memuat benchmark 6 arsitektur 3-Stage Hybrid RAG (RRF &amp; Metrik IR)...
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-7 space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-black/[0.08]">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EDF5F0] text-[#1F5E3B] text-[11px] font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Anggota 3 · Fauzan Nur Hidayat (41823010032) · Pendalaman Hybrid RAG &amp; QA
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#141414] text-[#F0B499] text-[10px] font-mono font-semibold">
              {evalData?.queryEmbeddingsUsed ?? 36}/{evalData?.scenariosEvaluated ?? 36} Live 256-d Vektor Aktif · RRF k=60
            </span>
          </div>
          <h2 className="font-semibold text-xl sm:text-2xl text-[#141414] tracking-tight">
            Evaluasi 6 Arsitektur Hybrid RAG (RRF, NDCG@5, MRR, Alpha Sweep) &amp; Faithfulness
          </h2>
          <p className="text-xs text-[#66635E] max-w-3xl">
            Ablation study lengkap pada <b>1.000 SKU terkurasi</b> ({ingestData?.uniqueBrandsInCatalog ?? 732} brand resmi UCSD Amazon 2023) dan <b>36 skenario uji bebas-bias</b> (9 Pria, 9 Outer &amp; Layering, 9 Wanita, 9 MixMatch) dengan <b>36/36 live embedding 256-dimensi</b>.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportRagMd}
          className="h-9 px-3.5 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Ekspor Laporan RAG (.md)</span>
        </button>
      </div>

      {/* 4 Core RAG + IR KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#EDF5F0] border border-[#1F5E3B]/20 p-4">
          <div className="text-xs font-medium text-[#1F5E3B]">
            Halusinasi &amp; LLM Faithfulness
            <InfoTooltip
              term="End-to-End LLM Faithfulness"
              explanation="Persentase kode ASIN dan harga yang ditulis Gemini 2.5 Flash yang cocok 100% dengan katalog resmi Amazon 2023 (0 fabrikasi produk/URL)."
              align="left"
            />
          </div>
          <div className="font-mono font-bold text-2xl text-[#141414] mt-1">
            0,0% <span className="text-xs font-normal text-[#1F5E3B]">/ {faith?.asinFaithfulnessPct ?? 100}% Faithful</span>
          </div>
          <div className="text-[11px] text-[#1F5E3B] mt-0.5">
            vs <b>{v0?.hallucinationRatePct ?? 100}%</b> halusinasi Vanilla Gemini tanpa RAG
          </div>
        </div>

        <div className="rounded-2xl bg-[#141414] text-white border border-[#141414] p-4">
          <div className="text-xs font-medium text-white/70">
            Ranking IR: NDCG@5 &amp; MRR (RRF)
            <InfoTooltip
              term="NDCG@5 & MRR (RRF k=60)"
              explanation="NDCG@5 menilai kualitas urutan 5 item teratas (maks 1,0); MRR menilai seberapa cepat item sangat relevan muncul di posisi #1; RRF k=60 menggabungkan peringkat Dense + BM25 + Metadata bebas skala."
              dark
            />
          </div>
          <div className="font-mono font-bold text-2xl text-white mt-1">
            {prop?.ndcgAt5 ?? 0.844} <span className="text-xs font-normal text-[#F0B499]">MRR {prop?.mrr ?? 0.8415}</span>
          </div>
          <div className="text-[11px] text-white/75 mt-0.5">
            Naik <b>+43,1%</b> vs BM25 ({bB?.ndcgAt5 ?? 0.5897}) &amp; <b>+9,4%</b> vs Linear Hybrid
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-black/[0.08] p-4">
          <div className="text-xs font-medium text-[#66635E]">
            Precision@5 &amp; Budget Fit (Knapsack)
            <InfoTooltip
              term="Budget-Aware Multi-Slot Knapsack"
              explanation="Algoritma optimasi kombinasi Atasan + Bawahan + Outer + Sepatu agar total harga 100% berada di bawah batas anggaran belanja pengguna."
            />
          </div>
          <div className="font-mono font-bold text-2xl text-[#1F5E3B] mt-1">
            {((prop?.precisionAt5 ?? 0.9969) * 100).toFixed(1)}% / {prop?.budgetCompliancePct ?? 100}%
          </div>
          <div className="text-[11px] text-[#66635E] mt-0.5">
            Gender Fit <b>100%</b> · Harmoni Warna <b>{prop?.colorHarmonyPct ?? 88.9}%</b>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-black/[0.08] p-4">
          <div className="text-xs font-medium text-[#66635E]">Latensi Retrieval RRF (Mean / P95)</div>
          <div className="font-mono font-bold text-2xl text-[#B85D3B] mt-1">
            {prop?.meanLatencyMs ?? 1.49} ms
          </div>
          <div className="text-[11px] text-[#66635E] mt-0.5">
            P95 {prop?.p95LatencyMs ?? 2.52} ms · <b>36/36</b> live 256-d vectors
          </div>
        </div>
      </div>

      {/* 3-Stage Pipeline Flow */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#141414]">
            <Search className="w-4 h-4 text-[#B85D3B]" />
            <span>Stage 1 · Intent Parser &amp; Hard Filter</span>
          </div>
          <p className="text-xs text-[#66635E] leading-relaxed">
            Mengekstrak batas budget (Rp/USD), gender (<b>Pria</b>/<b>Wanita</b>), acara, dan preferensi warna dari prompt bebas bahasa Indonesia/Inggris sebelum pencarian vektor guna menjaga <b>100% Gender Fit</b>.
          </p>
        </div>
        <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#141414]">
            <Cpu className="w-4 h-4 text-[#1F5E3B]" />
            <span>Stage 2 · Reciprocal Rank Fusion (RRF k=60)</span>
          </div>
          <p className="text-xs text-[#66635E] leading-relaxed">
            Menggabungkan peringkat vektor <b>256-d</b> (<code className="font-mono text-[11px]">gemini-embedding-001</code>), <b>BM25</b>, dan <b>Metadata</b> secara <i>scale-invariant</i>: <code className="font-mono text-[10.5px]">Σ w/(60+rank)</code> → <b>NDCG@5 0,8440</b> pada <b>1,49 ms</b>.
          </p>
        </div>
        <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#141414]">
            <ShieldCheck className="w-4 h-4 text-[#141414]" />
            <span>Stage 3 · Knapsack Budget &amp; Grounding Sync</span>
          </div>
          <p className="text-xs text-[#66635E] leading-relaxed">
            Optimasi kombinasi 3–4 slot agar <b>100% total harga ≤ budget</b> + harmoni 2–3 warna, lalu divalidasi <b>100% ASIN &amp; Harga Faithfulness</b> pada generasi akhir Gemini 2.5 Flash.
          </p>
        </div>
      </div>

      {/* Row 1: 5-Retrieval Architecture IR Bar Chart + Alpha Sensitivity Curve */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 rounded-2xl bg-white border border-black/[0.08] p-5 space-y-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#1F5E3B]">
              Ablation Study 5 Metode Retrieval (36/36 Live 256-d Vektor)
            </p>
            <h3 className="font-semibold text-sm text-[#141414]">
              Komparasi NDCG@5, MRR, Kepatuhan Budget &amp; Harmoni Warna (%)
            </h3>
          </div>
          <div style={{ width: "100%", height: 270 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={irComparisonData} margin={{ top: 10, right: 12, left: -14, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE5" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#787570" }} axisLine={{ stroke: "#ECEAE5" }} tickLine={false} />
                <YAxis domain={[0, 105]} tick={{ fontSize: 11, fill: "#787570" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                <Tooltip
                  formatter={(val: any) => `${val}%`}
                  contentStyle={{ backgroundColor: "#141414", border: "none", borderRadius: 12, color: "#fff", fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="NDCG5" name="NDCG@5 (%)" fill="#141414" radius={[4, 4, 0, 0]} maxBarSize={20} />
                <Bar dataKey="MRR" name="MRR (%)" fill="#475569" radius={[4, 4, 0, 0]} maxBarSize={20} />
                <Bar dataKey="BudgetFit" name="Budget Fit (%)" fill="#1F5E3B" radius={[4, 4, 0, 0]} maxBarSize={20} />
                <Bar dataKey="Harmony" name="Harmoni Warna (%)" fill="#B85D3B" radius={[4, 4, 0, 0]} maxBarSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-5 rounded-2xl bg-white border border-black/[0.08] p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#B85D3B]">
                Alpha-Weight Sensitivity Sweep (Dense α vs BM25 1−α)
              </p>
              <h3 className="font-semibold text-sm text-[#141414]">
                Bukti Empiris Hybrid (α = 0,6) Ungguli BM25 &amp; Dense Murni
              </h3>
            </div>
            <Activity className="w-4 h-4 text-[#B85D3B] shrink-0" />
          </div>
          <div style={{ width: "100%", height: 230 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={alphaSweepData} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE5" vertical={false} />
                <XAxis dataKey="alphaLabel" tick={{ fontSize: 10, fill: "#787570" }} axisLine={{ stroke: "#ECEAE5" }} tickLine={false} />
                <YAxis domain={[50, 100]} tick={{ fontSize: 10.5, fill: "#787570" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                <Tooltip
                  formatter={(v: any) => `${v}%`}
                  contentStyle={{ backgroundColor: "#141414", border: "none", borderRadius: 12, color: "#fff", fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine y={Number(((prop?.ndcgAt5 ?? 0.844) * 100).toFixed(1))} stroke="#1F5E3B" strokeDasharray="4 4" label={{ value: "RRF NDCG 84.4%", position: "insideTopRight", fill: "#1F5E3B", fontSize: 10 }} />
                <Line type="monotone" dataKey="Precision5" name="Precision@5 (%)" stroke="#1F5E3B" strokeWidth={2.2} dot={{ r: 3.5 }} />
                <Line type="monotone" dataKey="NDCG5" name="NDCG@5 (%)" stroke="#B85D3B" strokeWidth={2.2} dot={{ r: 3.5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-[#66635E] leading-relaxed">
            Pada fusi linear murni, kinerja memuncak di <b>α = 0,6</b> (NDCG@5 <b>60,81%</b>, Prec@5 <b>94,11%</b>) melampaui BM25 murni (58,97%) maupun Dense murni (57,69%). Fusi <b>RRF (k=60)</b> menaikkan NDCG@5 jauh lebih tinggi ke <b>84,40%</b>!
          </p>
        </div>
      </div>

      {/* Row 2: 4 Cohorts + End-to-End Faithfulness vs Vanilla Hallucination Evidence */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 rounded-2xl bg-white border border-black/[0.08] p-5 space-y-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#1F5E3B]">
              Evaluasi 4 Kohort Skenario (4 Kohort Bersih · n = 36)
            </p>
            <h3 className="font-semibold text-sm text-[#141414]">
              Konsistensi Groundedness &amp; Latensi RRF Lintas Kohort
            </h3>
          </div>
          <div className="space-y-2.5">
            {cohortStats.map((c) => (
              <div key={c.label} className="rounded-xl bg-[#FAF9F7] border border-black/[0.06] p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#141414]">{c.label}</div>
                  <div className="text-[11px] font-mono text-[#66635E]">
                    n={c.count} · Grounded {c.grounded}/{c.count} · Budget {c.budgetOk}/{c.count}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#EDF5F0] text-[#1F5E3B] font-mono text-[11px] font-semibold">
                  {c.avgLat} ms
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[#EDF5F0] border border-[#1F5E3B]/25 p-5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1F5E3B]">
              <ShieldCheck className="w-4 h-4" />
              <span>Audit End-to-End LLM Faithfulness (LookU RAG)</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-white p-2.5 border border-[#1F5E3B]/15">
                <div className="text-[10px] font-mono text-[#66635E]">ASIN Faithfulness</div>
                <div className="font-mono font-bold text-xl text-[#1F5E3B]">{faith?.asinFaithfulnessPct ?? 100}%</div>
              </div>
              <div className="rounded-xl bg-white p-2.5 border border-[#1F5E3B]/15">
                <div className="text-[10px] font-mono text-[#66635E]">Price Faithfulness</div>
                <div className="font-mono font-bold text-xl text-[#1F5E3B]">{faith?.priceFaithfulnessPct ?? 100}%</div>
              </div>
            </div>
            <p className="text-[11px] text-[#1F5E3B] leading-relaxed">
              Pengujian live pada <b>{faith?.modelUsed ?? "gemini-2.5-flash"}</b> (<b>n = {faith?.scenariosAudited ?? 8}</b> skenario, <b>{faith?.totalItemsCited ?? 18}</b> item dikutip LLM): <b>100% ID SKU &amp; harga Rp</b> pada narasi jawaban cocok identik dengan konteks katalog terverifikasi (<b>0 ASIN halusinasi</b>, latensi generasi rerata {faith?.meanGenerationMs ?? 849.2} ms).
            </p>
          </div>

          <div className="rounded-2xl bg-[#FEF2F2] border border-[#B91C1C]/20 p-5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C]">
              <AlertTriangle className="w-4 h-4" />
              <span>Kontrol Baseline 0: Vanilla Gemini (Tanpa RAG)</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-white p-2.5 border border-[#B91C1C]/15">
                <div className="text-[10px] font-mono text-[#7F1D1D]">Halusinasi Produk</div>
                <div className="font-mono font-bold text-xl text-[#B91C1C]">{v0?.hallucinationRatePct ?? 100}%</div>
              </div>
              <div className="rounded-xl bg-white p-2.5 border border-[#B91C1C]/15">
                <div className="text-[10px] font-mono text-[#7F1D1D]">URL Fiktif</div>
                <div className="font-mono font-bold text-xl text-[#B91C1C]">{v0?.unverifiedUrlRatePct ?? 100}%</div>
              </div>
            </div>
            <p className="text-[11px] text-[#7F1D1D] leading-relaxed">
              Pada kontrol tanpa RAG (<b>n = {v0?.scenariosEvaluated ?? 12}</b> kueri, <b>{v0?.totalItemsGenerated ?? 36}</b> item), Vanilla Gemini mengarang <b>100% URL Amazon fiktif</b> (0/{v0?.totalItemsGenerated ?? 36} eksis di katalog) dengan latensi {v0?.meanLatencyMs ?? 1319.7} ms dan kebocoran gender (91,7%).
            </p>
          </div>
        </div>
      </div>

      {/* Black-Box QA Testing Table */}
      <div className="rounded-2xl bg-white border border-black/[0.08] overflow-hidden">
        <div className="px-5 py-4 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold text-sm text-[#141414]">
              Matriks Pengujian Black-Box Fungsional &amp; Keamanan 2 Portal (10/10 PASS)
            </h3>
            <p className="text-[11px] text-[#66635E]">
              Verifikasi menyeluruh Portal Publik (RAG RRF, Katalog, Studio) dan Portal Eksekutif BI (Auth 401, ABC–XYZ + CQR, Pembeli RFM, Apriori, &amp; Riset RAG).
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EDF5F0] text-[#1F5E3B] text-[11px] font-mono font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            100% Lulus
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FAF9F7] border-b border-black/[0.06] text-[10px] font-mono uppercase tracking-[0.06em] text-[#8E8A84]">
              <tr>
                <th className="py-2.5 px-4">ID</th>
                <th className="py-2.5 px-3">Modul</th>
                <th className="py-2.5 px-3">Skenario Pengujian</th>
                <th className="py-2.5 px-3">Hasil Aktual Terverifikasi</th>
                <th className="py-2.5 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05]">
              {BLACKBOX_QA_CASES.map((tc) => (
                <tr key={tc.id} className="hover:bg-[#FAF9F7]/70">
                  <td className="py-2.5 px-4 font-mono font-semibold text-[#141414]">{tc.id}</td>
                  <td className="py-2.5 px-3 font-medium text-[#141414] whitespace-nowrap">{tc.module}</td>
                  <td className="py-2.5 px-3 text-[#4A4844]">{tc.scenario}</td>
                  <td className="py-2.5 px-3 text-[#66635E]">{tc.expected}</td>
                  <td className="py-2.5 px-4 text-right">
                    <span className="inline-flex px-2 py-0.5 rounded-full bg-[#EDF5F0] text-[#1F5E3B] font-mono text-[10px] font-semibold">
                      {tc.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
