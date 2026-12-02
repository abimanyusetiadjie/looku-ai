import { NextRequest, NextResponse } from "next/server";
import { loadRagStore } from "@/lib/rag-engine";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const store = loadRagStore();
    const { searchParams } = new URL(req.url);
    const exactId = (searchParams.get("id") || "").trim();
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const category = (searchParams.get("category") || "all").toLowerCase();
    const gender = (searchParams.get("gender") || "all").toLowerCase();
    const brand = (searchParams.get("brand") || "all").trim().toLowerCase();
    const segment = (searchParams.get("segment") || "all").trim().toLowerCase();
    const sort = (searchParams.get("sort") || "high_demand").toLowerCase();
    const hijabOnly = searchParams.get("hijab") === "true";
    const maxPrice = Number(searchParams.get("maxPrice") || "0");
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || "24")));
    const offset = Math.max(0, Number(searchParams.get("offset") || "0"));

    if (exactId) {
      const found = store.skuById.get(exactId) || null;
      return NextResponse.json({
        totalCatalog: store.skus.length,
        embeddedCount: store.embeddedCount,
        item: found,
      });
    }

    const brands = Array.from(new Set(store.skus.map((s) => s.brand))).sort((a, b) =>
      a.localeCompare(b)
    );

    const segmentCounts: Record<string, number> = {};
    for (const sku of store.skus) {
      const seg = sku.mlSegmentName || "Unassigned";
      segmentCounts[seg] = (segmentCounts[seg] || 0) + 1;
    }
    const segments = Object.keys(segmentCounts).sort((a, b) => segmentCounts[b] - segmentCounts[a]);

    const filtered = store.skus.filter((sku) => {
      if (category !== "all" && sku.category !== category) return false;
      if (gender === "pria" && sku.gender === "wanita") return false;
      if (gender === "wanita" && sku.gender === "pria") return false;
      if (hijabOnly && !sku.hijabFriendly) return false;
      if (brand !== "all" && sku.brand.toLowerCase() !== brand) return false;
      if (segment !== "all" && (sku.mlSegmentName || "").toLowerCase() !== segment) return false;
      if (maxPrice > 0 && sku.priceRp > maxPrice) return false;
      if (q) {
        const hay = `${sku.id} ${sku.name} ${sku.brand} ${sku.colorName} ${sku.material} ${sku.subCategory} ${sku.mlSegmentName || ""} ${sku.occasions.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      if (sort === "reviews") return (b.soldCount || 0) - (a.soldCount || 0);
      if (sort === "rating") return (b.rating || 0) - (a.rating || 0) || (b.soldCount || 0) - (a.soldCount || 0);
      if (sort === "price_asc") return (a.priceRp || 0) - (b.priceRp || 0);
      if (sort === "price_desc") return (b.priceRp || 0) - (a.priceRp || 0);
      // Default: ML High-Demand Probability desc
      return (b.mlHighDemandProb || 0) - (a.mlHighDemandProb || 0) || (b.soldCount || 0) - (a.soldCount || 0);
    });

    return NextResponse.json({
      totalCatalog: store.skus.length,
      embeddedCount: store.embeddedCount,
      matchedCount: sorted.length,
      brands,
      segments,
      segmentCounts,
      items: sorted.slice(offset, offset + limit),
    });
  } catch (error) {
    console.error("Catalog API error:", error);
    return NextResponse.json({ error: "Gagal memuat katalog RAG." }, { status: 500 });
  }
}
