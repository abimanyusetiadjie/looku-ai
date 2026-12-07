import { NextRequest, NextResponse } from "next/server";
import {
  computeOutfitCoherenceScore,
  getCanonicalHonestColor,
  getGarmentFormalityLevel,
  inferEffectiveGender,
  loadRagStore,
  passesOccasionFilter,
  passesUniversalHygiene,
} from "@/lib/rag-engine";
import type { RagCatalogSku, RagColorFamily, RagSkuCategory } from "@/lib/rag-types";

export const dynamic = "force-dynamic";

interface ShuffleRequestBody {
  gender?: "pria" | "wanita" | "hijab";
  occasion?: "bebas" | "kuliah" | "kantor" | "hangout" | "kondangan";
  maxBudgetRp?: number | null;
  lockedSlots?: Partial<Record<RagSkuCategory, string>>;
  excludeSkuIds?: string[];
  preferredColorFamily?: RagColorFamily | null;
}

function pairHonestColorCompatibility(a: RagCatalogSku, b: RagCatalogSku): number {
  const ca = getCanonicalHonestColor(a).canonical;
  const cb = getCanonicalHonestColor(b).canonical;
  if (!ca || !cb) return 0.85;
  const neutrals = new Set(["Black", "White / Ivory", "Beige / Sand", "Charcoal / Gray", "Navy", "Brown / Earth"]);
  if (neutrals.has(ca) || neutrals.has(cb)) {
    return ca === cb ? 0.78 : 1.0;
  }
  if (ca === cb) return 0.72;
  return 0.65;
}

function passesStrictGender(sku: RagCatalogSku, gender: "pria" | "wanita"): boolean {
  const eff = inferEffectiveGender(sku);
  const name = sku.name || "";
  if (gender === "pria") {
    if (eff === "wanita" || sku.gender === "wanita") return false;
    if (
      /\b(hijab|pashmina|voal|bergo|mules|heels|stiletto|ballet flat|blouse|tunik|tunic|rok|kulot|skirt|camisole|spaghetti strap|leggings?|maternity)\b/i.test(name) ||
      /\bdress(?!\s+(?:shirt|pant|pants|shoe|shoes|trouser|trousers|belt|boot|boots|ankle|loafer|oxford|vest|jacket|coat|suit|casual))\b/i.test(name)
    ) {
      return false;
    }
    return true;
  }
  if (eff === "pria" || sku.gender === "pria") return false;
  if (/(?:^|[^a-z])(?:men'?s|mens|gentleman|koko|boxers?)\b/i.test(name)) return false;
  return true;
}

export async function POST(req: NextRequest) {
  const t0 = performance.now();
  try {
    const body = (await req.json().catch(() => ({}))) as ShuffleRequestBody;
    const gender: "pria" | "wanita" = body.gender === "pria" ? "pria" : "wanita";
    const occasion = body.occasion || "bebas";
    const maxBudgetRp =
      typeof body.maxBudgetRp === "number" && body.maxBudgetRp > 0 ? body.maxBudgetRp : null;
    const lockedSlots = body.lockedSlots || {};
    const excludeSet = new Set(Array.isArray(body.excludeSkuIds) ? body.excludeSkuIds : []);

    const store = loadRagStore();

    // Resolve locked SKUs first
    const chosen: Partial<Record<RagSkuCategory, RagCatalogSku>> = {};
    for (const [slotKey, skuId] of Object.entries(lockedSlots)) {
      if (!skuId) continue;
      const found = store.skuById.get(skuId);
      if (found) {
        chosen[slotKey as RagSkuCategory] = found;
      }
    }

    // Determine whether anchor top is a dress/one-piece (if dress -> skip bawahan and add aksesoris!)
    const lockedTop = chosen.atasan;
    const isDressLocked =
      lockedTop?.subCategory === "dress" ||
      Boolean(lockedTop && /\b(jumpsuits?|rompers?|maxi dress|midi dress|sundress|gown)\b/i.test(lockedTop.name));

    let slotOrder: RagSkuCategory[] = isDressLocked
      ? ["atasan", "outer_hijab", "sepatu", "aksesoris"]
      : ["atasan", "bawahan", "outer_hijab", "sepatu"];

    if (chosen.aksesoris && !slotOrder.includes("aksesoris")) {
      slotOrder = ["atasan", "bawahan", "sepatu", "aksesoris"];
    }

    const mappedOccasions =
      occasion === "kantor"
        ? ["kantor", "smart_casual"]
        : occasion === "kondangan"
        ? ["kondangan", "formal"]
        : occasion === "bebas"
        ? ["daily", "hangout"]
        : [occasion];

    const hygieneCtx = {
      rawQuery: occasion === "bebas" ? "outfit harian" : `outfit ${occasion}`,
      occasions: mappedOccasions,
      neededSlots: slotOrder,
      requestedSubCategories: undefined,
    };

    // Stage 1: Shared Universal Garment Hygiene + Bilingual Gender Purity
    const eligiblePool = store.skus.filter(
      (sku) => passesStrictGender(sku, gender) && passesUniversalHygiene(sku, hygieneCtx)
    );

    const slotBudgetWeights: Record<RagSkuCategory, number> = {
      atasan: 0.28,
      bawahan: 0.25,
      outer_hijab: 0.27,
      sepatu: 0.30,
      aksesoris: 0.20,
    };

    const getOccasionSafeSlotPool = (slot: RagSkuCategory) => {
      let pool = eligiblePool.filter((sku) => sku.category === slot);
      if (slot === "outer_hijab") {
        const outerItems = pool.filter((sku) => sku.subCategory !== "hijab");
        if (outerItems.length >= 3) pool = outerItems;
      }
      if (occasion !== "bebas") {
        const occPool = pool.filter((sku) => passesOccasionFilter(sku, { occasions: mappedOccasions }));
        if (occPool.length >= 2) pool = occPool;
      }
      return pool;
    };

    const pickSlot = (slot: RagSkuCategory, remainingBudget: number | null, remainingWeight: number) => {
      let pool = getOccasionSafeSlotPool(slot);

      // If bawahan is active/locked, avoid picking a dress/jumpsuit in atasan
      if (slot === "atasan" && (chosen.bawahan || slotOrder.includes("bawahan"))) {
        const nonDress = pool.filter(
          (sku) =>
            sku.subCategory !== "dress" &&
            !/\b(jumpsuits?|rompers?|maxi dress|midi dress|sundress|gown)\b/i.test(sku.name)
        );
        if (nonDress.length >= 4) pool = nonDress;
      }

      const anchors = Object.values(chosen).filter(Boolean) as RagCatalogSku[];
      const targetSlotCap =
        remainingBudget && remainingBudget > 0
          ? Math.round((remainingBudget * slotBudgetWeights[slot]) / Math.max(0.15, remainingWeight))
          : null;

      const scored = pool.map((sku) => {
        let score = 0.5;

        // Occasion alignment + formal silhouette bonus
        if (occasion !== "bebas") {
          score += mappedOccasions.some((o) => sku.occasions.includes(o)) ? 0.30 : -0.05;
          if (occasion === "kantor" || occasion === "kondangan") {
            const fLevel = getGarmentFormalityLevel(sku);
            if (fLevel >= 2) score += 0.20;
            else if (fLevel === 0) score -= 0.35;
          }
        }

        // Cross-slot Honest Color Harmony & Formality Coherence against already chosen/locked items
        if (anchors.length > 0) {
          const avgCompat =
            anchors.reduce((acc, a) => acc + pairHonestColorCompatibility(sku, a), 0) /
            anchors.length;
          score += avgCompat * 0.36;

          const skuFormality = getGarmentFormalityLevel(sku);
          const avgSpread =
            anchors.reduce((acc, a) => acc + Math.abs(skuFormality - getGarmentFormalityLevel(a)), 0) /
            anchors.length;
          if (avgSpread <= 1) score += 0.18;
          else if (avgSpread >= 2) score -= 0.25;

          // Slight variety bonus for distinct brands
          if (anchors.every((a) => a.brand.toLowerCase() !== sku.brand.toLowerCase())) {
            score += 0.05;
          }
        } else if (sku.colorFamily === "neutral" || sku.colorFamily === "earth" || sku.colorFamily === "dark") {
          score += 0.12;
        }

        // Budget-Aware RAG scoring
        if (remainingBudget !== null) {
          if (sku.priceRp <= remainingBudget && (!targetSlotCap || sku.priceRp <= targetSlotCap * 1.15)) {
            score += 0.45;
          } else if (sku.priceRp <= remainingBudget) {
            score += 0.12;
          } else {
            score -= 0.85;
          }
        }

        // Novelty penalty for previously rolled SKUs so every shuffle feels genuinely fresh
        if (excludeSet.has(sku.id)) score -= 0.48;

        // Controlled stochastic jitter inside top tier for genuine Smart Shuffle variety
        score += Math.random() * 0.20;

        return { sku, score };
      });

      scored.sort((a, b) => b.score - a.score);
      const topPool = scored.slice(0, Math.min(5, scored.length));
      if (topPool.length === 0) return null;
      return topPool[Math.floor(Math.random() * topPool.length)].sku;
    };

    // Run Stage 2 & 3 assembly across active slots
    let spentLocked = Object.values(chosen).reduce((acc, item) => acc + (item?.priceRp || 0), 0);
    const remainingSlots = slotOrder.filter((s) => !chosen[s]);

    for (let idx = 0; idx < remainingSlots.length; idx++) {
      const slot = remainingSlots[idx];
      const remWeight = remainingSlots
        .slice(idx)
        .reduce((acc, s) => acc + slotBudgetWeights[s], 0);
      const remBudget = maxBudgetRp ? Math.max(50000, maxBudgetRp - spentLocked) : null;

      const picked = pickSlot(slot, remBudget, remWeight);
      if (picked) {
        chosen[slot] = picked;
        spentLocked += picked.priceRp;
      }
    }

    // Strict Budget Knapsack Repair if total exceeds maxBudgetRp (preserves hygiene & occasion safety!)
    if (maxBudgetRp) {
      let total = slotOrder.reduce((acc, s) => acc + (chosen[s]?.priceRp || 0), 0);
      if (total > maxBudgetRp) {
        const unlocked = slotOrder
          .filter((s) => !lockedSlots[s] && chosen[s])
          .sort((a, b) => (chosen[b]?.priceRp || 0) - (chosen[a]?.priceRp || 0));

        for (const slot of unlocked) {
          if (total <= maxBudgetRp) break;
          const current = chosen[slot]!;
          const otherTotal = total - current.priceRp;
          const allowedMax = maxBudgetRp - otherTotal;
          const safePool = getOccasionSafeSlotPool(slot);
          let cheaperPool = safePool.filter((sku) => sku.priceRp <= allowedMax);
          if (cheaperPool.length === 0) {
            cheaperPool = [...safePool].sort((a, b) => a.priceRp - b.priceRp);
          } else {
            cheaperPool.sort((a, b) => b.priceRp - a.priceRp);
          }
          if (cheaperPool[0]) {
            chosen[slot] = cheaperPool[0];
            total = slotOrder.reduce((acc, s) => acc + (chosen[s]?.priceRp || 0), 0);
          }
        }
      }
    }

    const finalItems = slotOrder.map((s) => chosen[s]).filter(Boolean) as RagCatalogSku[];
    const totalPriceRp = finalItems.reduce((sum, it) => sum + it.priceRp, 0);
    const coherence = computeOutfitCoherenceScore(finalItems);
    const ragLatencyMs = Number((performance.now() - t0).toFixed(2));

    return NextResponse.json({
      activeSlots: slotOrder,
      items: chosen,
      totalPriceRp,
      colorHarmonyScore: coherence.score,
      colorHarmonyLabel: coherence.label,
      budgetSatisfied: maxBudgetRp ? totalPriceRp <= maxBudgetRp : true,
      ragLatencyMs,
      poolSize: eligiblePool.length,
      catalogSize: store.skus.length,
    });
  } catch (error) {
    console.error("Studio Smart Shuffle API error:", error);
    return NextResponse.json({ error: "Gagal meracik Acak Serasi AI." }, { status: 500 });
  }
}
