import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json(
      { error: "Unauthorized. Sesi Admin diperlukan." },
      { status: 401 }
    );
  }

  const csvPath = path.join(process.cwd(), "data", "AUDIT_KATALOG_322_LOOKU.csv");
  if (!fs.existsSync(csvPath)) {
    return NextResponse.json(
      { error: "Berkas audit internal tidak ditemukan di server." },
      { status: 404 }
    );
  }

  const content = fs.readFileSync(csvPath, "utf8");
  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="AUDIT_KATALOG_322_LOOKU.csv"',
      "Cache-Control": "private, no-store",
    },
  });
}
