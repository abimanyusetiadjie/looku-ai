import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { loadRagStore } from "@/lib/rag-engine";

export const dynamic = "force-dynamic";

function csvEscape(value: unknown): string {
  const s = String(value ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json(
      { error: "Unauthorized. Sesi Admin diperlukan." },
      { status: 401 }
    );
  }

  try {
    const store = loadRagStore();
    const header = [
      "sku_id",
      "parent_asin",
      "brand",
      "name",
      "category",
      "subgroup",
      "gender",
      "hijab_friendly",
      "price_usd",
      "price_idr",
      "rating",
      "review_count",
      "ml_predicted_reviews_oof",
      "ml_high_demand_prob_pct",
      "ml_kmeans_segment",
      "product_url",
    ];

    const rows = store.skus.map((sku) =>
      [
        sku.id,
        sku.parentAsin || sku.id,
        sku.brand,
        sku.name,
        sku.category,
        sku.subgroup || sku.subCategory,
        sku.gender,
        sku.hijabFriendly ? "true" : "false",
        sku.priceUsd ?? Number((sku.priceRp / 16000).toFixed(2)),
        sku.priceRp,
        sku.rating,
        sku.soldCount,
        sku.mlPredictedReviews ?? "",
        typeof sku.mlHighDemandProb === "number" ? Math.round(sku.mlHighDemandProb * 100) : "",
        sku.mlSegmentName || "",
        sku.productUrl || "",
      ]
        .map(csvEscape)
        .join(",")
    );

    const content = [header.join(","), ...rows].join("\n");
    return new NextResponse(content, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="AUDIT_KATALOG_1000_SKU_LOOKU_B2B.csv"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Admin CSV audit error:", error);
    return NextResponse.json(
      { error: "Gagal menghasilkan berkas CSV audit katalog 1.000 SKU." },
      { status: 500 }
    );
  }
}
