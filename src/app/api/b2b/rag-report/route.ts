import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json(
      { ok: false, error: "Akses ditolak. Laporan evaluasi RAG khusus Administrator." },
      { status: 401 }
    );
  }

  try {
    const root = process.cwd();
    const evalPath = path.join(root, "data", "rag-evaluation-report.json");
    const ingestPath = path.join(root, "data", "rag-ingest-report.json");

    const evaluation = fs.existsSync(evalPath)
      ? JSON.parse(fs.readFileSync(evalPath, "utf-8"))
      : null;
    const ingest = fs.existsSync(ingestPath)
      ? JSON.parse(fs.readFileSync(ingestPath, "utf-8"))
      : null;

    return NextResponse.json(
      { ok: true, evaluation, ingest, evalReport: evaluation, ingestReport: ingest },
      {
        headers: {
          "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (err) {
    console.error("[GET /api/b2b/rag-report] error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memuat laporan evaluasi Hybrid RAG." },
      { status: 500 }
    );
  }
}
