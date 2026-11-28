import { NextRequest, NextResponse } from "next/server";
import { loadRagStore } from "@/lib/rag-engine";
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

const PROMO_NOISE_RE = /\b(wancoy|dennis\s*lim|tank\b|singlet|running|lari|sandal|slide)\b/i;

function computeHarmonyScore(items: RagCatalogSku[]): { score: number; label: string } {
  if (items.length <= 1) return { score: 95, label: "Single Anchor Clean" };

  const families = items.map((i) => i.colorFamily);
  const familyCounts = new Map<string, number>();
  for (const f of families) familyCounts.set(f, (familyCounts.get(f) || 0) + 1);

  const uniqueColors = new Set(items.map((i) => i.colorName)).size;
  const hasNeutralOrDark = families.some((f) => f === "neutral" || f === "dark");
  const accentCount = familyCounts.get("accent") || 0;
  const earthCount = familyCounts.get("earth") || 0;
  const pastelCount = familyCounts.get("pastel") || 0;

  let score = 84;
  if (hasNeutralOrDark) score += 8;
  if (uniqueColors >= 2 && uniqueColors <= 3) score += 6;
  else if (uniqueColors === 1) score += 2;
  else if (uniqueColors >= 4) score -= 4;

  if (accentCount <= 1) score += 2;
  else score -= 12;

  if (earthCount > 0 && pastelCount > 0 && accentCount > 0) score -= 8;

  const clamped = Math.max(72, Math.min(99, score));
  let label = "Balanced Neutral Harmony";
  if (earthCount >= 2) label = "Earthy Warm Minimalist";
  else if (families.every((f) => f === "dark" || f === "neutral")) label = "Monochrome Editorial";
  else if (pastelCount >= 1 && hasNeutralOrDark) label = "Soft Contemporary Contrast";
  else if (accentCount === 1 && hasNeutralOrDark) label = "Accent Focal Balance";

  return { score: clamped, label };
}

function pairColorCompatibility(a: RagColorFamily, b: RagColorFamily): number {
  if (a === "neutral" || b === "neutral") return 1.0;
  if (a === "dark" || b === "dark") return 0.94;
  if (a === b) return 0.88;
  if ((a === "earth" && b === "pastel") || (a === "pastel" && b === "earth")) return 0.78;
  if (a === "accent" && b === "accent") return 0.35;
  return 0.72;
}

function genderMatches(sku: RagCatalogSku, gender: "pria" | "wanita" | "hijab"): boolean {
  if (gender === "pria") return sku.gender === "pria" || sku.gender === "unisex";
  if (gender === "hijab") return (sku.gender === "wanita" || sku.gender === "unisex") && sku.hijabFriendly;
  return sku.gender === "wanita" || sku.gender === "unisex";
}

export async function POST(req: NextRequest) {
  const t0 = performance.now();
  try {
    const body = (await req.json().catch(() => ({}))) as ShuffleRequestBody;
    const gender: "pria" | "wanita" | "hijab" =
      body.gender === "pria" || body.gender === "wanita" || body.gender === "hijab"
        ? body.gender
        : "hijab";
    const occasion = body.occasion || "bebas";
    const maxBudgetRp =
      typeof body.maxBudgetRp === "number" && body.maxBudgetRp > 0 ? body.maxBudgetRp : null;
    const lockedSlots = body.lockedSlots || {};
    const excludeSet = new Set(Array.isArray(body.excludeSkuIds) ? body.excludeSkuIds : []);

    const store = loadRagStore();

    // Stage 1: Hard Metadata Filter (Gender + Hijab Compliance)
    const eligiblePool = store.skus.filter((sku) => genderMatches(sku, gender));

    // Resolve locked SKUs first
    const chosen: Partial<Record<RagSkuCategory, RagCatalogSku>> = {};
    for (const [slotKey, skuId] of Object.entries(lockedSlots)) {
      if (!skuId) continue;
      const found = store.skuById.get(skuId);
      if (found) {
        chosen[slotKey as RagSkuCategory] = found;
      }
    }

    // Determine whether anchor top is a dress (if dress -> skip bawahan and add aksesoris bag!)
    const lockedTop = chosen.atasan;
    const isDressLocked = lockedTop?.subCategory === "dress";

    // Decide initial active slot sequence
    let slotOrder: RagSkuCategory[] = isDressLocked
      ? ["atasan", "outer_hijab", "sepatu", "aksesoris"]
      : ["atasan", "bawahan", "outer_hijab", "sepatu"];

    // For non-hijab pria/wanita, if a locked aksesoris exists, include it cleanly
    if (chosen.aksesoris && !slotOrder.includes("aksesoris")) {
      slotOrder = ["atasan", "bawahan", "sepatu", "aksesoris"];
    }

    const slotBudgetWeights: Record<RagSkuCategory, number> = {
      atasan: 0.28,
      bawahan: 0.25,
      outer_hijab: gender === "hijab" ? 0.16 : 0.27,
      sepatu: 0.30,
      aksesoris: 0.20,
    };

    const pickSlot = (slot: RagSkuCategory, remainingBudget: number | null, remainingWeight: number) => {
      let pool = eligiblePool.filter((sku) => sku.category === slot);

      // Clean aesthetic guard: avoid promo cover / running shoes / tank tops unless no alternative
      const cleanPool = pool.filter((sku) => !PROMO_NOISE_RE.test(sku.name));
      if (cleanPool.length >= 4) pool = cleanPool;

      // For Hijab mode, outer_hijab slot MUST prioritize real Hijab headwear
      if (gender === "hijab" && slot === "outer_hijab") {
        const hijabs = pool.filter((sku) => sku.subCategory === "hijab");
        if (hijabs.length >= 3) pool = hijabs;
      }

      // For Pria/Wanita non-hijab, outer_hijab slot should NEVER pick a headscarf
      if (gender !== "hijab" && slot === "outer_hijab") {
        const nonHijabOuter = pool.filter((sku) => sku.subCategory !== "hijab");
        if (nonHijabOuter.length >= 3) pool = nonHijabOuter;
      }

      // If bawahan is already locked, avoid picking a dress in atasan
      if (slot === "atasan" && chosen.bawahan) {
        const nonDress = pool.filter((sku) => sku.subCategory !== "dress");
        if (nonDress.length >= 4) pool = nonDress;
      }

      // For formal/kantor occasion, prefer clean formal/smart silhouettes
      if (occasion === "kantor" && slot === "outer_hijab" && gender !== "hijab") {
        const smartOuter = pool.filter(
          (sku) => !/\b(hoodie|tracksuit|windbreaker|coach)\b/i.test(sku.name)
        );
        if (smartOuter.length >= 3) pool = smartOuter;
      }

      const anchors = Object.values(chosen).filter(Boolean) as RagCatalogSku[];
      const targetSlotCap =
        remainingBudget && remainingBudget > 0
          ? Math.round((remainingBudget * slotBudgetWeights[slot]) / Math.max(0.15, remainingWeight))
          : null;

      const scored = pool.map((sku) => {
        let score = 0.5;

        // Occasion alignment
        if (occasion !== "bebas") {
          score += sku.occasions.includes(occasion) ? 0.32 : -0.06;
        }

        // Cross-slot Color Harmony against already chosen/locked items
        if (anchors.length > 0) {
          const avgCompat =
            anchors.reduce((acc, a) => acc + pairColorCompatibility(sku.colorFamily, a.colorFamily), 0) /
            anchors.length;
          score += avgCompat * 0.42;
          // Reward slight variety in colorName when anchoring
          if (anchors.every((a) => a.colorName !== sku.colorName)) score += 0.05;
        } else if (sku.colorFamily === "neutral" || sku.colorFamily === "earth" || sku.colorFamily === "dark") {
          score += 0.14;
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

        // Small controlled stochastic jitter inside top tier for genuine Smart Shuffle variety
        score += Math.random() * 0.22;

        return { sku, score };
      });

      scored.sort((a, b) => b.score - a.score);
      // Sample randomly among top 5 highest-scoring harmonious candidates
      const topPool = scored.slice(0, Math.min(5, scored.length));
      if (topPool.length === 0) return null;
      return topPool[Math.floor(Math.random() * topPool.length)].sku;
    };

    // Run Stage 2 & 3 assembly across active slots
    let spentLocked = Object.values(chosen).reduce((acc, item) => acc + (item?.priceRp || 0), 0);
    let remainingSlots = slotOrder.filter((s) => !chosen[s]);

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

        // If atasan picked a dress dynamically, swap bawahan out for aksesoris bag!
        if (slot === "atasan" && picked.subCategory === "dress" && !chosen.bawahan) {
          slotOrder = ["atasan", "outer_hijab", "sepatu", "aksesoris"];
          remainingSlots = slotOrder.filter((s) => !chosen[s]);
          idx = -1; // restart loop for updated remainingSlots cleanly
        }
      }
    }

    // Strict Budget Knapsack Repair if total exceeds maxBudgetRp (only on unlocked slots)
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
          let cheaperPool = eligiblePool.filter(
            (sku) =>
              sku.category === slot &&
              sku.priceRp <= allowedMax &&
              !PROMO_NOISE_RE.test(sku.name) &&
              (gender === "hijab" && slot === "outer_hijab" ? sku.subCategory === "hijab" : true) &&
              (gender !== "hijab" && slot === "outer_hijab" ? sku.subCategory !== "hijab" : true)
          );
          if (cheaperPool.length === 0) {
            cheaperPool = eligiblePool
              .filter(
                (sku) =>
                  sku.category === slot &&
                  (gender === "hijab" && slot === "outer_hijab" ? sku.subCategory === "hijab" : true) &&
                  (gender !== "hijab" && slot === "outer_hijab" ? sku.subCategory !== "hijab" : true)
              )
              .sort((a, b) => a.priceRp - b.priceRp);
          } else {
            cheaperPool.sort((a, b) => b.priceRp - a.priceRp); // best quality within budget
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
    const harmony = computeHarmonyScore(finalItems);
    const ragLatencyMs = Number((performance.now() - t0).toFixed(2));

    return NextResponse.json({
      activeSlots: slotOrder,
      items: chosen,
      totalPriceRp,
      colorHarmonyScore: harmony.score,
      colorHarmonyLabel: harmony.label,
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
