"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ClipboardCheck,
  Users,
  ShieldCheck,
  BarChart3,
  Upload,
  Download,
  FileText,
  Plus,
  Copy,
  Check,
  Database,
  Sparkles,
  Trash2,
  BookOpen,
  ArrowUpRight,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import {
  SUS_QUESTIONS,
  USABILITY_TASKS,
  SUS_CSV_TEMPLATE,
  computeSusScore,
  computeSusSummary,
  generateSusBab4Markdown,
  generateSusCsv,
  parseSusCsvImport,
  getSauroLewisGrade,
  getBangorAdjective,
  type SusResponseRecord,
} from "@/lib/sus-analytics";

type SusTab = "overview" | "items" | "responses" | "guide";

const LOCAL_MIRROR_KEY = "looku_sus_responses_v2";
const IMPORT_STORE_KEY = "looku_sus_imported_v2";

const SUPABASE_MIGRATION_SQL = `CREATE TABLE IF NOT EXISTS public.kuesioner_responses (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  respondent_name TEXT DEFAULT 'Anonim',
  respondent_role TEXT DEFAULT 'Pembeli / Konsumen Online',
  age_group TEXT DEFAULT '18-24',
  evaluation_phase TEXT DEFAULT 'after_redesign',
  sus_answers JSONB NOT NULL,
  sus_score NUMERIC(5,2),
  validation_answers JSONB NOT NULL,
  validation_avg NUMERIC(4,2),
  tasks_completed JSONB DEFAULT '[]'::jsonb,
  task_completion_sec INTEGER,
  feedback TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
ALTER TABLE public.kuesioner_responses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow kuesioner response inserts." ON public.kuesioner_responses FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow anonymous SUS research read." ON public.kuesioner_responses FOR SELECT USING (true);`;

function buildFormulaTestSimulation(): SusResponseRecord[] {
  const profiles: Array<{
    name: string;
    role: string;
    age: string;
    phase: "before_redesign" | "after_redesign";
    sus: number[];
    val: number[];
    sec: number;
    tasks: string[];
    fb: string;
  }> = [
    {
      name: "[Simulasi] Sebelum-01",
      role: "Pelaku Usaha / Seller Fashion",
      age: "25-34",
      phase: "before_redesign",
      sus: [3, 4, 3, 3, 3, 3, 3, 4, 3, 3],
      val: [3, 4, 3, 4],
      sec: 245,
      tasks: ["T1", "T2", "T5"],
      fb: "Tampilan lama cukup padat, butuh waktu mencari tombol filter.",
    },
    {
      name: "[Simulasi] Sebelum-02",
      role: "Pembeli / Konsumen Online",
      age: "18-24",
      phase: "before_redesign",
      sus: [3, 3, 3, 3, 4, 3, 3, 3, 3, 3],
      val: [3, 4, 3, 3],
      sec: 220,
      tasks: ["T1", "T2", "T3"],
      fb: "Kartu di studio terasa bertumpuk di awal.",
    },
    {
      name: "[Simulasi] Sebelum-03",
      role: "Mahasiswa",
      age: "18-24",
      phase: "before_redesign",
      sus: [4, 4, 3, 4, 3, 4, 3, 4, 3, 4],
      val: [2, 3, 3, 3],
      sec: 270,
      tasks: ["T1", "T5"],
      fb: "Floating chat menutupi filter bawah di layar laptop.",
    },
    {
      name: "[Simulasi] Sebelum-04",
      role: "Praktisi UI/UX & IT",
      age: "25-34",
      phase: "before_redesign",
      sus: [3, 4, 2, 3, 3, 3, 3, 4, 3, 3],
      val: [2, 4, 4, 3],
      sec: 235,
      tasks: ["T1", "T2", "T3", "T5"],
      fb: "Banyak badge teks menutupi foto produk.",
    },
    {
      name: "[Simulasi] Sesudah-01",
      role: "Pelaku Usaha / Seller Fashion",
      age: "25-34",
      phase: "after_redesign",
      sus: [5, 1, 5, 1, 5, 1, 5, 2, 5, 1],
      val: [5, 5, 5, 5],
      sec: 118,
      tasks: ["T1", "T2", "T3", "T4", "T5"],
      fb: "Bandingkan Baju A vs Celana B di /analytics sangat jelas strategi stoknya.",
    },
    {
      name: "[Simulasi] Sesudah-02",
      role: "Pelaku Usaha / Seller Fashion",
      age: "35-44",
      phase: "after_redesign",
      sus: [4, 2, 5, 2, 5, 1, 4, 2, 4, 2],
      val: [5, 4, 5, 4],
      sec: 132,
      tasks: ["T1", "T2", "T3", "T4", "T5"],
      fb: "Sangat terbantu melihat segmen umur pembeli kemeja vs t-shirt.",
    },
    {
      name: "[Simulasi] Sesudah-03",
      role: "Pembeli / Konsumen Online",
      age: "18-24",
      phase: "after_redesign",
      sus: [5, 2, 4, 1, 5, 2, 5, 1, 4, 1],
      val: [5, 5, 4, 5],
      sec: 105,
      tasks: ["T1", "T2", "T3", "T4", "T5"],
      fb: "Studio Flat-Lay bersih seperti Indyx, foto produk jelas tanpa teks menumpuk.",
    },
    {
      name: "[Simulasi] Sesudah-04",
      role: "Mahasiswa",
      age: "18-24",
      phase: "after_redesign",
      sus: [4, 2, 4, 2, 4, 2, 5, 2, 4, 2],
      val: [4, 5, 4, 4],
      sec: 124,
      tasks: ["T1", "T2", "T3", "T4", "T5"],
      fb: "Mudah dipelajari dalam 2 menit.",
    },
    {
      name: "[Simulasi] Sesudah-05",
      role: "Dosen / Penguji Akademik",
      age: "35-44",
      phase: "after_redesign",
      sus: [5, 2, 5, 1, 5, 2, 4, 2, 5, 2],
      val: [5, 4, 5, 5],
      sec: 140,
      tasks: ["T1", "T2", "T3", "T4", "T5"],
      fb: "Integrasi antar halaman Katalog, Studio, dan Analitik B2B rapi dan objektif.",
    },
    {
      name: "[Simulasi] Sesudah-06",
      role: "Praktisi UI/UX & IT",
      age: "25-34",
      phase: "after_redesign",
      sus: [5, 1, 5, 1, 4, 1, 5, 1, 5, 2],
      val: [5, 5, 5, 4],
      sec: 98,
      tasks: ["T1", "T2", "T3", "T4", "T5"],
      fb: "Kontras dan whitespace editorial terasa sangat lega.",
    },
    {
      name: "[Simulasi] Sesudah-07",
      role: "Pembeli / Konsumen Online",
      age: "25-34",
      phase: "after_redesign",
      sus: [4, 2, 4, 2, 4, 2, 4, 2, 4, 2],
      val: [4, 4, 4, 4],
      sec: 138,
      tasks: ["T1", "T2", "T3", "T5"],
      fb: "Panel B2B Bundle Intelligence di Studio langsung membantu cek kelayakan paket sebelum dirilis.",
    },
    {
      name: "[Simulasi] Sesudah-08",
      role: "Pelaku Usaha / Seller Fashion",
      age: "45-54",
      phase: "after_redesign",
      sus: [4, 2, 4, 2, 5, 2, 4, 2, 4, 2],
      val: [4, 4, 5, 5],
      sec: 155,
      tasks: ["T1", "T2", "T3", "T4", "T5"],
      fb: "Simulasi diskon terhadap margin laba sangat berguna untuk toko kami.",
    },
  ];

  return profiles.map((p, idx) => {
    const susMap: Record<number, number> = {};
    p.sus.forEach((v, i) => (susMap[i] = v));
    const valMap: Record<number, number> = {};
    p.val.forEach((v, i) => (valMap[i] = v));
    const susScore = computeSusScore(susMap);
    const valAvg = Number((p.val.reduce((a, b) => a + b, 0) / p.val.length).toFixed(2));
    return {
      id: `sim_${idx + 1}`,
      createdAt: new Date(Date.now() - (profiles.length - idx) * 600000).toISOString(),
      respondentName: p.name,
      respondentRole: p.role,
      ageGroup: p.age,
      evaluationPhase: p.phase,
      susAnswers: susMap,
      susScore,
      validationAnswers: valMap,
      validationAvg: valAvg,
      tasksCompleted: p.tasks,
      taskCompletionSec: p.sec,
      feedback: p.fb,
      source: "simulation_preview",
    };
  });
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

export default function SusEvaluationDashboard() {
  const [activeTab, setActiveTab] = useState<SusTab>("overview");
  const [loading, setLoading] = useState(true);
  const [serverRows, setServerRows] = useState<SusResponseRecord[]>([]);
  const [localMirrorRows, setLocalMirrorRows] = useState<SusResponseRecord[]>([]);
  const [importedRows, setImportedRows] = useState<SusResponseRecord[]>([]);
  const [simulationRows, setSimulationRows] = useState<SusResponseRecord[]>([]);
  const [storageInfo, setStorageInfo] = useState<{
    supabaseTableReady: boolean;
    localFileAvailable: boolean;
  }>({ supabaseTableReady: false, localFileAvailable: true });
  const [copiedSql, setCopiedSql] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadAllResponses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/kuesioner", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.ok) {
        setServerRows(Array.isArray(data.responses) ? data.responses : []);
        if (data.storage) {
          setStorageInfo({
            supabaseTableReady: Boolean(data.storage.supabaseTableReady),
            localFileAvailable: Boolean(data.storage.localFileAvailable),
          });
        }
      }
    } catch {
    } finally {
      try {
        const lm = localStorage.getItem(LOCAL_MIRROR_KEY);
        if (lm) setLocalMirrorRows(JSON.parse(lm));
        const im = localStorage.getItem(IMPORT_STORE_KEY);
        if (im) setImportedRows(JSON.parse(im));
      } catch {}
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllResponses();
  }, [loadAllResponses]);

  const mergedResponses = useMemo(() => {
    const map = new Map<string, SusResponseRecord>();
    for (const r of serverRows) map.set(r.id, r);
    for (const r of localMirrorRows) {
      if (!map.has(r.id)) map.set(r.id, r);
    }
    for (const r of importedRows) {
      if (!map.has(r.id)) map.set(r.id, r);
    }
    for (const r of simulationRows) {
      if (!map.has(r.id)) map.set(r.id, r);
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [serverRows, localMirrorRows, importedRows, simulationRows]);

  const summary = useMemo(() => computeSusSummary(mergedResponses), [mergedResponses]);
  const hasSimulationData = simulationRows.length > 0;

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_MIGRATION_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {}
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const parsed = parseSusCsvImport(text);
      if (parsed.length === 0) {
        setImportStatus("CSV tidak terbaca atau kolom Q1–Q10 (skala 1–5) belum sesuai template.");
      } else {
        const next = [...parsed, ...importedRows].slice(0, 500);
        setImportedRows(next);
        try {
          localStorage.setItem(IMPORT_STORE_KEY, JSON.stringify(next));
        } catch {}
        setImportStatus(`Berhasil mengimpor ${parsed.length} responden dari ${file.name}.`);
        setActiveTab("overview");
      }
      if (fileInputRef.current) fileInputRef.current.value = "";
    };
    reader.readAsText(file);
  };

  const handleClearImported = () => {
    setImportedRows([]);
    setLocalMirrorRows([]);
    setSimulationRows([]);
    try {
      localStorage.removeItem(IMPORT_STORE_KEY);
      localStorage.removeItem(LOCAL_MIRROR_KEY);
    } catch {}
    setImportStatus("Data impor/lokal browser dibersihkan.");
  };

  const susStats = summary.susStats;
  const sampleProgressPct = Math.min(100, Math.round((summary.totalResponses / summary.targetMinimumN) * 100));

  // Best & weakest SUS items (for UI improvement recommendations)
  const rankedItems = useMemo(() => {
    if (summary.totalResponses === 0) return { strengths: [], weaknesses: [] };
    const sorted = [...summary.itemBreakdown].sort((a, b) => b.meanContribution - a.meanContribution);
    return {
      strengths: sorted.slice(0, 2),
      weaknesses: sorted.slice(-2).reverse(),
    };
  }, [summary]);

  return (
    <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-8 sm:py-10 space-y-8">
      {/* ================================================================ */}
      {/* 1. HEADER & ACTION TOOLBAR                                       */}
      {/* ================================================================ */}
      <header className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-black/[0.08] pb-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
              Divisi Evaluasi Usability — Anggota 3 (Fauzan Nur Hidayat · 41823010032) · System Usability Scale &amp; ISO 9241-11
            </p>
            <h1 className="font-semibold tracking-tight text-3xl sm:text-4xl text-[#141414] leading-tight">
              Dashboard Rekap &amp; Analisis Kepuasan Pengguna (SUS)
            </h1>
            <p className="text-sm text-[#66635E] leading-relaxed">
              Pusat pengumpulan responden, perhitungan otomatis skor SUS (Brooke, 1996), Sauro–Lewis Grade, Reliabilitas Cronbach&apos;s Alpha, Uji Beda Pra vs Pasca Redesign, dan ekspor laporan Bab 4.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/kuesioner"
              className="h-9 px-4 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Isi Kuesioner</span>
            </Link>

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
              className="h-9 px-3.5 rounded-lg border border-black/15 bg-white hover:border-black/40 text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import CSV</span>
            </button>

            <button
              type="button"
              disabled={mergedResponses.length === 0}
              onClick={() =>
                downloadTextFile("looku_sus_responden.csv", generateSusCsv(mergedResponses), "text/csv;charset=utf-8")
              }
              className="h-9 px-3.5 rounded-lg border border-black/15 bg-white hover:border-black/40 disabled:opacity-40 text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>

            <button
              type="button"
              disabled={mergedResponses.length === 0}
              onClick={() => downloadTextFile("BAB4_HASIL_SUS_LOOKU.md", generateSusBab4Markdown(summary), "text/markdown;charset=utf-8")}
              className="h-9 px-3.5 rounded-lg border border-black/15 bg-[#FAF9F7] hover:border-black/40 disabled:opacity-40 text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-[#B85D3B]" />
              <span>Laporan Bab 4 (.md)</span>
            </button>
          </div>
        </div>

        {/* Simulation Mode Active Warning */}
        {hasSimulationData && (
          <div className="rounded-xl bg-[#FAF4EE] border border-[#E5C5B2] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5 text-[#7D361C]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  Mode Simulasi Uji Rumus Aktif ({simulationRows.length} sampel contoh di memori browser)
                </p>
                <p className="opacity-85">
                  Angka di bawah menyertakan data contoh agar tim bisa memverifikasi rumus statistik SUS, Cronbach&apos;s Alpha, &amp; uji t-test sebelum 30 responden nyata mengisi kuesioner.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSimulationRows([])}
              className="shrink-0 h-8 px-3 rounded-lg bg-[#141414] text-white text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Matikan Simulasi</span>
            </button>
          </div>
        )}

        {/* Supabase Table Notice if not yet created */}
        {!loading && !storageInfo.supabaseTableReady && (
          <div className="rounded-xl bg-[#FAF9F7] border border-black/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5 text-[#4A4844]">
              <Database className="w-4 h-4 text-[#B85D3B] shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-[#141414]">
                  Tabel Supabase <code className="font-mono text-[11px]">public.kuesioner_responses</code> belum diaktifkan di cloud
                </p>
                <p className="text-[11px] text-[#66635E]">
                  Agar kuesioner dari 30+ HP responden otomatis tersinkron ke cloud, jalankan SQL tabel SUS 1× di Supabase SQL Editor.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopySql}
              className="shrink-0 h-8 px-3 rounded-lg border border-black/15 bg-white hover:border-black/40 text-[11px] font-medium text-[#141414] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedSql ? <Check className="w-3.5 h-3.5 text-[#1F5E3B]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedSql ? "SQL Disalin!" : "Salin SQL Supabase"}</span>
            </button>
          </div>
        )}

        {importStatus && (
          <div className="rounded-xl bg-[#EDF5F0] border border-[#BFE0CB] px-4 py-2.5 text-xs text-[#1F5E3B] flex items-center justify-between">
            <span>{importStatus}</span>
            <button type="button" onClick={() => setImportStatus(null)} className="underline text-[11px] cursor-pointer">
              Tutup
            </button>
          </div>
        )}

        {/* 4 Executive KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 space-y-2">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#8E8A84]">
              <span>Responden Terkumpul</span>
              <Users className="w-4 h-4 text-[#141414]" />
            </div>
            <p className="font-semibold tracking-tight text-2xl sm:text-[26px] text-[#141414]">
              {summary.totalResponses} / {summary.targetMinimumN}
            </p>
            <div className="h-1.5 rounded-full bg-black/10 overflow-hidden">
              <div className="h-full bg-[#141414]" style={{ width: `${sampleProgressPct}%` }} />
            </div>
            <p className="text-[11px] text-[#66635E]">
              {summary.totalResponses >= summary.targetMinimumN
                ? "Target minimal sampel skripsi (n ≥ 30) terpenuhi"
                : `Kurang ${summary.targetMinimumN - summary.totalResponses} responden lagi menuju n=30`}
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#8E8A84]">
              <span>Skor SUS Rata-rata</span>
              <ClipboardCheck className="w-4 h-4 text-[#B85D3B]" />
            </div>
            <p className="font-semibold tracking-tight text-2xl sm:text-[26px] text-[#141414]">
              {summary.totalResponses > 0 ? `${susStats.mean} / 100` : "— / 100"}
            </p>
            <p className="text-xs text-[#66635E]">
              {summary.totalResponses > 0
                ? `Grade ${susStats.curvedGrade} · ${susStats.adjective} (${susStats.acceptability})`
                : "Belum ada responden (standar industri ≥ 68,0)"}
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#8E8A84]">
              <span>Reliabilitas (Cronbach α)</span>
              <ShieldCheck className="w-4 h-4 text-[#141414]" />
            </div>
            <p className="font-semibold tracking-tight text-2xl sm:text-[26px] text-[#141414]">
              {summary.cronbachAlpha !== null ? `α = ${summary.cronbachAlpha}` : "α = —"}
            </p>
            <p className="text-[11px] text-[#66635E]">{summary.cronbachInterpretation}</p>
          </div>

          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#8E8A84]">
              <span>Task Success &amp; Kepuasan</span>
              <BarChart3 className="w-4 h-4 text-[#B85D3B]" />
            </div>
            <p className="font-semibold tracking-tight text-2xl sm:text-[26px] text-[#141414]">
              {summary.totalResponses > 0
                ? `${summary.taskUsability.avgCompletionRatePct}% · ${summary.validationStats.overallMean}/5`
                : "—% · —/5"}
            </p>
            <p className="text-[11px] text-[#66635E]">
              {summary.taskUsability.avgCompletionSec !== null
                ? `Rata durasi uji ${summary.taskUsability.avgCompletionSec} detik`
                : "Efektivitas ISO 9241-11 & Validasi B2B"}
            </p>
          </div>
        </div>
      </header>

      {/* ================================================================ */}
      {/* 2. NAVIGATION TABS                                               */}
      {/* ================================================================ */}
      <div className="border-b border-black/[0.08] flex items-center gap-6 overflow-x-auto no-scrollbar">
        {[
          { id: "overview" as const, label: "Ringkasan & Skor SUS", icon: BarChart3 },
          { id: "items" as const, label: "Analisis Butir Q1–Q10 & Tugas", icon: ClipboardCheck },
          { id: "responses" as const, label: `Data Responden (${summary.totalResponses})`, icon: Users },
          { id: "guide" as const, label: "Daftar Tugas & Metodologi Anggota 3", icon: BookOpen },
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

      {/* Empty State Quick Action Banner when n=0 */}
      {summary.totalResponses === 0 && activeTab !== "guide" && (
        <div className="rounded-2xl bg-white border border-black/[0.08] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#B85D3B]">
              Belum Ada Data Responden Nyata
            </p>
            <h2 className="font-semibold tracking-tight text-2xl text-[#141414]">
              Mulai Kumpulkan Responden atau Uji Perhitungan Rumus SUS
            </h2>
            <p className="text-xs text-[#66635E] leading-relaxed">
              Bagikan halaman <code className="font-mono">/kuesioner</code> ke minimal 30 responden (atau impor CSV dari Google Form). Untuk melihat tampilan grafik dan uji rumus statistik terlebih dahulu, Anda dapat mengaktifkan Mode Simulasi Uji Rumus sementara.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              href="/kuesioner"
              className="h-9 px-4 rounded-lg bg-[#141414] text-white text-xs font-medium inline-flex items-center gap-1.5"
            >
              <span>Isi Kuesioner Pertama</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => setSimulationRows(buildFormulaTestSimulation())}
              className="h-9 px-4 rounded-lg border border-black/15 bg-[#FAF9F7] hover:border-black/40 text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#B85D3B]" />
              <span>Uji Rumus dengan 12 Sampel Simulasi</span>
            </button>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 1: OVERVIEW, SUS GAUGE, BEFORE/AFTER & DEMOGRAPHICS          */}
      {/* ================================================================ */}
      {activeTab === "overview" && (
        <section className="space-y-6">
          {/* SUS Benchmark Scale Gauge */}
          <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                  Bangor, Kortum &amp; Miller (2009) · Sauro &amp; Lewis (2016) Curved Grading Scale
                </p>
                <h2 className="font-semibold tracking-tight text-xl text-[#141414]">
                  Posisi Skor SUS terhadap Benchmark Industri (68,0)
                </h2>
              </div>
              {summary.totalResponses > 0 && (
                <span
                  className={`text-xs font-mono px-3 py-1 rounded-full border ${
                    susStats.aboveIndustryBenchmark
                      ? "bg-[#EDF5F0] text-[#1F5E3B] border-[#BFE0CB]"
                      : "bg-[#FDF0EC] text-[#9A4929] border-[#E5C5B2]"
                  }`}
                >
                  {susStats.aboveIndustryBenchmark
                    ? `Unggul +${(susStats.mean - 68).toFixed(1)} di atas standar (68,0)`
                    : `${(susStats.mean - 68).toFixed(1)} di bawah standar (68,0)`}
                </span>
              )}
            </div>

            {/* Scale Bar 0-100 */}
            <div className="relative pt-8 pb-4">
              {summary.totalResponses > 0 && (
                <div
                  className="absolute top-0 -translate-x-1/2 flex flex-col items-center"
                  style={{ left: `${Math.max(4, Math.min(96, susStats.mean))}%` }}
                >
                  <span className="px-2 py-0.5 rounded bg-[#141414] text-white font-mono text-[11px] font-semibold whitespace-nowrap">
                    Skor: {susStats.mean} ({susStats.curvedGrade})
                  </span>
                  <span className="w-0.5 h-3 bg-[#141414]" />
                </div>
              )}

              <div className="h-5 rounded-full overflow-hidden flex border border-black/10 text-[11px] font-mono">
                <div className="bg-[#FDF0EC] text-[#9A4929] flex items-center justify-center" style={{ width: "50%" }}>
                  Not Acceptable (0–49)
                </div>
                <div className="bg-[#FAF4EE] text-[#9A4929] flex items-center justify-center border-l border-white" style={{ width: "18%" }}>
                  Marginal (50–67)
                </div>
                <div className="bg-[#EDF5F0] text-[#1F5E3B] flex items-center justify-center border-l border-white" style={{ width: "17%" }}>
                  Good (68–84)
                </div>
                <div className="bg-[#141414] text-white flex items-center justify-center border-l border-white" style={{ width: "15%" }}>
                  Excellent (85+)
                </div>
              </div>

              <div className="flex justify-between text-[10px] font-mono text-[#8E8A84] mt-1.5">
                <span>0</span>
                <span>50</span>
                <span className="text-[#141414] font-semibold">68 (Benchmark Industri)</span>
                <span>85</span>
                <span>100</span>
              </div>
            </div>

            {summary.totalResponses > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-black/[0.06] text-xs">
                <div>
                  <span className="text-[#8E8A84] text-[10px] uppercase block">Mean ± SD</span>
                  <span className="font-mono font-semibold">{susStats.mean} ± {susStats.sd}</span>
                </div>
                <div>
                  <span className="text-[#8E8A84] text-[10px] uppercase block">Median</span>
                  <span className="font-mono font-semibold">{susStats.median}</span>
                </div>
                <div>
                  <span className="text-[#8E8A84] text-[10px] uppercase block">95% Conf. Interval</span>
                  <span className="font-mono font-semibold">± {susStats.ci95Half}</span>
                </div>
                <div>
                  <span className="text-[#8E8A84] text-[10px] uppercase block">Rentang (Min–Max)</span>
                  <span className="font-mono font-semibold">{susStats.min} – {susStats.max}</span>
                </div>
                <div>
                  <span className="text-[#8E8A84] text-[10px] uppercase block">Adjective Rating</span>
                  <span className="font-semibold text-[#B85D3B]">{susStats.adjective}</span>
                </div>
              </div>
            )}
          </div>

          {/* Before vs After Redesign + Grade Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Before vs After Redesign Experiment Card */}
            <div className="lg:col-span-7 rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 sm:p-6 space-y-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                  Kolaborasi Pengujian Anggota 2 (UI/UX) × Anggota 3 (SUS)
                </p>
                <h3 className="font-semibold tracking-tight text-xl text-[#141414]">
                  Perbandingan Skor SUS: Pra-Redesign vs Pasca-Redesign UI/UX
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-white border border-black/[0.07] p-4">
                  <span className="text-[10px] font-mono uppercase text-[#8E8A84] block">Versi Lama (Before)</span>
                  <span className="font-semibold tracking-tight text-2xl text-[#141414] block mt-1">
                    {summary.byPhase.beforeMean !== null ? summary.byPhase.beforeMean : "—"}
                  </span>
                  <span className="text-[11px] text-[#66635E]">n = {summary.byPhase.beforeCount} responden</span>
                </div>
                <div className="rounded-xl bg-white border border-black/[0.07] p-4">
                  <span className="text-[10px] font-mono uppercase text-[#B85D3B] block">Versi Baru (After)</span>
                  <span className="font-semibold tracking-tight text-2xl text-[#141414] block mt-1">
                    {summary.byPhase.afterMean !== null ? summary.byPhase.afterMean : "—"}
                  </span>
                  <span className="text-[11px] text-[#66635E]">n = {summary.byPhase.afterCount} responden</span>
                </div>
                <div className="rounded-xl bg-[#141414] text-white p-4">
                  <span className="text-[10px] font-mono uppercase text-[#E6B39A] block">Selisih &amp; Effect Size</span>
                  <span className="font-semibold tracking-tight text-2xl block mt-1">
                    {summary.byPhase.deltaPoints !== null
                      ? `${summary.byPhase.deltaPoints >= 0 ? "+" : ""}${summary.byPhase.deltaPoints} poin`
                      : "—"}
                  </span>
                  <span className="text-[11px] text-white/75 font-mono">
                    t = {summary.byPhase.welchT ?? "—"} · d = {summary.byPhase.cohenD ?? "—"}
                  </span>
                </div>
              </div>

              <p className="text-xs text-[#66635E] leading-relaxed">
                Untuk uji signifikansi di Bab 4, kumpulkan responden pada kedua versi sistem (`before_redesign` vs `after_redesign`). Nilai <strong>Cohen&apos;s d ≥ 0,80</strong> dan <strong>Welch |t| &gt; 2,0</strong> menunjukkan peningkatan kebergunaan yang besar dan signifikan secara statistik akibat perbaikan desain Anggota 2.{" "}
                <Link href="/ux" className="font-medium text-[#141414] underline underline-offset-4 hover:text-[#B85D3B]">
                  Lihat Studi Kasus Redesign &amp; Heuristik Anggota 2 →
                </Link>
              </p>
            </div>

            {/* Grade Distribution A-F */}
            <div className="lg:col-span-5 rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                  Sebaran Nilai Responden
                </p>
                <h3 className="font-semibold tracking-tight text-xl text-[#141414]">Distribusi Grade SUS (A–F)</h3>
              </div>
              <div className="space-y-3">
                {summary.gradeDistribution.map((g) => (
                  <div key={g.grade} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <span className="col-span-2 font-mono font-semibold text-[#141414]">Grade {g.grade}</span>
                    <div className="col-span-7 h-2.5 rounded-full bg-[#F2F0EC] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#141414]"
                        style={{ width: `${Math.max(g.count > 0 ? 4 : 0, g.pct)}%` }}
                      />
                    </div>
                    <span className="col-span-3 text-right font-mono text-[#66635E]">
                      {g.count} ({g.pct}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Breakdown by Role & Age Group */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-3">
              <h3 className="font-semibold tracking-tight text-lg text-[#141414]">Skor SUS Berdasarkan Peran Responden</h3>
              {summary.byRole.length === 0 ? (
                <p className="text-xs text-[#8E8A84]">Belum ada data responden.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-black/10 text-[10px] uppercase text-[#8E8A84]">
                      <th className="py-2">Peran</th>
                      <th className="py-2 text-right">n</th>
                      <th className="py-2 text-right">Rata SUS</th>
                      <th className="py-2 text-right">Validasi B2B</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {summary.byRole.map((r) => (
                      <tr key={r.role}>
                        <td className="py-2.5 text-[#141414] font-medium">{r.role}</td>
                        <td className="py-2.5 text-right font-mono">{r.count}</td>
                        <td className="py-2.5 text-right font-mono font-semibold">{r.meanSus}</td>
                        <td className="py-2.5 text-right font-mono text-[#66635E]">{r.meanVal}/5</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-3">
              <h3 className="font-semibold tracking-tight text-lg text-[#141414]">Skor SUS Berdasarkan Rentang Usia</h3>
              {summary.byAgeGroup.length === 0 ? (
                <p className="text-xs text-[#8E8A84]">Belum ada data responden.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-black/10 text-[10px] uppercase text-[#8E8A84]">
                      <th className="py-2">Usia</th>
                      <th className="py-2 text-right">n</th>
                      <th className="py-2 text-right">Rata SUS</th>
                      <th className="py-2 text-right">Validasi B2B</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {summary.byAgeGroup.map((a) => (
                      <tr key={a.ageGroup}>
                        <td className="py-2.5 text-[#141414] font-medium">{a.ageGroup} tahun</td>
                        <td className="py-2.5 text-right font-mono">{a.count}</td>
                        <td className="py-2.5 text-right font-mono font-semibold">{a.meanSus}</td>
                        <td className="py-2.5 text-right font-mono text-[#66635E]">{a.meanVal}/5</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ================================================================ */}
      {/* TAB 2: PER-ITEM Q1..Q10, VALIDATION DIMENSIONS & ISO TASKS       */}
      {/* ================================================================ */}
      {activeTab === "items" && (
        <section className="space-y-6">
          {/* Auto Strength & Weakness Highlights */}
          {summary.totalResponses > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#EDF5F0] border border-[#BFE0CB] p-5 space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#1F5E3B]">
                  Kekuatan Tertinggi Antarmuka
                </p>
                {rankedItems.strengths.map((it) => (
                  <div key={it.code} className="text-xs text-[#141414] flex justify-between gap-2">
                    <span>
                      <strong>{it.code}</strong> ({it.dimension})
                    </span>
                    <span className="font-mono font-semibold text-[#1F5E3B]">
                      {it.meanContribution}/4 ({it.normalizedScore100}%)
                    </span>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl bg-[#FDF0EC] border border-[#E5C5B2] p-5 space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9A4929]">
                  Temuan Perbaikan Prioritas (Skor Terendah)
                </p>
                {rankedItems.weaknesses.map((it) => (
                  <div key={it.code} className="text-xs text-[#141414] flex justify-between gap-2">
                    <span>
                      <strong>{it.code}</strong> ({it.dimension})
                    </span>
                    <span className="font-mono font-semibold text-[#9A4929]">
                      {it.meanContribution}/4 ({it.normalizedScore100}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Q1-Q10 Table */}
          <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                Diagnostik per Butir Instrumen SUS (Brooke, 1996)
              </p>
              <h2 className="font-semibold tracking-tight text-xl text-[#141414]">
                Analisis 10 Butir Pertanyaan SUS (Q1–Q10)
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-black/10 text-[10px] uppercase tracking-wider text-[#8E8A84]">
                    <th className="py-2.5 pr-2">Kode</th>
                    <th className="py-2.5 px-2">Polaritas</th>
                    <th className="py-2.5 px-2">Pernyataan &amp; Dimensi</th>
                    <th className="py-2.5 px-2 text-right">Mentah (1–5)</th>
                    <th className="py-2.5 px-2 text-right">Kontribusi (0–4)</th>
                    <th className="py-2.5 pl-2 text-right">Indeks (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06]">
                  {summary.itemBreakdown.map((it) => (
                    <tr key={it.code} className="hover:bg-[#FAF9F7]/70">
                      <td className="py-3 pr-2 font-mono font-semibold text-[#141414]">{it.code}</td>
                      <td className="py-3 px-2 whitespace-nowrap">
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                            it.polarity === "positive"
                              ? "bg-[#EDF5F0] text-[#1F5E3B]"
                              : "bg-[#FAF4EE] text-[#9A4929]"
                          }`}
                        >
                          {it.polarity === "positive" ? "Positif (x−1)" : "Negatif (5−x)"}
                        </span>
                      </td>
                      <td className="py-3 px-2 max-w-md">
                        <p className="font-medium text-[#141414]">{it.dimension}</p>
                        <p className="text-[11px] text-[#66635E]">{it.text}</p>
                      </td>
                      <td className="py-3 px-2 text-right font-mono">{it.meanRaw}</td>
                      <td className="py-3 px-2 text-right font-mono font-semibold text-[#141414]">
                        {it.meanContribution}
                      </td>
                      <td className="py-3 pl-2 text-right font-mono">{it.normalizedScore100}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* V1-V4 Validation & T1-T5 Task Completion */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                  Kepuasan Fitur Spesifik B2B &amp; AI
                </p>
                <h3 className="font-semibold tracking-tight text-lg text-[#141414]">Validasi 4 Dimensi Sistem (V1–V4)</h3>
              </div>
              <div className="space-y-3">
                {summary.validationStats.byDimension.map((d) => (
                  <div key={d.code} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[#141414]">
                        {d.code} · {d.label}
                      </span>
                      <span className="font-mono text-[#66635E]">
                        {d.mean}/5 ({d.topTwoBoxPct}% Setuju+)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F2F0EC] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#B85D3B]"
                        style={{ width: `${(d.mean / 5) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 space-y-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                  ISO 9241-11 Effectiveness &amp; Efficiency
                </p>
                <h3 className="font-semibold tracking-tight text-lg text-[#141414]">Tingkat Keberhasilan 5 Tugas Uji (T1–T5)</h3>
              </div>
              <div className="space-y-3">
                {summary.taskUsability.perTaskSuccessPct.map((t) => (
                  <div key={t.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[#141414]">
                        {t.id} · {t.title}
                      </span>
                      <span className="font-mono text-[#66635E]">
                        {t.successPct}% ({t.completedCount} resp)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F2F0EC] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#141414]"
                        style={{ width: `${t.successPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================ */}
      {/* TAB 3: RESPONDENT LOG & CSV IMPORT/EXPORT                        */}
      {/* ================================================================ */}
      {activeTab === "responses" && (
        <section className="space-y-5">
          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-semibold tracking-tight text-xl text-[#141414]">Kelola Data Responden &amp; Impor CSV</h2>
              <p className="text-xs text-[#66635E]">
                Unduh template CSV jika ingin mengunggah rekap dari Google Form / Excel, atau aktifkan simulasi rumus sementara untuk pratinjau.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadTextFile("template_kuesioner_sus_looku.csv", SUS_CSV_TEMPLATE, "text/csv;charset=utf-8")
                }
                className="h-8 px-3 rounded-lg bg-white border border-black/15 hover:border-black/40 text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Template CSV</span>
              </button>

              {!hasSimulationData && (
                <button
                  type="button"
                  onClick={() => setSimulationRows(buildFormulaTestSimulation())}
                  className="h-8 px-3 rounded-lg bg-white border border-black/15 hover:border-black/40 text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#B85D3B]" />
                  <span>Uji Rumus (12 Simulasi)</span>
                </button>
              )}

              {(importedRows.length > 0 || localMirrorRows.length > 0 || hasSimulationData) && (
                <button
                  type="button"
                  onClick={handleClearImported}
                  className="h-8 px-3 rounded-lg bg-white border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Bersihkan Data Lokal/Simulasi</span>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-black/[0.08] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-black/[0.08] bg-[#FAF9F7] text-[10px] uppercase tracking-wider text-[#8E8A84]">
                    <th className="py-3 pl-5 pr-3">Responden</th>
                    <th className="py-3 px-2">Peran &amp; Usia</th>
                    <th className="py-3 px-2">Versi</th>
                    <th className="py-3 px-2 text-right">Skor SUS</th>
                    <th className="py-3 px-2">Grade / Kategori</th>
                    <th className="py-3 px-2 text-right">Validasi</th>
                    <th className="py-3 pl-2 pr-5">Masukan / Sumber</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06]">
                  {mergedResponses.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-[#8E8A84]">
                        Belum ada data responden. Isi di <Link href="/kuesioner" className="underline text-[#141414]">/kuesioner</Link> atau impor CSV.
                      </td>
                    </tr>
                  ) : (
                    mergedResponses.map((r) => (
                      <tr key={r.id} className="hover:bg-[#FAF9F7]/60">
                        <td className="py-3 pl-5 pr-3 font-medium text-[#141414] whitespace-nowrap">
                          {r.respondentName}
                        </td>
                        <td className="py-3 px-2 text-[#66635E]">
                          <div>{r.respondentRole}</div>
                          <div className="text-[10px] font-mono">{r.ageGroup} thn</div>
                        </td>
                        <td className="py-3 px-2 whitespace-nowrap">
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                              r.evaluationPhase === "after_redesign"
                                ? "bg-[#EDF5F0] text-[#1F5E3B]"
                                : "bg-[#FAF4EE] text-[#9A4929]"
                            }`}
                          >
                            {r.evaluationPhase === "after_redesign" ? "After Redesign" : "Before Redesign"}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-right font-mono font-semibold text-[#141414]">
                          {r.susScore}
                        </td>
                        <td className="py-3 px-2 whitespace-nowrap">
                          <span className="font-mono font-semibold mr-1.5">{getSauroLewisGrade(r.susScore)}</span>
                          <span className="text-[11px] text-[#66635E]">({getBangorAdjective(r.susScore)})</span>
                        </td>
                        <td className="py-3 px-2 text-right font-mono">{r.validationAvg}/5</td>
                        <td className="py-3 pl-2 pr-5 max-w-xs">
                          <p className="text-[#4A4844] truncate">{r.feedback || "—"}</p>
                          <p className="text-[10px] font-mono text-[#8E8A84]">{r.source}</p>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================ */}
      {/* TAB 4: PANDUAN LENGKAP TUGAS ANGGOTA 2 (CAPSTONE -> TA)          */}
      {/* ================================================================ */}
      {activeTab === "guide" && (
        <section className="space-y-6">
          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-6 space-y-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#B85D3B]">
              Blueprint Akademik Anggota 3 · Target Nilai A di Sidang
            </p>
            <h2 className="font-semibold tracking-tight text-2xl text-[#141414]">
              Rincian Tugas Lengkap Anggota 3: Penilaian Kepuasan &amp; Usability Pengguna (SUS)
            </h2>
            <p className="text-sm text-[#66635E] leading-relaxed">
              Agar peran Anggota 3 berbobot setara dengan UI/UX (Anggota 2) dan ML Prediksi Penjualan (Anggota 1), pekerjaan tidak boleh hanya meminta 1 angka skor — melainkan mengikuti standar evaluasi{" "}
              <strong>ISO 9241-11 (Effectiveness, Efficiency, Satisfaction)</strong> dan{" "}
              <strong>System Usability Scale (Brooke, 1996; Bangor et al., 2009; Sauro &amp; Lewis, 2016)</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[
              {
                step: "01",
                title: "Menyusun Instrumen & 5 Skenario Tugas Uji",
                bullets: [
                  "Gunakan 10 butir baku SUS (Q1–Q10) dengan skala Likert 1–5 (ganjil positif, genap negatif).",
                  "Tambahkan 4 butir validasi spesifik B2B & AI Look.u (V1–V4) di halaman /kuesioner.",
                  "Siapkan 5 Skenario Uji Tugas nyata (T1–T5) agar responden wajib mencoba Katalog, Studio, AI Assistant, dan Dashboard /analytics sebelum menilai.",
                ],
              },
              {
                step: "02",
                title: "Pengumpulan Data Sampel Nyata (n ≥ 30–50)",
                bullets: [
                  "Targetkan minimal 30 responden nyata (aturan statistik sampel besar agar distribusi mendekati normal).",
                  "Komposisi ideal: Seller/Pemilik Brand Fashion, Pembeli Online, Mahasiswa/Dosen, & Praktisi UI/UX.",
                  "Jika memungkinkan, uji 2 fase: versi lama (Before Redesign) vs versi baru (After Redesign) untuk membuktikan dampak kerja Anggota 2.",
                ],
              },
              {
                step: "03",
                title: "Uji Reliabilitas & Pengolahan Statistik Baku",
                bullets: [
                  "Hitung skor SUS tiap responden: ((Σ ganjil − 1) + (5 − Σ genap)) × 2,5 (sudah otomatis di /sus).",
                  "Hitung Cronbach's Alpha (target α ≥ 0,70) untuk membuktikan kuesioner konsisten & sah secara ilmiah.",
                  "Evaluasi posisi skor terhadap Benchmark Industri (68,0), Sauro–Lewis Grade (A+..F), & Bangor Adjective.",
                ],
              },
              {
                step: "04",
                title: "Diagnostik Butir, Uji Beda & Penulisan Bab 4–5",
                bullets: [
                  "Identifikasi 2 butir SUS dengan skor terendah sebagai rekomendasi iterasi UI/UX bagi tim.",
                  "Bila ada data Before vs After, laporkan kenaikan skor (Δ), Welch t-test, & Cohen's d Effect Size.",
                  "Klik tombol 'Laporan Bab 4 (.md)' di atas untuk langsung mengunduh seluruh tabel statistik siap salin ke naskah skripsi.",
                ],
              },
            ].map((card) => (
              <div key={card.step} className="rounded-2xl bg-white border border-black/[0.08] p-5 space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-[#141414] text-white font-mono text-xs flex items-center justify-center">
                    {card.step}
                  </span>
                  <h3 className="font-semibold tracking-tight text-lg text-[#141414]">{card.title}</h3>
                </div>
                <ul className="space-y-2">
                  {card.bullets.map((b, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-[#4A4844] leading-relaxed">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#B85D3B] shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
