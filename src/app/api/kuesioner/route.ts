import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { getClientIp, rateLimitDistributed } from "@/lib/rate-limit";
import { sanitizePlainText } from "@/lib/security";
import { fetchKuesionerResponses, saveKuesionerResponse } from "@/lib/supabase";
import {
  AGE_GROUPS,
  RESPONDENT_ROLES,
  USABILITY_TASKS,
  computeSusScore,
  computeSusSummary,
  getAcceptabilityLabel,
  getBangorAdjective,
  getSauroLewisGrade,
  type EvaluationPhase,
  type SusResponseRecord,
} from "@/lib/sus-analytics";

export const dynamic = "force-dynamic";

const LOCAL_SUS_FILE = path.join(process.cwd(), "data", "sus-responses.json");
const VALID_TASK_IDS = new Set(USABILITY_TASKS.map((t) => t.id));

function isValidScaleMap(
  obj: unknown,
  minCount: number,
  maxCount: number
): obj is Record<string, number> {
  if (!obj || typeof obj !== "object") return false;
  const entries = Object.entries(obj as Record<string, unknown>);
  if (entries.length < minCount || entries.length > maxCount) return false;
  return entries.every(
    ([, val]) => Number.isInteger(val) && (val as number) >= 1 && (val as number) <= 5
  );
}

function readLocalSusFile(): SusResponseRecord[] {
  try {
    if (!fs.existsSync(LOCAL_SUS_FILE)) return [];
    const raw = JSON.parse(fs.readFileSync(LOCAL_SUS_FILE, "utf-8"));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeLocalSusFile(rows: SusResponseRecord[]): boolean {
  try {
    // Only persist to repo JSON outside read-only serverless environments
    if (process.env.VERCEL === "1") return false;
    fs.mkdirSync(path.dirname(LOCAL_SUS_FILE), { recursive: true });
    fs.writeFileSync(LOCAL_SUS_FILE, JSON.stringify(rows.slice(0, 500), null, 2), "utf-8");
    return true;
  } catch {
    return false;
  }
}

function normalizeDbRow(row: any): SusResponseRecord {
  const susAnswers = row.sus_answers || {};
  const valAnswers = row.validation_answers || {};
  const susScore =
    typeof row.sus_score === "number"
      ? row.sus_score
      : Number(row.sus_score ?? computeSusScore(susAnswers));
  const valVals = Object.values(valAnswers).map(Number).filter(Number.isFinite);
  const valAvg =
    typeof row.validation_avg === "number"
      ? row.validation_avg
      : Number(
          row.validation_avg ??
            (valVals.length > 0 ? valVals.reduce((a, b) => a + b, 0) / valVals.length : 0)
        );
  return {
    id: String(row.id || crypto.randomUUID()),
    createdAt: String(row.created_at || new Date().toISOString()),
    respondentName: String(row.respondent_name || "Anonim"),
    respondentRole: String(row.respondent_role || "Pembeli / Konsumen Online"),
    ageGroup: String(row.age_group || "18-24"),
    evaluationPhase: row.evaluation_phase === "before_redesign" ? "before_redesign" : "after_redesign",
    susAnswers,
    susScore: Number(susScore.toFixed(2)),
    validationAnswers: valAnswers,
    validationAvg: Number(valAvg.toFixed(2)),
    tasksCompleted: Array.isArray(row.tasks_completed) ? row.tasks_completed : [],
    taskCompletionSec:
      typeof row.task_completion_sec === "number" ? row.task_completion_sec : null,
    feedback: String(row.feedback || ""),
    source: "web_form",
  };
}

export async function GET(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json(
      { ok: false, error: "Akses ditolak. Rekap responden SUS khusus Administrator." },
      { status: 401 }
    );
  }

  try {
    const dbRes = await fetchKuesionerResponses(500);
    const localRows = readLocalSusFile();

    const byId = new Map<string, SusResponseRecord>();
    for (const r of (dbRes.rows || []).map(normalizeDbRow)) {
      byId.set(r.id, r);
    }
    for (const r of localRows) {
      if (!byId.has(r.id)) {
        byId.set(r.id, r);
      }
    }

    const responses = Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const summary = computeSusSummary(responses);

    return NextResponse.json({
      ok: true,
      storage: {
        supabaseTableReady: dbRes.tableReady,
        supabaseErrorCode: dbRes.errorCode || null,
        localFileAvailable: process.env.VERCEL !== "1",
      },
      summary,
      responses,
    });
  } catch (err) {
    console.error("Kuesioner GET error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memuat rekap kuesioner SUS." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limitResult = await rateLimitDistributed(`kuesioner:${ip}`, {
      limit: 25,
      windowMs: 60 * 60 * 1000,
    });

    if (!limitResult.success) {
      return NextResponse.json(
        { error: "Terlalu banyak pengiriman kuesioner dari perangkat ini." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || !isValidScaleMap(body.sus, 10, 10) || !isValidScaleMap(body.validation, 3, 4)) {
      return NextResponse.json(
        {
          error:
            "Seluruh 10 pertanyaan SUS dan pertanyaan validasi wajib diisi menggunakan skala 1–5.",
        },
        { status: 400 }
      );
    }

    const susMap = body.sus as Record<number, number>;
    const validationMap = body.validation as Record<number, number>;
    const susScore = computeSusScore(susMap);
    const valValues = Object.values(validationMap).map(Number);
    const validationAvg = Number(
      (valValues.reduce((acc, v) => acc + v, 0) / valValues.length).toFixed(2)
    );

    const respondentName = sanitizePlainText(body.respondentName, 60) || "Anonim";
    const rawRole = sanitizePlainText(body.respondentRole, 60);
    const respondentRole = (RESPONDENT_ROLES as readonly string[]).includes(rawRole)
      ? rawRole
      : rawRole || "Pembeli / Konsumen Online";

    const rawAge = sanitizePlainText(body.ageGroup, 20);
    const ageGroup = (AGE_GROUPS as readonly string[]).includes(rawAge) ? rawAge : "18-24";

    const evaluationPhase: EvaluationPhase =
      body.evaluationPhase === "before_redesign" ? "before_redesign" : "after_redesign";

    const tasksCompleted: string[] = Array.isArray(body.tasksCompleted)
      ? Array.from(
          new Set<string>(
            body.tasksCompleted
              .map((x: unknown) => String(x))
              .filter((t: string) => VALID_TASK_IDS.has(t))
          )
        )
      : [];

    const rawSec = Number(body.taskCompletionSec);
    const taskCompletionSec =
      Number.isFinite(rawSec) && rawSec >= 5 && rawSec <= 3600 ? Math.round(rawSec) : null;

    const feedback = sanitizePlainText(body.feedback, 1000);

    const saved = await saveKuesionerResponse({
      respondentName,
      respondentRole,
      ageGroup,
      evaluationPhase,
      susAnswers: susMap,
      susScore,
      validationAnswers: validationMap,
      validationAvg,
      tasksCompleted,
      taskCompletionSec,
      feedback,
    });

    const record: SusResponseRecord = {
      id: saved.id || `sus_${crypto.randomUUID()}`,
      createdAt: saved.createdAt || new Date().toISOString(),
      respondentName,
      respondentRole,
      ageGroup,
      evaluationPhase,
      susAnswers: susMap,
      susScore,
      validationAnswers: validationMap,
      validationAvg,
      tasksCompleted,
      taskCompletionSec,
      feedback,
      source: "web_form",
    };

    const existingLocal = readLocalSusFile();
    const localWritten = writeLocalSusFile([record, ...existingLocal]);

    return NextResponse.json({
      success: true,
      persisted: saved.persisted || localWritten,
      persistedSupabase: saved.persisted,
      persistedLocal: localWritten,
      susScore,
      grade: getSauroLewisGrade(susScore),
      adjective: getBangorAdjective(susScore),
      acceptability: getAcceptabilityLabel(susScore),
      validationAvg,
      record,
    });
  } catch (err) {
    console.error("Kuesioner API error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan jawaban kuesioner." },
      { status: 500 }
    );
  }
}
