import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  loadB2BAnalyticsReport,
  getAllCompactCatalogSummaries,
} from "@/lib/b2b-analytics";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json(
      { ok: false, error: "Akses ditolak. Endpoint analitik BI khusus Administrator." },
      { status: 401 }
    );
  }

  try {
    const report = loadB2BAnalyticsReport();
    const catalogSummaries = getAllCompactCatalogSummaries();

    return NextResponse.json(
      {
        ok: true,
        report,
        catalogSummaries,
      },
      {
        headers: {
          "Cache-Control": "private, max-age=60",
        },
      }
    );
  } catch (err: any) {
    console.error("[/api/b2b/analytics] error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memuat data analitik B2B." },
      { status: 500 }
    );
  }
}
