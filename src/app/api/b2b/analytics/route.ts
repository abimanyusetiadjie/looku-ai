import { NextResponse } from "next/server";
import {
  loadB2BAnalyticsReport,
  getAllCompactCatalogSummaries,
} from "@/lib/b2b-analytics";

export const dynamic = "force-dynamic";

export async function GET() {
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
          "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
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
