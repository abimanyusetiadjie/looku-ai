import { NextRequest, NextResponse } from "next/server";
import { loadRagStore } from "@/lib/rag-engine";
import { classifyGarmentProfile, passesStrictGender } from "@/lib/outfit-compatibility";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const store = loadRagStore();
    const { searchParams } = new URL(req.url);
    const exactId = (searchParams.get("id") || "").trim();
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const category = (searchParams.get("category") || "all").toLowerCase();
    const subCategory = (searchParams.get("subCategory") || "all").toLowerCase();
    const gender = (searchParams.get("gender") || "all").toLowerCase();
    const brand = (searchParams.get("brand") || "all").trim().toLowerCase();
    const segment = (searchParams.get("segment") || "all").trim().toLowerCase();
    const occasion = (searchParams.get("occasion") || "all").trim().toLowerCase();
    const colorFamily = (searchParams.get("colorFamily") || "all").trim().toLowerCase();
    const sort = (searchParams.get("sort") || "high_demand").toLowerCase();
    const hijabOnly = searchParams.get("hijab") === "true" || gender === "hijab";
    const cleanOnly = searchParams.get("clean") === "true";
    const minPrice = Number(searchParams.get("minPrice") || "0");
    const maxPrice = Number(searchParams.get("maxPrice") || "0");
    const minRating = Number(searchParams.get("minRating") || "0");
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

    // Dynamic category counts (respecting gender/search so users never hit empty dead-ends)
    const categoryCounts: Record<string, number> = {};
    const subCategoryCounts: Record<string, number> = {};
    const segmentCounts: Record<string, number> = {};
    const contextualBrandsSet = new Set<string>();

    for (const sku of store.skus) {
      const seg = sku.mlSegmentName || "Unassigned";
      segmentCounts[seg] = (segmentCounts[seg] || 0) + 1;

      if (cleanOnly && !classifyGarmentProfile(sku).isComplementEligible) continue;

      const matchesGender =
        gender === "all" ||
        (gender === "hijab" && passesStrictGender(sku, "hijab")) ||
        (gender === "pria" && (cleanOnly ? passesStrictGender(sku, "pria") : sku.gender !== "wanita")) ||
        (gender === "wanita" && (cleanOnly ? passesStrictGender(sku, "wanita") : sku.gender !== "pria"));

      if (matchesGender) {
        categoryCounts[sku.category] = (categoryCounts[sku.category] || 0) + 1;
        if (category === "all" || sku.category === category) {
          subCategoryCounts[sku.subCategory] = (subCategoryCounts[sku.subCategory] || 0) + 1;
          if (subCategory === "all" || sku.subCategory === subCategory) {
            contextualBrandsSet.add(sku.brand);
          }
        }
      }
    }

    const brands = Array.from(contextualBrandsSet).sort((a, b) => a.localeCompare(b));
    const segments = Object.keys(segmentCounts).sort((a, b) => segmentCounts[b] - segmentCounts[a]);

    const filtered = store.skus.filter((sku) => {
      if (cleanOnly && !classifyGarmentProfile(sku).isComplementEligible) return false;
      if (category !== "all" && sku.category !== category) return false;
      if (subCategory !== "all" && sku.subCategory !== subCategory) return false;
      if (gender === "hijab") {
        if (!passesStrictGender(sku, "hijab")) return false;
      } else if (gender === "pria") {
        if (cleanOnly ? !passesStrictGender(sku, "pria") : sku.gender === "wanita") return false;
      } else if (gender === "wanita") {
        if (cleanOnly ? !passesStrictGender(sku, "wanita") : sku.gender === "pria") return false;
      }
      if (hijabOnly && !passesStrictGender(sku, "hijab")) return false;
      if (brand !== "all" && sku.brand.toLowerCase() !== brand) return false;
      if (segment !== "all" && (sku.mlSegmentName || "").toLowerCase() !== segment) return false;
      if (occasion !== "all" && !(sku.occasions || []).includes(occasion)) return false;
      if (colorFamily !== "all" && (sku.colorFamily || "").toLowerCase() !== colorFamily) return false;
      if (minPrice > 0 && sku.priceRp < minPrice) return false;
      if (maxPrice > 0 && sku.priceRp > maxPrice) return false;
      if (minRating > 0 && (sku.rating || 0) < minRating) return false;
      if (q) {
        const hay = `${sku.id} ${sku.name} ${sku.brand} ${sku.colorName} ${sku.material} ${sku.subCategory} ${sku.subgroup || ""} ${sku.mlSegmentName || ""} ${(sku.occasions || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      if (sort === "reviews") return (b.soldCount || 0) - (a.soldCount || 0);
      if (sort === "rating")
        return (b.rating || 0) - (a.rating || 0) || (b.soldCount || 0) - (a.soldCount || 0);
      if (sort === "price_asc") return (a.priceRp || 0) - (b.priceRp || 0);
      if (sort === "price_desc") return (b.priceRp || 0) - (a.priceRp || 0);
      // Default: Popularity / High-Demand score desc
      return (b.mlHighDemandProb || 0) - (a.mlHighDemandProb || 0) || (b.soldCount || 0) - (a.soldCount || 0);
    });

    return NextResponse.json({
      totalCatalog: store.skus.length,
      embeddedCount: store.embeddedCount,
      matchedCount: sorted.length,
      brands,
      segments,
      segmentCounts,
      categoryCounts,
      subCategoryCounts,
      items: sorted.slice(offset, offset + limit),
    });
  } catch (error) {
    console.error("Catalog API error:", error);
    return NextResponse.json({ error: "Gagal memuat katalog RAG." }, { status: 500 });
  }
}
