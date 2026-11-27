import { NextRequest, NextResponse } from "next/server";
import { getClientIp, rateLimitDistributed } from "@/lib/rate-limit";
import { sanitizePlainText } from "@/lib/security";
import { saveKuesionerResponse } from "@/lib/supabase";

function isValidScaleMap(obj: unknown, expectedCount: number): obj is Record<string, number> {
  if (!obj || typeof obj !== "object") return false;
  const entries = Object.entries(obj as Record<string, unknown>);
  if (entries.length !== expectedCount) return false;
  return entries.every(([, val]) => Number.isInteger(val) && (val as number) >= 1 && (val as number) <= 5);
}

function computeSusScore(sus: Record<string, number>): number {
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const score = Number(sus[String(i)] ?? sus[i as unknown as string] ?? 3);
    // Odd items (index 0,2,4,6,8): score - 1; Even items (1,3,5,7,9): 5 - score
    sum += i % 2 === 0 ? score - 1 : 5 - score;
  }
  return Number((sum * 2.5).toFixed(2));
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limitResult = await rateLimitDistributed(`kuesioner:${ip}`, {
      limit: 10,
      windowMs: 60 * 60 * 1000,
    });

    if (!limitResult.success) {
      return NextResponse.json(
        { error: "Terlalu banyak pengiriman kuesioner dari perangkat ini." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || !isValidScaleMap(body.sus, 10) || !isValidScaleMap(body.validation, 3)) {
      return NextResponse.json(
        { error: "Seluruh pertanyaan SUS (10) dan Validasi AI (3) wajib diisi skala 1–5." },
        { status: 400 }
      );
    }

    const susMap = body.sus as Record<string, number>;
    const validationMap = body.validation as Record<string, number>;
    const susScore = computeSusScore(susMap);
    const valValues = Object.values(validationMap);
    const validationAvg = Number(
      (valValues.reduce((acc: number, v: number) => acc + Number(v), 0) / valValues.length).toFixed(2)
    );
    const feedback = sanitizePlainText(body.feedback, 1000);

    const saved = await saveKuesionerResponse({
      susAnswers: susMap,
      susScore,
      validationAnswers: validationMap,
      validationAvg,
      feedback,
    });

    return NextResponse.json({
      success: true,
      persisted: saved.persisted,
      susScore,
      validationAvg,
    });
  } catch (err) {
    console.error("Kuesioner API error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan jawaban kuesioner." },
      { status: 500 }
    );
  }
}
