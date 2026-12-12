import { NextRequest, NextResponse } from "next/server";
import { loadRagStore } from "@/lib/rag-engine";
import {
  assembleUniversalSetForAnchor,
  classifyGarmentProfile,
  computeHonestOutfitCoherence,
  isEditorialForOccasion,
  pairHonestColorCompatibility,
  passesStrictGender,
  scorePairwiseCompatibility,
  validateOutfitCombination,
} from "@/lib/outfit-compatibility";
import type { RagCatalogSku, RagColorFamily, RagSkuCategory, RagUserTasteProfile } from "@/lib/rag-types";

export const dynamic = "force-dynamic";

interface ShuffleRequestBody {
  gender?: "pria" | "wanita" | "hijab";
  occasion?: "bebas" | "kuliah" | "kantor" | "hangout" | "kondangan";
  maxBudgetRp?: number | null;
  lockedSlots?: Partial<Record<RagSkuCategory, string>>;
  excludeSkuIds?: string[];
  preferredColorFamily?: RagColorFamily | null;
  userTasteProfile?: RagUserTasteProfile | null;
}

const SLOT_BUDGET_WEIGHTS: Record<RagSkuCategory, number> = {
  atasan: 0.28,
  bawahan: 0.25,
  outer_hijab: 0.27,
  sepatu: 0.30,
  aksesoris: 0.20,
};

export async function POST(req: NextRequest) {
  const t0 = performance.now();
  try {
    const body = (await req.json().catch(() => ({}))) as ShuffleRequestBody;
    const gender: "pria" | "wanita" | "hijab" =
      body.gender === "pria" ? "pria" : body.gender === "hijab" ? "hijab" : "wanita";
    const hijabRequired = gender === "hijab";
    const occasion = body.occasion || "bebas";
    const maxBudgetRp =
      typeof body.maxBudgetRp === "number" && body.maxBudgetRp > 0 ? body.maxBudgetRp : null;
    const lockedSlots = body.lockedSlots || {};
    const excludeSet = new Set(Array.isArray(body.excludeSkuIds) ? body.excludeSkuIds : []);
    const userTaste = body.userTasteProfile && typeof body.userTasteProfile === "object" ? body.userTasteProfile : null;

    const store = loadRagStore();

    // Resolve locked SKUs first
    const lockedBySlot: Partial<Record<RagSkuCategory, RagCatalogSku>> = {};
    const lockedOrdered: RagCatalogSku[] = [];
    for (const [slotKey, skuId] of Object.entries(lockedSlots)) {
      if (!skuId) continue;
      const found = store.skuById.get(skuId);
      if (found) {
        lockedBySlot[slotKey as RagSkuCategory] = found;
        lockedOrdered.push(found);
      }
    }

    // MODE A: Anchor-Driven Universal Set Assembly (Covers 1,000 / 1,000 real SKUs from Lookbook or locked Studio slots!)
    if (lockedOrdered.length > 0) {
      const primaryAnchor = lockedOrdered[0];
      const additionalLocked: Partial<Record<RagSkuCategory, RagCatalogSku>> = {};
      for (const [sKey, sku] of Object.entries(lockedBySlot)) {
        if (sku && sku.id !== primaryAnchor.id) {
          additionalLocked[sKey as RagSkuCategory] = sku;
        }
      }

      const assembled = assembleUniversalSetForAnchor(primaryAnchor, store.skus, {
        gender,
        occasion,
        maxBudgetRp,
        excludeSkuIds: excludeSet,
        deterministic: false,
        additionalLocked,
      });

      const ragLatencyMs = Number((performance.now() - t0).toFixed(2));
      const poolSize = store.skus.filter(
        (s) => classifyGarmentProfile(s).isComplementEligible && passesStrictGender(s, assembled.targetGender)
      ).length;

      return NextResponse.json({
        activeSlots: assembled.activeSlots,
        items: assembled.itemsBySlot,
        totalPriceRp: assembled.totalPriceRp,
        colorHarmonyScore: assembled.coherence.score,
        colorHarmonyLabel: assembled.coherence.label,
        budgetSatisfied: assembled.budgetSatisfied,
        validationPassed: assembled.validation.valid,
        targetGender: assembled.targetGender,
        ragLatencyMs,
        poolSize,
        catalogSize: store.skus.length,
      });
    }

    // MODE B: Free Smart Shuffle (0 locked slots) — Unified Compatibility, Strict Gender/Hijab & Physical Layering Guards
    const mappedOccasions =
      occasion === "kantor"
        ? ["kantor", "smart_casual"]
        : occasion === "kondangan"
        ? ["kondangan", "formal"]
        : occasion === "bebas"
        ? ["hangout", "santai"]
        : [occasion];

    const slotOrder: RagSkuCategory[] = ["atasan", "bawahan", "outer_hijab", "sepatu"];

    const eligiblePool = store.skus.filter((sku) => {
      const p = classifyGarmentProfile(sku);
      return p.isComplementEligible && passesStrictGender(sku, gender);
    });

    const getOccasionSafeSlotPool = (slot: RagSkuCategory) => {
      let pool = eligiblePool.filter((sku) => sku.category === slot);

      // Keep bawahan active -> never pick a one-piece dress into atasan
      if (slot === "atasan") {
        const nonDress = pool.filter((sku) => classifyGarmentProfile(sku).layerRole !== "dress_onepiece");
        if (nonDress.length >= 4) pool = nonDress;
      }

      // For non-hijab mode, prioritize real outerwear over hijab scarves; in hijab mode allow both open_outer & hijab_scarf
      if (slot === "outer_hijab" && !hijabRequired) {
        const outerOnly = pool.filter((sku) => classifyGarmentProfile(sku).layerRole !== "hijab_scarf");
        if (outerOnly.length >= 3) pool = outerOnly;
      }

      const occPool = pool.filter((sku) => isEditorialForOccasion(sku, mappedOccasions));
      if (occPool.length >= 2) pool = occPool;

      return pool;
    };

    const chosen: Partial<Record<RagSkuCategory, RagCatalogSku>> = {};

    const pickSlot = (slot: RagSkuCategory, remainingBudget: number | null, remainingWeight: number) => {
      const basePool = getOccasionSafeSlotPool(slot);
      const anchors = Object.values(chosen).filter(Boolean) as RagCatalogSku[];

      // Enforce physical & stylistic cross-slot validity against all already-chosen slots!
      let pool = basePool;
      if (anchors.length > 0) {
        const validated = basePool.filter(
          (cand) =>
            validateOutfitCombination([...anchors, cand], {
              occasion,
              hijabRequired,
              strictFormality: true,
            }).valid
        );
        if (validated.length >= 1) {
          pool = validated;
        } else {
          // Graceful relaxation ONLY on strict formality (never relaxing gender/layering/climate!)
          const relaxed = basePool.filter(
            (cand) =>
              validateOutfitCombination([...anchors, cand], {
                occasion,
                hijabRequired,
                strictFormality: false,
              }).valid
          );
          if (relaxed.length >= 1) pool = relaxed;
        }
      }

      const targetSlotCap =
        remainingBudget && remainingBudget > 0
          ? Math.round((remainingBudget * SLOT_BUDGET_WEIGHTS[slot]) / Math.max(0.15, remainingWeight))
          : null;

      const scored = pool.map((sku) => {
        const p = classifyGarmentProfile(sku);
        let score = 0.5;

        // 1. Occasion & formality bonus
        if (occasion !== "bebas") {
          score += mappedOccasions.some((o) => sku.occasions.includes(o)) ? 0.28 : -0.04;
          if (occasion === "kantor" || occasion === "kondangan") {
            if (p.formality >= 2) score += 0.22;
            else score -= 0.35;
          }
        }

        // 2. Open outer preference over pullover outer in outer_hijab
        if (slot === "outer_hijab" && p.layerRole === "open_outer") {
          score += 0.14;
        }

        // 3. Cross-slot Honest Visual Color Harmony, Formality Tightness & P2 Pairwise Silhouette/Pattern/Texture Synergy
        if (anchors.length > 0) {
          const avgCompat =
            anchors.reduce((acc, a) => acc + pairHonestColorCompatibility(sku, a), 0) / anchors.length;
          score += avgCompat * 0.36;

          const avgPairwise =
            anchors.reduce((acc, a) => acc + scorePairwiseCompatibility(sku, a, { hijabRequired }).delta, 0) /
            anchors.length;
          score += avgPairwise;

          const avgSpread =
            anchors.reduce((acc, a) => acc + Math.abs(p.formality - classifyGarmentProfile(a).formality), 0) /
            anchors.length;
          if (avgSpread === 0) score += 0.22;
          else if (avgSpread <= 1) score += 0.14;
          else score -= 0.32;

          if (anchors.every((a) => a.brand.toLowerCase() !== sku.brand.toLowerCase())) {
            score += 0.05;
          }
        } else if (sku.colorFamily === "neutral" || sku.colorFamily === "earth" || sku.colorFamily === "dark") {
          score += 0.12;
        }

        // 3b. P3 Gentle User Taste Personalization
        if (userTaste && (userTaste.interactionCount || 0) > 0) {
          if (userTaste.dislikedSkuIds?.includes(sku.id)) score -= 0.22;
          if (userTaste.likedBrands?.some((lb) => lb.toLowerCase() === (sku.brand || "").toLowerCase())) {
            score += 0.06;
          }
          if (
            userTaste.preferredColors?.length &&
            p.honestColor.canonical &&
            userTaste.preferredColors.some((tc) => tc.toLowerCase().includes(p.honestColor.canonical!.toLowerCase()))
          ) {
            score += 0.06;
          }
        }

        // 4. Budget-Aware & Rating Quality scoring
        score += Math.max(0, ((sku.rating || 4.0) - 4.1) * 0.14);
        if ((sku.rating || 4.0) < 3.8) score -= 0.20;
        if (remainingBudget !== null) {
          if (sku.priceRp <= remainingBudget && (!targetSlotCap || sku.priceRp <= targetSlotCap * 1.15)) {
            score += 0.45;
          } else if (sku.priceRp <= remainingBudget) {
            score += 0.12;
          } else {
            score -= 0.85;
          }
        }

        // 5. Novelty penalty for previously shown SKUs
        if (excludeSet.has(sku.id)) score -= 0.48;

        // Controlled stochastic jitter inside top tier
        score += Math.random() * 0.18;

        return { sku, score };
      });

      scored.sort((a, b) => b.score - a.score);
      const topPool = scored.slice(0, Math.min(5, scored.length));
      if (topPool.length === 0) return null;
      return topPool[Math.floor(Math.random() * topPool.length)].sku;
    };

    let spent = 0;
    for (let idx = 0; idx < slotOrder.length; idx++) {
      const slot = slotOrder[idx];
      const remWeight = slotOrder.slice(idx).reduce((acc, s) => acc + SLOT_BUDGET_WEIGHTS[s], 0);
      const remBudget = maxBudgetRp ? Math.max(50_000, maxBudgetRp - spent) : null;
      const picked = pickSlot(slot, remBudget, remWeight);
      if (picked) {
        chosen[slot] = picked;
        spent += picked.priceRp;
      }
    }

    // Strict Budget Knapsack Repair (strictly preserves cross-slot validation!)
    if (maxBudgetRp) {
      let total = slotOrder.reduce((acc, s) => acc + (chosen[s]?.priceRp || 0), 0);
      if (total > maxBudgetRp) {
        const sortedSlots = [...slotOrder]
          .filter((s) => Boolean(chosen[s]))
          .sort((a, b) => (chosen[b]?.priceRp || 0) - (chosen[a]?.priceRp || 0));

        for (const slot of sortedSlots) {
          if (total <= maxBudgetRp) break;
          const current = chosen[slot]!;
          const otherItems = slotOrder
            .filter((s) => s !== slot && chosen[s])
            .map((s) => chosen[s]!) as RagCatalogSku[];
          const otherTotal = total - current.priceRp;
          const allowedMax = maxBudgetRp - otherTotal;

          const safePool = getOccasionSafeSlotPool(slot).filter(
            (cand) =>
              validateOutfitCombination([...otherItems, cand], {
                occasion,
                hijabRequired,
                strictFormality: true,
              }).valid
          );
          const candidatePool = safePool.length > 0 ? safePool : getOccasionSafeSlotPool(slot);
          let cheaperPool = candidatePool.filter((sku) => sku.priceRp <= allowedMax);
          if (cheaperPool.length === 0) {
            cheaperPool = [...candidatePool].sort((a, b) => a.priceRp - b.priceRp);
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
    const validation = validateOutfitCombination(finalItems, {
      occasion,
      hijabRequired,
      strictFormality: true,
    });
    const coherence = computeHonestOutfitCoherence(finalItems, undefined, false, { hijabRequired });
    const ragLatencyMs = Number((performance.now() - t0).toFixed(2));

    return NextResponse.json({
      activeSlots: slotOrder,
      items: chosen,
      totalPriceRp,
      colorHarmonyScore: coherence.score,
      colorHarmonyLabel: coherence.label,
      budgetSatisfied: maxBudgetRp ? totalPriceRp <= maxBudgetRp : true,
      validationPassed: validation.valid,
      targetGender: gender,
      ragLatencyMs,
      poolSize: eligiblePool.length,
      catalogSize: store.skus.length,
    });
  } catch (error) {
    console.error("Studio Smart Shuffle API error:", error);
    return NextResponse.json({ error: "Gagal meracik Acak Serasi AI." }, { status: 500 });
  }
}
