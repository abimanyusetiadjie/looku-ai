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

    const filtered = store.skus.filter((sku) => {
      if (category !== "all" && sku.category !== category) return false;
      if (gender === "pria" && sku.gender === "wanita") return false;
      if (gender === "wanita" && sku.gender === "pria") return false;
      if (hijabOnly && !sku.hijabFriendly) return false;
      if (brand !== "all" && sku.brand.toLowerCase() !== brand) return false;
      if (maxPrice > 0 && sku.priceRp > maxPrice) return false;
      if (q) {
        const hay = `${sku.name} ${sku.brand} ${sku.colorName} ${sku.material} ${sku.subCategory} ${sku.occasions.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return NextResponse.json({
      totalCatalog: store.skus.length,
      embeddedCount: store.embeddedCount,
      matchedCount: filtered.length,
      brands,
      items: filtered.slice(offset, offset + limit),
    });
  } catch (error) {
    console.error("Catalog API error:", error);
    return NextResponse.json({ error: "Gagal memuat katalog RAG." }, { status: 500 });
  }
}
