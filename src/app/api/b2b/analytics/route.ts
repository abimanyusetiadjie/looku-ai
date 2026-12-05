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
    const compact = req.nextUrl.searchParams.get("compact") === "1";
    const fullSummaries = getAllCompactCatalogSummaries();
    const catalogSummaries = compact
      ? fullSummaries.map((s) => ({
          id: s.id,
          name: s.name.length > 72 ? s.name.slice(0, 71) + "…" : s.name,
          brand: s.brand,
          category: s.category,
          subCategory: s.subCategory,
          subgroup: s.subgroup,
          gender: s.gender,
          priceUsd: s.priceUsd,
          rating: s.rating,
          reviewCount: s.reviewCount,
          mlHighDemandProbPct: s.mlHighDemandProbPct,
          mlSegmentName: s.mlSegmentName,
        }))
      : fullSummaries;

    return NextResponse.json(
      {
        ok: true,
        report,
        catalogSummaries,
      },
      {
        headers: {
          "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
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
