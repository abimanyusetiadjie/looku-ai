"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  CheckCircle2,
  ChevronRight,
  ArrowLeft,
  Send,
  AlertCircle,
  BarChart3,
  Clock,
  ExternalLink,
  ClipboardCheck,
} from "lucide-react";
import {
  SUS_QUESTIONS,
  VALIDATION_QUESTIONS,
  USABILITY_TASKS,
  RESPONDENT_ROLES,
  AGE_GROUPS,
  type EvaluationPhase,
  type SusResponseRecord,
} from "@/lib/sus-analytics";

type StepKey = "intro" | "profile" | "sus" | "validation" | "done";

const LIKERT_LABELS = [
  "Sangat Tidak Setuju",
  "Tidak Setuju",
  "Netral",
  "Setuju",
  "Sangat Setuju",
];

export default function KuesionerPage() {
  const [step, setStep] = useState<StepKey>("intro");

  // Step 2: Profil & Task Metrics
  const [respondentName, setRespondentName] = useState("");
  const [respondentRole, setRespondentRole] = useState<string>(RESPONDENT_ROLES[0]);
  const [ageGroup, setAgeGroup] = useState<string>("25-34");
  const [evaluationPhase, setEvaluationPhase] = useState<EvaluationPhase>("after_redesign");
  const [tasksCompleted, setTasksCompleted] = useState<string[]>(["T1", "T2", "T3", "T4", "T5"]);
  const [taskSecondsInput, setTaskSecondsInput] = useState<string>("150");

  // Step 3 & 4: SUS (10) & Validation (4)
  const [susAnswers, setSusAnswers] = useState<Record<number, number>>({});
  const [valAnswers, setValAnswers] = useState<Record<number, number>>({});
  const [feedback, setFeedback] = useState("");

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [resultData, setResultData] = useState<{
    susScore: number;
    grade: string;
    adjective: string;
    acceptability: string;
    validationAvg: number;
    persisted: boolean;
  } | null>(null);

  const isSusComplete = Object.keys(susAnswers).length === SUS_QUESTIONS.length;
  const isValComplete = Object.keys(valAnswers).length === VALIDATION_QUESTIONS.length;

  const toggleTask = (taskId: string) => {
    setTasksCompleted((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const handleSubmit = async () => {
    if (!isSusComplete || !isValComplete || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);

    const parsedSec = Number(taskSecondsInput);
    const taskCompletionSec =
      Number.isFinite(parsedSec) && parsedSec >= 5 && parsedSec <= 3600
        ? Math.round(parsedSec)
        : null;

    try {
      const res = await fetch("/api/kuesioner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          respondentName: respondentName.trim() || "Anonim",
          respondentRole,
          ageGroup,
          evaluationPhase,
          tasksCompleted,
          taskCompletionSec,
          sus: susAnswers,
          validation: valAnswers,
          feedback,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setSubmitError(data.error || "Gagal mengirim kuesioner. Silakan coba lagi.");
        setIsSubmitting(false);
        return;
      }

      setResultData({
        susScore: data.susScore,
        grade: data.grade || "-",
        adjective: data.adjective || "-",
        acceptability: data.acceptability || "-",
        validationAvg: data.validationAvg,
        persisted: Boolean(data.persisted),
      });

      // Mirror submitted record locally so Anggota 3 never loses data even offline/serverless
      try {
        const rec: SusResponseRecord | undefined = data.record;
        if (rec) {
          const rawPrev = localStorage.getItem("looku_sus_responses_v2");
          const prevList: SusResponseRecord[] = rawPrev ? JSON.parse(rawPrev) : [];
          const nextList = [rec, ...prevList.filter((x) => x.id !== rec.id)].slice(0, 200);
          localStorage.setItem("looku_sus_responses_v2", JSON.stringify(nextList));
        }
      } catch {}

      setStep("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError("Koneksi terputus saat mengirim tanggapan. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepIndex =
    step === "intro" ? 1 : step === "profile" ? 2 : step === "sus" ? 3 : step === "validation" ? 4 : 5;

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#141414]">
      <Navbar />

      <main className="flex-1 w-full max-w-3xl mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-8">
        {/* Top Progress & Researcher Link */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] pb-4">
          <div className="space-y-1">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
              Evaluasi Usability — Anggota 3 (Fauzan Nur Hidayat) · Langkah {stepIndex} dari 5
            </p>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  className={`h-1.5 rounded-full transition-all ${
                    n <= stepIndex ? "w-8 bg-[#141414]" : "w-4 bg-black/10"
                  }`}
                />
              ))}
            </div>
          </div>

          <Link
            href="/sus"
            className="h-9 px-3.5 rounded-lg border border-black/12 bg-[#FAF9F7] hover:border-black/40 text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 transition-colors"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#B85D3B]" />
            <span>Dashboard Rekap SUS</span>
          </Link>
        </div>

        {/* ============================================================== */}
        {/* STEP 1: INTRO & 5 TASK SCENARIOS                               */}
        {/* ============================================================== */}
        {step === "intro" && (
          <section className="space-y-6">
            <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-6 sm:p-8 space-y-4">
              <div className="w-10 h-10 rounded-xl bg-[#141414] text-white flex items-center justify-center">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <h1 className="font-semibold tracking-tight text-3xl sm:text-4xl text-[#141414]">
                Kuesioner Kepuasan &amp; Usability (SUS)
              </h1>
              <p className="text-sm text-[#66635E] leading-relaxed">
                Kuesioner ini mengukur tingkat kebergunaan (<i>System Usability Scale — Brooke, 1996</i>) serta efektivitas fitur B2B E-Commerce Fashion Look.u (Katalog 1.000 SKU UCSD Amazon 2023, Studio Flat-Lay Bundling, AI Assistant Hybrid RAG, dan Dashboard Analitik ML &amp; Portofolio K-Means B2B).
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-black/[0.08] p-6 space-y-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#B85D3B]">
                  Panduan Uji Sebelum Mengisi (ISO 9241-11)
                </p>
                <h2 className="font-semibold tracking-tight text-xl text-[#141414] mt-0.5">
                  5 Skenario Tugas yang Perlu Dicoba Responden
                </h2>
              </div>

              <div className="divide-y divide-black/[0.06] border border-black/[0.07] rounded-xl overflow-hidden">
                {USABILITY_TASKS.map((t) => (
                  <div
                    key={t.id}
                    className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white"
                  >
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-[#141414]">
                        <span className="font-mono text-[#B85D3B] mr-2">{t.id}</span>
                        {t.title}
                      </p>
                      <p className="text-xs text-[#66635E]">{t.instruction}</p>
                    </div>
                    <Link
                      href={t.route}
                      target="_blank"
                      className="shrink-0 self-start sm:self-center text-[11px] font-medium text-[#141414] hover:text-[#B85D3B] inline-flex items-center gap-1 border border-black/12 px-2.5 py-1 rounded-md"
                    >
                      <span>Buka {t.route}</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                ))}
              </div>

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#8E8A84]">Estimasi waktu pengisian ± 2 menit. Seluruh jawaban anonim.</p>
                <button
                  type="button"
                  onClick={() => {
                    setStep("profile");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="h-10 px-6 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <span>Mulai Evaluasi</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ============================================================== */}
        {/* STEP 2: PROFIL RESPONDEN & CATATAN TUGAS UJI                   */}
        {/* ============================================================== */}
        {step === "profile" && (
          <section className="rounded-2xl bg-white border border-black/[0.08] p-6 sm:p-8 space-y-6">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                Bagian 1 dari 3
              </p>
              <h2 className="font-semibold tracking-tight text-2xl text-[#141414] mt-1">
                Profil Responden &amp; Penyelesaian Tugas Uji
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="resp-name" className="text-xs font-medium text-[#141414] block">
                  Nama / Inisial <span className="text-[#8E8A84] font-normal">(opsional)</span>
                </label>
                <input
                  id="resp-name"
                  type="text"
                  value={respondentName}
                  onChange={(e) => setRespondentName(e.target.value)}
                  placeholder="Mis. R. Pratama atau Anonim"
                  className="w-full h-10 px-3 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs text-[#141414] outline-none focus:border-black/40"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="resp-role" className="text-xs font-medium text-[#141414] block">
                  Peran / Latar Belakang Responden
                </label>
                <select
                  id="resp-role"
                  value={respondentRole}
                  onChange={(e) => setRespondentRole(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white border border-black/15 text-xs text-[#141414] outline-none cursor-pointer"
                >
                  {RESPONDENT_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="resp-age" className="text-xs font-medium text-[#141414] block">
                  Rentang Usia Responden
                </label>
                <select
                  id="resp-age"
                  value={ageGroup}
                  onChange={(e) => setAgeGroup(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white border border-black/15 text-xs text-[#141414] outline-none cursor-pointer"
                >
                  {AGE_GROUPS.map((ag) => (
                    <option key={ag} value={ag}>
                      {ag} tahun
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="resp-phase" className="text-xs font-medium text-[#141414] block">
                  Sesi Pengujian / Versi Sistem
                </label>
                <select
                  id="resp-phase"
                  value={evaluationPhase}
                  onChange={(e) => setEvaluationPhase(e.target.value as EvaluationPhase)}
                  className="w-full h-10 px-3 rounded-lg bg-white border border-black/15 text-xs text-[#141414] outline-none cursor-pointer"
                >
                  <option value="after_redesign">Versi Baru — Minimalis &amp; Analitik B2B (After Redesign)</option>
                  <option value="before_redesign">Versi Lama — Pra-Redesign (Before Redesign)</option>
                </select>
              </div>
            </div>

            {/* Task Completion Checklist */}
            <div className="space-y-3 pt-2 border-t border-black/[0.07]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#141414]">
                    Tugas Uji yang Berhasil Anda Selesaikan (Efektivitas)
                  </p>
                  <p className="text-[11px] text-[#8E8A84]">
                    Hilangkan centang jika ada tugas yang gagal atau terasa membingungkan.
                  </p>
                </div>
                <span className="text-xs font-mono font-semibold text-[#B85D3B]">
                  {tasksCompleted.length} / {USABILITY_TASKS.length} berhasil
                </span>
              </div>

              <div className="space-y-2">
                {USABILITY_TASKS.map((t) => {
                  const checked = tasksCompleted.includes(t.id);
                  return (
                    <label
                      key={t.id}
                      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                        checked
                          ? "bg-[#FAF9F7] border-black/20"
                          : "bg-white border-black/[0.08] opacity-75"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTask(t.id)}
                        className="mt-0.5 accent-[#141414] cursor-pointer"
                      />
                      <div className="text-xs">
                        <span className="font-mono font-semibold text-[#B85D3B] mr-1.5">{t.id}</span>
                        <span className="font-medium text-[#141414]">{t.title}</span>
                        <p className="text-[11px] text-[#66635E] mt-0.5">{t.instruction}</p>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <label htmlFor="resp-sec" className="text-xs text-[#66635E] inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Perkiraan total durasi uji seluruh tugas (detik, opsional):</span>
                </label>
                <input
                  id="resp-sec"
                  type="number"
                  min={10}
                  max={3600}
                  value={taskSecondsInput}
                  onChange={(e) => setTaskSecondsInput(e.target.value)}
                  className="w-28 h-8 px-2.5 rounded-lg bg-[#FAF9F7] border border-black/12 text-xs font-mono text-[#141414] outline-none"
                />
              </div>
            </div>

            <div className="flex justify-between pt-4 border-t border-black/[0.08]">
              <button
                type="button"
                onClick={() => setStep("intro")}
                className="h-10 px-5 rounded-lg border border-black/15 text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("sus");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="h-10 px-6 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <span>Lanjut ke 10 Butir SUS</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* ============================================================== */}
        {/* STEP 3: 10 BUTIR SYSTEM USABILITY SCALE (SUS)                  */}
        {/* ============================================================== */}
        {step === "sus" && (
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                  Bagian 2 dari 3 · Standar Brooke (1996)
                </p>
                <h2 className="font-semibold tracking-tight text-2xl text-[#141414] mt-0.5">
                  10 Pernyataan System Usability Scale (SUS)
                </h2>
                <p className="text-xs text-[#66635E] mt-1">
                  Skala 1 = Sangat Tidak Setuju · 3 = Netral · 5 = Sangat Setuju
                </p>
              </div>
              <span className="text-xs font-mono px-3 py-1 rounded-full bg-[#FAF9F7] border border-black/10 text-[#141414]">
                {Object.keys(susAnswers).length} / 10 terjawab
              </span>
            </div>

            <div className="space-y-4">
              {SUS_QUESTIONS.map((q) => (
                <div
                  key={q.index}
                  className="rounded-2xl bg-white border border-black/[0.08] p-5 space-y-3.5"
                >
                  <p className="text-sm font-medium text-[#141414] leading-relaxed">
                    <span className="font-mono text-xs text-[#8E8A84] mr-2">{q.code}.</span>
                    {q.text}
                  </p>
                  <div className="grid grid-cols-5 gap-2 max-w-md">
                    {[1, 2, 3, 4, 5].map((score) => {
                      const selected = susAnswers[q.index] === score;
                      return (
                        <button
                          key={score}
                          type="button"
                          onClick={() =>
                            setSusAnswers((prev) => ({ ...prev, [q.index]: score }))
                          }
                          aria-label={`${q.code} skor ${score} (${LIKERT_LABELS[score - 1]})`}
                          className={`py-2 px-1 rounded-xl border text-center transition-colors cursor-pointer ${
                            selected
                              ? "bg-[#141414] text-white border-[#141414]"
                              : "bg-[#FAF9F7] text-[#4A4844] border-black/10 hover:border-black/35"
                          }`}
                        >
                          <span className="block font-mono text-sm font-semibold">{score}</span>
                          <span className="block text-[11px] opacity-75 truncate">
                            {score === 1 ? "STS" : score === 3 ? "Netral" : score === 5 ? "SS" : "\u00A0"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-between pt-4 border-t border-black/[0.08]">
              <button
                type="button"
                onClick={() => setStep("profile")}
                className="h-10 px-5 rounded-lg border border-black/15 text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
              <button
                type="button"
                disabled={!isSusComplete}
                onClick={() => {
                  setStep("validation");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="h-10 px-6 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <span>Lanjut ke Validasi B2B</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* ============================================================== */}
        {/* STEP 4: VALIDASI KEPUASAN FITUR B2B & AI + SARAN               */}
        {/* ============================================================== */}
        {step === "validation" && (
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                  Bagian 3 dari 3 · Validasi Kepuasan B2B &amp; AI
                </p>
                <h2 className="font-semibold tracking-tight text-2xl text-[#141414] mt-0.5">
                  Penilaian Fitur Inti Platform Look.u
                </h2>
                <p className="text-xs text-[#66635E] mt-1">
                  Skala 1 = Sangat Tidak Setuju · 5 = Sangat Setuju
                </p>
              </div>
              <span className="text-xs font-mono px-3 py-1 rounded-full bg-[#FAF9F7] border border-black/10 text-[#141414]">
                {Object.keys(valAnswers).length} / {VALIDATION_QUESTIONS.length} terjawab
              </span>
            </div>

            <div className="space-y-4">
              {VALIDATION_QUESTIONS.map((q) => (
                <div
                  key={q.index}
                  className="rounded-2xl bg-white border border-black/[0.08] p-5 space-y-3.5"
                >
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#B85D3B]">
                      {q.code} · {q.label}
                    </span>
                    <p className="text-sm font-medium text-[#141414] mt-1 leading-relaxed">
                      {q.text}
                    </p>
                  </div>
                  <div className="grid grid-cols-5 gap-2 max-w-md">
                    {[1, 2, 3, 4, 5].map((score) => {
                      const selected = valAnswers[q.index] === score;
                      return (
                        <button
                          key={score}
                          type="button"
                          onClick={() =>
                            setValAnswers((prev) => ({ ...prev, [q.index]: score }))
                          }
                          aria-label={`${q.code} skor ${score}`}
                          className={`py-2 px-1 rounded-xl border text-center transition-colors cursor-pointer ${
                            selected
                              ? "bg-[#B85D3B] text-white border-[#B85D3B]"
                              : "bg-[#FAF9F7] text-[#4A4844] border-black/10 hover:border-black/35"
                          }`}
                        >
                          <span className="block font-mono text-sm font-semibold">{score}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="rounded-2xl bg-white border border-black/[0.08] p-5 space-y-2.5">
                <label htmlFor="resp-feedback" className="text-xs font-semibold text-[#141414] block">
                  Kritik, Saran Perbaikan UI/UX, atau Catatan Pengujian (Opsional)
                </label>
                <textarea
                  id="resp-feedback"
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Misal: Bagian mana yang paling membantu atau perlu diperjelas..."
                  className="w-full p-3.5 rounded-xl border border-black/12 bg-[#FAF9F7] focus:bg-white focus:border-black/40 outline-none text-xs text-[#141414] min-h-[96px]"
                />
              </div>
            </div>

            {submitError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="flex justify-between pt-4 border-t border-black/[0.08]">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setStep("sus")}
                className="h-10 px-5 rounded-lg border border-black/15 text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
              <button
                type="button"
                disabled={!isValComplete || isSubmitting}
                onClick={handleSubmit}
                className="h-10 px-6 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <span>{isSubmitting ? "Menyimpan..." : "Kirim Kuesioner"}</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>
        )}

        {/* ============================================================== */}
        {/* STEP 5: INSTANT SCORE SUMMARY CARD                             */}
        {/* ============================================================== */}
        {step === "done" && resultData && (
          <section className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-6 sm:p-10 text-center space-y-6">
            <div className="w-14 h-14 rounded-2xl bg-[#141414] text-white flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E8A84]">
                Terima Kasih Atas Partisipasi Anda
              </p>
              <h2 className="font-semibold tracking-tight text-3xl text-[#141414]">Tanggapan Berhasil Direkam</h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto text-left">
              <div className="rounded-xl bg-white border border-black/[0.07] p-4">
                <span className="text-[10px] uppercase tracking-wider text-[#8E8A84] block">Skor SUS</span>
                <span className="font-semibold tracking-tight text-2xl text-[#141414]">{resultData.susScore}</span>
                <span className="text-[11px] font-mono text-[#66635E]"> / 100</span>
              </div>
              <div className="rounded-xl bg-white border border-black/[0.07] p-4">
                <span className="text-[10px] uppercase tracking-wider text-[#8E8A84] block">Grade (CGS)</span>
                <span className="font-semibold tracking-tight text-2xl text-[#B85D3B]">{resultData.grade}</span>
              </div>
              <div className="rounded-xl bg-white border border-black/[0.07] p-4">
                <span className="text-[10px] uppercase tracking-wider text-[#8E8A84] block">Adjective</span>
                <span className="text-sm font-semibold text-[#141414] block mt-1">{resultData.adjective}</span>
                <span className="text-[10px] text-[#66635E]">{resultData.acceptability}</span>
              </div>
              <div className="rounded-xl bg-white border border-black/[0.07] p-4">
                <span className="text-[10px] uppercase tracking-wider text-[#8E8A84] block">Validasi B2B</span>
                <span className="font-semibold tracking-tight text-2xl text-[#1F5E3B]">{resultData.validationAvg}</span>
                <span className="text-[11px] font-mono text-[#66635E]"> / 5.0</span>
              </div>
            </div>

            <p className="text-xs text-[#66635E] max-w-lg mx-auto">
              {resultData.persisted
                ? "Jawaban tersimpan permanen di sistem riset dan otomatis memperbarui grafik agregat pada Dashboard SUS Anggota 3."
                : "Jawaban direkam di sesi lokal browser Anda & dapat langsung dilihat/diekspor melalui Dashboard SUS Anggota 3."}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/sus"
                className="h-10 px-6 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center gap-2 transition-colors"
              >
                <BarChart3 className="w-4 h-4" />
                <span>Lihat Rekap Dashboard SUS</span>
              </Link>
              <Link
                href="/analytics"
                className="h-10 px-5 rounded-lg border border-black/15 bg-white hover:border-black/40 text-xs font-medium text-[#141414] inline-flex items-center transition-colors"
              >
                Buka Dashboard Analitik B2B
              </Link>
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
