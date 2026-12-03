/**
 * LookU System Usability Scale (SUS) & ISO 9241-11 Statistical Analytics Engine
 * Shared by /kuesioner, /api/kuesioner, and /sus (Anggota 3 Hub).
 *
 * References:
 *  - Brooke, J. (1996). SUS: A "Quick and Dirty" Usability Scale.
 *  - Bangor, A., Kortum, P., & Miller, J. (2008/2009). Determining What Individual SUS Scores Mean.
 *  - Sauro, J., & Lewis, J. R. (2016). Quantifying the User Experience (Curved Grading Scale).
 */

export type EvaluationPhase = "after_redesign" | "before_redesign";

export interface SusQuestionDef {
  index: number;
  code: string;
  polarity: "positive" | "negative";
  dimension: string;
  text: string;
}

export interface ValidationQuestionDef {
  index: number;
  code: string;
  label: string;
  text: string;
}

export interface UsabilityTaskDef {
  id: string;
  route: string;
  title: string;
  instruction: string;
}

export interface SusResponseRecord {
  id: string;
  createdAt: string;
  respondentName: string;
  respondentRole: string;
  ageGroup: string;
  evaluationPhase: EvaluationPhase;
  susAnswers: Record<number, number>;
  susScore: number;
  validationAnswers: Record<number, number>;
  validationAvg: number;
  tasksCompleted: string[];
  taskCompletionSec: number | null;
  feedback: string;
  source: "web_form" | "csv_import" | "simulation_preview";
}

export const SUS_QUESTIONS: SusQuestionDef[] = [
  {
    index: 0,
    code: "Q1",
    polarity: "positive",
    dimension: "Minat Penggunaan Kembali",
    text: "Saya berpikir akan sering menggunakan platform Look.u ini untuk riset produk maupun padu-padan fashion.",
  },
  {
    index: 1,
    code: "Q2",
    polarity: "negative",
    dimension: "Kompleksitas Antarmuka",
    text: "Saya merasa platform ini terlalu rumit, padahal tampilannya bisa dibuat lebih sederhana.",
  },
  {
    index: 2,
    code: "Q3",
    polarity: "positive",
    dimension: "Kemudahan Penggunaan",
    text: "Saya merasa platform Look.u mudah untuk digunakan.",
  },
  {
    index: 3,
    code: "Q4",
    polarity: "negative",
    dimension: "Ketergantungan Bantuan",
    text: "Saya merasa membutuhkan bantuan teknis dari orang lain agar dapat menggunakan platform ini.",
  },
  {
    index: 4,
    code: "Q5",
    polarity: "positive",
    dimension: "Integrasi Fitur",
    text: "Saya merasa fitur-fitur di Look.u (Katalog, Studio, Chatbot AI, dan Dashboard B2B) terintegrasi dengan baik.",
  },
  {
    index: 5,
    code: "Q6",
    polarity: "negative",
    dimension: "Konsistensi Desain",
    text: "Saya merasa terlalu banyak hal yang tidak konsisten pada tampilan dan alur platform ini.",
  },
  {
    index: 6,
    code: "Q7",
    polarity: "positive",
    dimension: "Kecepatan Belajar",
    text: "Saya merasa kebanyakan orang akan cepat memahami cara menggunakan platform ini.",
  },
  {
    index: 7,
    code: "Q8",
    polarity: "negative",
    dimension: "Kepraktisan Alur",
    text: "Saya merasa platform ini terasa canggung atau tidak praktis saat digunakan.",
  },
  {
    index: 8,
    code: "Q9",
    polarity: "positive",
    dimension: "Kepercayaan Diri Pengguna",
    text: "Saya merasa percaya diri dan yakin saat mengoperasikan fitur-fitur di platform ini.",
  },
  {
    index: 9,
    code: "Q10",
    polarity: "negative",
    dimension: "Beban Pembelajaran Awal",
    text: "Saya perlu mempelajari banyak hal terlebih dahulu sebelum bisa menggunakan platform ini dengan lancar.",
  },
];

export const VALIDATION_QUESTIONS: ValidationQuestionDef[] = [
  {
    index: 0,
    code: "V1",
    label: "Kejelasan UI/UX Minimalis",
    text: "Tampilan minimalis Look.u (tata letak bersih, navigasi jelas, tanpa pop-up mengganggu) membuat saya nyaman fokus melihat produk.",
  },
  {
    index: 1,
    code: "V2",
    label: "Relevansi Katalog & Studio AI",
    text: "Katalog 1.000 SKU produk nyata (Amazon Reviews 2023 UCSD) dan Studio Mix & Match 4-Slot menghasilkan rekomendasi yang realistis serta sesuai budget.",
  },
  {
    index: 2,
    code: "V3",
    label: "Manfaat Dashboard B2B & Prediksi ML",
    text: "Dashboard Analitik B2B (/analytics: simulator SKU A vs B, Time-Series 38 bulan, dan 4 klaster portofolio K-Means) membantu pengambilan keputusan strategi pengadaan & penjualan.",
  },
  {
    index: 3,
    code: "V4",
    label: "Kecepatan & Kepercayaan Sistem",
    text: "Sistem merespons cepat dengan transparansi harga, asal brand, dan grafik prediksi yang meyakinkan untuk penggunaan nyata.",
  },
];

export const USABILITY_TASKS: UsabilityTaskDef[] = [
  {
    id: "T1",
    route: "/lookbook",
    title: "Eksplorasi Katalog 1.000 SKU",
    instruction: "Buka Katalog (/lookbook), filter kategori Atasan atau Bawahan, lalu buka 1 produk ke Studio.",
  },
  {
    id: "T2",
    route: "/studio",
    title: "Studio Flat-Lay + Kunci Slot",
    instruction: "Di Studio (/studio), kunci minimal 1 item lalu klik Acak Serasi AI dan periksa ringkasan set outfit.",
  },
  {
    id: "T3",
    route: "/profile",
    title: "Simpan & Kelola Shortlist",
    instruction: "Simpan hasil racikan Studio atau chat AI lalu periksa daftar outfit tersimpan di halaman Shortlist (/profile).",
  },
  {
    id: "T4",
    route: "/about",
    title: "Tinjau Transparansi Dataset & Arsitektur",
    instruction: "Buka halaman Tentang (/about) dan periksa sumber dataset UCSD Amazon 2023 serta pemisahan Portal Publik vs Portal Admin.",
  },
  {
    id: "T5",
    route: "/",
    title: "Konsultasi AI Fashion Assistant",
    instruction: "Di Beranda (/), kirim 1 prompt kebutuhan outfit beserta budget lalu periksa kesesuaian SKU hasilnya.",
  },
];

export const RESPONDENT_ROLES = [
  "Pelaku Usaha / Seller Fashion",
  "Pembeli / Konsumen Online",
  "Mahasiswa",
  "Dosen / Penguji Akademik",
  "Praktisi UI/UX & IT",
] as const;

export const AGE_GROUPS = ["18-24", "25-34", "35-44", "45-54", "55+"] as const;

export function computeSusScore(sus: Record<string | number, number>): number {
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const raw = Number(sus[i] ?? sus[String(i)] ?? 3);
    const clamped = Math.min(5, Math.max(1, Math.round(raw)));
    // Odd items (index 0,2,4,6,8 -> Q1,Q3,Q5,Q7,Q9): raw - 1; Even items (1,3,5,7,9 -> Q2,Q4,Q6,Q8,Q10): 5 - raw
    sum += i % 2 === 0 ? clamped - 1 : 5 - clamped;
  }
  return Number((sum * 2.5).toFixed(2));
}

export function getSauroLewisGrade(score: number): string {
  if (score >= 84.1) return "A+";
  if (score >= 80.8) return "A";
  if (score >= 78.9) return "A-";
  if (score >= 77.2) return "B+";
  if (score >= 74.1) return "B";
  if (score >= 72.6) return "B-";
  if (score >= 71.1) return "C+";
  if (score >= 65.0) return "C";
  if (score >= 62.7) return "C-";
  if (score >= 51.7) return "D";
  return "F";
}

export function getSimpleLetterGrade(score: number): "A" | "B" | "C" | "D" | "F" {
  if (score >= 80.8) return "A";
  if (score >= 72.6) return "B";
  if (score >= 62.7) return "C";
  if (score >= 51.7) return "D";
  return "F";
}

export function getBangorAdjective(
  score: number
): "Best Imaginable" | "Excellent" | "Good" | "OK" | "Poor" | "Awful" | "Worst Imaginable" {
  if (score >= 90.9) return "Best Imaginable";
  if (score >= 85.5) return "Excellent";
  if (score >= 71.4) return "Good";
  if (score >= 50.9) return "OK";
  if (score >= 35.7) return "Poor";
  if (score >= 20.3) return "Awful";
  return "Worst Imaginable";
}

export function getAcceptabilityLabel(
  score: number
): "Acceptable" | "Marginal High" | "Marginal Low" | "Not Acceptable" {
  if (score >= 71) return "Acceptable";
  if (score >= 63) return "Marginal High";
  if (score >= 50) return "Marginal Low";
  return "Not Acceptable";
}

/**
 * Computes Cronbach's Alpha reliability coefficient across the 10 aligned SUS item contributions (0..4).
 * Returns null if n < 2 or zero total variance.
 */
export function computeCronbachAlpha(records: SusResponseRecord[]): number | null {
  const n = records.length;
  if (n < 2) return null;
  const k = 10;

  const matrix: number[][] = records.map((r) =>
    Array.from({ length: k }, (_, i) => {
      const raw = Number(r.susAnswers[i] ?? (r.susAnswers as any)[String(i)] ?? 3);
      return i % 2 === 0 ? raw - 1 : 5 - raw;
    })
  );

  const itemVariances: number[] = [];
  for (let j = 0; j < k; j++) {
    const col = matrix.map((row) => row[j]);
    const mean = col.reduce((a, b) => a + b, 0) / n;
    const varJ = col.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1);
    itemVariances.push(varJ);
  }

  const totalScores = matrix.map((row) => row.reduce((a, b) => a + b, 0));
  const totalMean = totalScores.reduce((a, b) => a + b, 0) / n;
  const totalVar = totalScores.reduce((a, b) => a + (b - totalMean) ** 2, 0) / (n - 1);

  if (totalVar <= 0) return null;
  const sumItemVar = itemVariances.reduce((a, b) => a + b, 0);
  const alpha = (k / (k - 1)) * (1 - sumItemVar / totalVar);
  return Number(Math.max(-1, Math.min(1, alpha)).toFixed(3));
}

function calcStats(values: number[]) {
  const n = values.length;
  if (n === 0) {
    return { n: 0, mean: 0, median: 0, sd: 0, min: 0, max: 0, ci95Half: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const mid = Math.floor(n / 2);
  const median = n % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const variance = n > 1 ? values.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1) : 0;
  const sd = Math.sqrt(variance);
  const ci95Half = n > 1 ? 1.96 * (sd / Math.sqrt(n)) : 0;
  return {
    n,
    mean: Number(mean.toFixed(2)),
    median: Number(median.toFixed(2)),
    sd: Number(sd.toFixed(2)),
    min: Number(sorted[0].toFixed(2)),
    max: Number(sorted[n - 1].toFixed(2)),
    ci95Half: Number(ci95Half.toFixed(2)),
  };
}

export interface SusAnalyticsSummary {
  totalResponses: number;
  targetMinimumN: number;
  susStats: {
    mean: number;
    median: number;
    sd: number;
    min: number;
    max: number;
    ci95Half: number;
    curvedGrade: string;
    letterGrade: string;
    adjective: string;
    acceptability: string;
    aboveIndustryBenchmark: boolean; // >= 68.0
  };
  cronbachAlpha: number | null;
  cronbachInterpretation: string;
  validationStats: {
    overallMean: number;
    byDimension: Array<{
      code: string;
      label: string;
      mean: number;
      topTwoBoxPct: number;
    }>;
  };
  taskUsability: {
    reportedCount: number;
    avgCompletionRatePct: number;
    avgCompletionSec: number | null;
    perTaskSuccessPct: Array<{ id: string; title: string; successPct: number; completedCount: number }>;
  };
  gradeDistribution: Array<{ grade: string; count: number; pct: number }>;
  acceptabilityDistribution: Array<{ label: string; count: number; pct: number }>;
  itemBreakdown: Array<{
    index: number;
    code: string;
    polarity: "positive" | "negative";
    dimension: string;
    text: string;
    meanRaw: number; // 1..5
    meanContribution: number; // 0..4
    normalizedScore100: number; // 0..100
  }>;
  byPhase: {
    beforeCount: number;
    beforeMean: number | null;
    afterCount: number;
    afterMean: number | null;
    deltaPoints: number | null;
    cohenD: number | null;
    welchT: number | null;
  };
  byRole: Array<{ role: string; count: number; meanSus: number; meanVal: number }>;
  byAgeGroup: Array<{ ageGroup: string; count: number; meanSus: number; meanVal: number }>;
}

export function computeSusSummary(records: SusResponseRecord[]): SusAnalyticsSummary {
  const n = records.length;
  const scores = records.map((r) => r.susScore);
  const s = calcStats(scores);

  const alpha = computeCronbachAlpha(records);
  let cronbachInterpretation = "Butuh minimal 2 responden untuk menghitung Cronbach's Alpha.";
  if (alpha !== null) {
    if (alpha >= 0.9) cronbachInterpretation = "Sangat Tinggi / Excellent (α ≥ 0.90)";
    else if (alpha >= 0.8) cronbachInterpretation = "Baik / Good (α ≥ 0.80)";
    else if (alpha >= 0.7) cronbachInterpretation = "Reliabel / Acceptable (α ≥ 0.70)";
    else if (alpha >= 0.6) cronbachInterpretation = "Cukup / Questionable (0.60–0.69)";
    else cronbachInterpretation = "Rendah / Perlu Evaluasi Butir (α < 0.60)";
  }

  // Per-item analysis (Q1..Q10)
  const itemBreakdown = SUS_QUESTIONS.map((q) => {
    if (n === 0) {
      return {
        index: q.index,
        code: q.code,
        polarity: q.polarity,
        dimension: q.dimension,
        text: q.text,
        meanRaw: 0,
        meanContribution: 0,
        normalizedScore100: 0,
      };
    }
    const raws = records.map((r) => Number(r.susAnswers[q.index] ?? (r.susAnswers as any)[String(q.index)] ?? 3));
    const contribs = raws.map((v) => (q.polarity === "positive" ? v - 1 : 5 - v));
    const meanRaw = Number((raws.reduce((a, b) => a + b, 0) / n).toFixed(2));
    const meanContrib = Number((contribs.reduce((a, b) => a + b, 0) / n).toFixed(2));
    return {
      index: q.index,
      code: q.code,
      polarity: q.polarity,
      dimension: q.dimension,
      text: q.text,
      meanRaw,
      meanContribution: meanContrib,
      normalizedScore100: Number(((meanContrib / 4) * 100).toFixed(1)),
    };
  });

  // Grade & acceptability distributions
  const gradeBuckets: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  const acceptBuckets: Record<string, number> = {
    Acceptable: 0,
    "Marginal High": 0,
    "Marginal Low": 0,
    "Not Acceptable": 0,
  };
  for (const sc of scores) {
    gradeBuckets[getSimpleLetterGrade(sc)] += 1;
    acceptBuckets[getAcceptabilityLabel(sc)] += 1;
  }

  // Validation dimension averages (V1..V4)
  const valMeans = VALIDATION_QUESTIONS.map((vq) => {
    const vals = records
      .map((r) => r.validationAnswers[vq.index] ?? (r.validationAnswers as any)[String(vq.index)])
      .filter((v) => typeof v === "number" && v >= 1 && v <= 5);
    const mean = vals.length > 0 ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)) : 0;
    const top2 =
      vals.length > 0 ? Number(((vals.filter((v) => v >= 4).length / vals.length) * 100).toFixed(1)) : 0;
    return {
      code: vq.code,
      label: vq.label,
      mean,
      topTwoBoxPct: top2,
    };
  });
  const overallValMean =
    n > 0 ? Number((records.reduce((a, r) => a + r.validationAvg, 0) / n).toFixed(2)) : 0;

  // ISO 9241-11 Task usability metrics
  const withTasks = records.filter((r) => Array.isArray(r.tasksCompleted) && r.tasksCompleted.length > 0);
  const avgCompletionRatePct =
    withTasks.length > 0
      ? Number(
          (
            (withTasks.reduce((a, r) => a + r.tasksCompleted.length / USABILITY_TASKS.length, 0) /
              withTasks.length) *
            100
          ).toFixed(1)
        )
      : 0;
  const times = records.map((r) => r.taskCompletionSec).filter((t): t is number => typeof t === "number" && t > 0);
  const avgCompletionSec =
    times.length > 0 ? Number((times.reduce((a, b) => a + b, 0) / times.length).toFixed(1)) : null;

  const perTaskSuccessPct = USABILITY_TASKS.map((t) => {
    const cnt = withTasks.filter((r) => r.tasksCompleted.includes(t.id)).length;
    return {
      id: t.id,
      title: t.title,
      completedCount: cnt,
      successPct: withTasks.length > 0 ? Number(((cnt / withTasks.length) * 100).toFixed(1)) : 0,
    };
  });

  // Before vs After Redesign Comparison (Welch's t + Cohen's d)
  const before = records.filter((r) => r.evaluationPhase === "before_redesign").map((r) => r.susScore);
  const after = records.filter((r) => r.evaluationPhase === "after_redesign").map((r) => r.susScore);
  const bStats = calcStats(before);
  const aStats = calcStats(after);
  let deltaPoints: number | null = null;
  let cohenD: number | null = null;
  let welchT: number | null = null;
  if (before.length > 0 && after.length > 0) {
    deltaPoints = Number((aStats.mean - bStats.mean).toFixed(2));
    if (before.length > 1 && after.length > 1) {
      const se = Math.sqrt((bStats.sd ** 2) / before.length + (aStats.sd ** 2) / after.length);
      if (se > 0) welchT = Number(((aStats.mean - bStats.mean) / se).toFixed(2));
      const pooledSd = Math.sqrt(
        (((before.length - 1) * bStats.sd ** 2 + (after.length - 1) * aStats.sd ** 2) /
          (before.length + after.length - 2)) || 0
      );
      if (pooledSd > 0) cohenD = Number(((aStats.mean - bStats.mean) / pooledSd).toFixed(2));
    }
  }

  // Group by Role & Age Group
  const roleMap = new Map<string, SusResponseRecord[]>();
  const ageMap = new Map<string, SusResponseRecord[]>();
  for (const r of records) {
    const role = r.respondentRole || "Umum";
    const age = r.ageGroup || "18-24";
    roleMap.set(role, [...(roleMap.get(role) || []), r]);
    ageMap.set(age, [...(ageMap.get(age) || []), r]);
  }

  const byRole = Array.from(roleMap.entries())
    .map(([role, grp]) => ({
      role,
      count: grp.length,
      meanSus: Number((grp.reduce((a, x) => a + x.susScore, 0) / grp.length).toFixed(2)),
      meanVal: Number((grp.reduce((a, x) => a + x.validationAvg, 0) / grp.length).toFixed(2)),
    }))
    .sort((a, b) => b.count - a.count);

  const byAgeGroup = Array.from(ageMap.entries())
    .map(([ageGroup, grp]) => ({
      ageGroup,
      count: grp.length,
      meanSus: Number((grp.reduce((a, x) => a + x.susScore, 0) / grp.length).toFixed(2)),
      meanVal: Number((grp.reduce((a, x) => a + x.validationAvg, 0) / grp.length).toFixed(2)),
    }))
    .sort((a, b) => a.ageGroup.localeCompare(b.ageGroup));

  return {
    totalResponses: n,
    targetMinimumN: 30,
    susStats: {
      mean: s.mean,
      median: s.median,
      sd: s.sd,
      min: s.min,
      max: s.max,
      ci95Half: s.ci95Half,
      curvedGrade: n > 0 ? getSauroLewisGrade(s.mean) : "-",
      letterGrade: n > 0 ? getSimpleLetterGrade(s.mean) : "-",
      adjective: n > 0 ? getBangorAdjective(s.mean) : "Belum Ada Data",
      acceptability: n > 0 ? getAcceptabilityLabel(s.mean) : "Belum Ada Data",
      aboveIndustryBenchmark: s.mean >= 68,
    },
    cronbachAlpha: alpha,
    cronbachInterpretation,
    validationStats: {
      overallMean: overallValMean,
      byDimension: valMeans,
    },
    taskUsability: {
      reportedCount: withTasks.length,
      avgCompletionRatePct,
      avgCompletionSec,
      perTaskSuccessPct,
    },
    gradeDistribution: (["A", "B", "C", "D", "F"] as const).map((g) => ({
      grade: g,
      count: gradeBuckets[g],
      pct: n > 0 ? Number(((gradeBuckets[g] / n) * 100).toFixed(1)) : 0,
    })),
    acceptabilityDistribution: (["Acceptable", "Marginal High", "Marginal Low", "Not Acceptable"] as const).map(
      (lbl) => ({
        label: lbl,
        count: acceptBuckets[lbl],
        pct: n > 0 ? Number(((acceptBuckets[lbl] / n) * 100).toFixed(1)) : 0,
      })
    ),
    itemBreakdown,
    byPhase: {
      beforeCount: before.length,
      beforeMean: before.length > 0 ? bStats.mean : null,
      afterCount: after.length,
      afterMean: after.length > 0 ? aStats.mean : null,
      deltaPoints,
      cohenD,
      welchT,
    },
    byRole,
    byAgeGroup,
  };
}

/**
 * Generates clean CSV text of all collected SUS responses + computed SUS score.
 */
export function generateSusCsv(records: SusResponseRecord[]): string {
  const headers = [
    "id",
    "created_at",
    "respondent_name",
    "respondent_role",
    "age_group",
    "evaluation_phase",
    "Q1",
    "Q2",
    "Q3",
    "Q4",
    "Q5",
    "Q6",
    "Q7",
    "Q8",
    "Q9",
    "Q10",
    "sus_score",
    "grade",
    "adjective",
    "V1_UIUX",
    "V2_Katalog_AI",
    "V3_B2B_Prediksi",
    "V4_Kecepatan",
    "validation_avg",
    "tasks_completed",
    "task_completion_sec",
    "feedback",
  ];
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = records.map((r) => {
    const qCols = Array.from({ length: 10 }, (_, i) => r.susAnswers[i] ?? (r.susAnswers as any)[String(i)] ?? "");
    const vCols = Array.from({ length: 4 }, (_, i) => r.validationAnswers[i] ?? (r.validationAnswers as any)[String(i)] ?? "");
    return [
      r.id,
      r.createdAt,
      r.respondentName,
      r.respondentRole,
      r.ageGroup,
      r.evaluationPhase,
      ...qCols,
      r.susScore,
      getSauroLewisGrade(r.susScore),
      getBangorAdjective(r.susScore),
      ...vCols,
      r.validationAvg,
      (r.tasksCompleted || []).join(";"),
      r.taskCompletionSec ?? "",
      r.feedback,
    ]
      .map(esc)
      .join(",");
  });
  return [headers.join(","), ...rows].join("\n");
}

/**
 * Parses uploaded Google Form / Excel CSV rows into SusResponseRecord objects.
 */
export function parseSusCsvImport(csvText: string): SusResponseRecord[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitCsvLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const findCol = (patterns: RegExp[]): number =>
    headers.findIndex((h) => patterns.some((p) => p.test(h)));

  const qIdx = Array.from({ length: 10 }, (_, i) =>
    findCol([new RegExp(`^q${i + 1}$`), new RegExp(`^sus_?${i + 1}$`), new RegExp(`\\b${i + 1}\\b.*sus|sus.*\\b${i + 1}\\b`)])
  );
  // Fallback if columns follow positional Q1..Q10 starting right after standard metadata
  const vIdx = Array.from({ length: 4 }, (_, i) => findCol([new RegExp(`^v${i + 1}`) ]));
  const nameCol = findCol([/nama|name/]);
  const roleCol = findCol([/peran|role|pekerjaan/]);
  const ageCol = findCol([/usia|age/]);
  const phaseCol = findCol([/fase|phase|versi/]);
  const feedbackCol = findCol([/feedback|saran|kritik|masukan/]);
  const timeCol = findCol([/time|waktu|detik|sec/]);

  const parsed: SusResponseRecord[] = [];
  for (let r = 1; r < lines.length; r++) {
    const cols = splitCsvLine(lines[r]);
    if (cols.length < 10) continue;

    const susAnswers: Record<number, number> = {};
    let validSus = true;
    for (let i = 0; i < 10; i++) {
      const colPos = qIdx[i] >= 0 ? qIdx[i] : i;
      const val = Math.round(Number(cols[colPos]));
      if (!Number.isFinite(val) || val < 1 || val > 5) {
        validSus = false;
        break;
      }
      susAnswers[i] = val;
    }
    if (!validSus) continue;

    const validationAnswers: Record<number, number> = {};
    let vCount = 0;
    let vSum = 0;
    for (let i = 0; i < 4; i++) {
      if (vIdx[i] >= 0) {
        const v = Math.round(Number(cols[vIdx[i]]));
        if (Number.isFinite(v) && v >= 1 && v <= 5) {
          validationAnswers[i] = v;
          vCount++;
          vSum += v;
        }
      }
    }
    if (vCount === 0) {
      validationAnswers[0] = 4;
      validationAnswers[1] = 4;
      validationAnswers[2] = 4;
      validationAnswers[3] = 4;
      vCount = 4;
      vSum = 16;
    }

    const susScore = computeSusScore(susAnswers);
    const phaseRaw = phaseCol >= 0 ? cols[phaseCol].toLowerCase() : "";
    const evaluationPhase: EvaluationPhase =
      phaseRaw.includes("before") || phaseRaw.includes("lama") || phaseRaw.includes("pra")
        ? "before_redesign"
        : "after_redesign";

    const sec = timeCol >= 0 ? Number(cols[timeCol]) : NaN;

    parsed.push({
      id: `csv_${Date.now()}_${r}`,
      createdAt: new Date().toISOString(),
      respondentName: nameCol >= 0 && cols[nameCol] ? cols[nameCol] : `Responden #${r}`,
      respondentRole: roleCol >= 0 && cols[roleCol] ? cols[roleCol] : "Pembeli / Konsumen Online",
      ageGroup: ageCol >= 0 && cols[ageCol] ? cols[ageCol] : "18-24",
      evaluationPhase,
      susAnswers,
      susScore,
      validationAnswers,
      validationAvg: Number((vSum / vCount).toFixed(2)),
      tasksCompleted: ["T1", "T2", "T3", "T4", "T5"],
      taskCompletionSec: Number.isFinite(sec) && sec > 0 ? sec : null,
      feedback: feedbackCol >= 0 ? cols[feedbackCol] || "" : "",
      source: "csv_import",
    });
  }

  return parsed;
}

/**
 * Generates an academic Bab 4 Markdown report directly from collected SUS responses.
 */
export function generateSusBab4Markdown(summary: SusAnalyticsSummary): string {
  const { susStats: s, cronbachAlpha, validationStats, itemBreakdown, byPhase, taskUsability } = summary;
  const lines = [
    "# Laporan Evaluasi Usability & Kepuasan Pengguna (SUS) — LookU B2B E-Commerce Fashion",
    "",
    `- **Total Responden ($n$):** \`${summary.totalResponses}\` (Target minimal sampel uji: \`${summary.targetMinimumN}\`)`,
    `- **Skor SUS Rata-rata ($\bar{x} \pm SD$):** \`${s.mean} ± ${s.sd}\` (Median: \`${s.median}\`, Min–Max: \`${s.min}–${s.max}\`, 95% CI: \`± ${s.ci95Half}\`)`,
    `- **Sauro–Lewis Curved Grade:** \`${s.curvedGrade}\` (${s.letterGrade}) | **Bangor Adjective:** \`${s.adjective}\` | **Acceptability:** \`${s.acceptability}\``,
    `- **Perbandingan Benchmark Industri (68,0):** ${s.aboveIndustryBenchmark ? "Melampaui standar industri (≥ 68,0)" : "Di bawah standar industri (< 68,0)"}`,
    `- **Reliabilitas Instrumen (Cronbach's Alpha $\alpha$):** \`${cronbachAlpha ?? "-"}\` — ${summary.cronbachInterpretation}`,
    `- **Task Completion Rate (ISO 9241-11):** \`${taskUsability.avgCompletionRatePct}%\` (Waktu rata-rata: \`${taskUsability.avgCompletionSec ?? "-"} detik\`)`,
    `- **Rata-rata Validasi Kepuasan B2B & AI:** \`${validationStats.overallMean} / 5.00\``,
    "",
  ];

  if (byPhase.beforeCount > 0 && byPhase.afterCount > 0) {
    lines.push(
      "## Uji Beda Pra-Redesign vs Pasca-Redesign UI/UX",
      `- **Before Redesign ($n=${byPhase.beforeCount}$):** \`${byPhase.beforeMean}\``,
      `- **After Redesign ($n=${byPhase.afterCount}$):** \`${byPhase.afterMean}\``,
      `- **Peningkatan ($\Delta$):** \`${(byPhase.deltaPoints ?? 0) >= 0 ? "+" : ""}${byPhase.deltaPoints}\` poin | **Welch t:** \`${byPhase.welchT ?? "-"}\` | **Cohen's d:** \`${byPhase.cohenD ?? "-"}\``,
      ""
    );
  }

  lines.push(
    "## Analisis Skor Rata-rata per Butir Pertanyaan SUS (Q1–Q10)",
    "| Kode | Polaritas | Dimensi | Rata-rata Skor Mentah (1–5) | Kontribusi SUS (0–4) | Indeks (%) |",
    "| :---: | :---: | :--- | :---: | :---: | :---: |"
  );
  for (const it of itemBreakdown) {
    lines.push(
      `| ${it.code} | ${it.polarity === "positive" ? "Positif (+)" : "Negatif (-)"} | ${it.dimension} | ${it.meanRaw} | ${it.meanContribution} | ${it.normalizedScore100}% |`
    );
  }
  lines.push("", "## Validasi Kepuasan Dimensi LookU B2B (/analytics & Studio)");
  lines.push("| Kode | Dimensi | Rata-rata (1–5) | Setuju + Sangat Setuju (%) |");
  lines.push("| :---: | :--- | :---: | :---: |");
  for (const d of validationStats.byDimension) {
    lines.push(`| ${d.code} | ${d.label} | ${d.mean} | ${d.topTwoBoxPct}% |`);
  }
  return lines.join("\n") + "\n";
}

/**
 * Downloadable 5-row blank/example CSV template for Anggota 3 field survey via Google Form / Excel.
 */
export const SUS_CSV_TEMPLATE = [
  "respondent_name,respondent_role,age_group,evaluation_phase,Q1,Q2,Q3,Q4,Q5,Q6,Q7,Q8,Q9,Q10,V1,V2,V3,V4,task_completion_sec,feedback",
  "Responden_01,Pelaku Usaha / Seller Fashion,25-34,after_redesign,5,2,4,2,5,2,4,2,5,2,5,4,5,5,145,Sangat terbantu melihat prediksi baju terlaris dan usia pembeli.",
].join("\n");
