/**
 * Privacy-First Client Implicit Taste Profile (`src/lib/user-taste-profile.ts`)
 *
 * P3 RAG v4.0 Personalization Loop:
 * Stores lightweight, strictly local (browser `localStorage`, zero PII) implicit fashion
 * preference signals learned from real user actions:
 *   - Saving an outfit to Lemari (`recordSavedOutfitTaste`)
 *   - Swapping out an item in Chat (`recordSwapTaste`)
 *   - Selecting/locking a SKU in Studio (`recordStudioPickTaste`)
 *
 * Sent optionally to `/api/chat` and `/api/studio/shuffle` for gentle personalization reranking
 * (never overrides explicit prompt constraints) and resettable in 1 click.
 */

import type { RagUserTasteProfile } from "./rag-types";

const STORAGE_KEY = "looku_user_taste_v1";

interface StoredTasteState {
  colorScores: Record<string, number>;
  brandScores: Record<string, number>;
  formalitySum: number;
  formalityCount: number;
  priceSum: number;
  priceCount: number;
  dislikedSkuIds: string[];
  interactionCount: number;
  updatedAt: number;
}

const DEFAULT_STATE: StoredTasteState = {
  colorScores: {},
  brandScores: {},
  formalitySum: 0,
  formalityCount: 0,
  priceSum: 0,
  priceCount: 0,
  dislikedSkuIds: [],
  interactionCount: 0,
  updatedAt: 0,
};

function readState(): StoredTasteState {
  if (typeof window === "undefined") return { ...DEFAULT_STATE };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    return {
      colorScores: parsed?.colorScores && typeof parsed.colorScores === "object" ? parsed.colorScores : {},
      brandScores: parsed?.brandScores && typeof parsed.brandScores === "object" ? parsed.brandScores : {},
      formalitySum: Number(parsed?.formalitySum || 0),
      formalityCount: Number(parsed?.formalityCount || 0),
      priceSum: Number(parsed?.priceSum || 0),
      priceCount: Number(parsed?.priceCount || 0),
      dislikedSkuIds: Array.isArray(parsed?.dislikedSkuIds) ? parsed.dislikedSkuIds.slice(-30) : [],
      interactionCount: Number(parsed?.interactionCount || 0),
      updatedAt: Number(parsed?.updatedAt || 0),
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function writeState(next: StoredTasteState): void {
  if (typeof window === "undefined") return;
  try {
    next.updatedAt = Date.now();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("looku_taste_updated"));
  } catch {}
}

function bumpMap(map: Record<string, number>, key: string | undefined | null, delta: number) {
  if (!key) return;
  const clean = key.trim();
  if (!clean || /sesuai foto|neutral stone|unknown/i.test(clean)) return;
  map[clean] = Math.max(-3, Math.min(12, (map[clean] || 0) + delta));
}

export function recordSavedOutfitTaste(
  items: Array<{ brand?: string; color?: string; priceRp?: number; formality?: number }>
): void {
  if (!Array.isArray(items) || items.length === 0) return;
  const st = readState();
  for (const it of items) {
    bumpMap(st.colorScores, it.color, 2);
    bumpMap(st.brandScores, it.brand, 2);
    if (typeof it.formality === "number") {
      st.formalitySum += it.formality;
      st.formalityCount += 1;
    }
    if (typeof it.priceRp === "number" && it.priceRp > 0) {
      st.priceSum += it.priceRp;
      st.priceCount += 1;
    }
  }
  st.interactionCount += 1;
  writeState(st);
}

export function recordSwapTaste(
  rejected?: { skuId?: string; brand?: string; color?: string } | null,
  accepted?: { skuId?: string; brand?: string; color?: string; priceRp?: number } | null
): void {
  const st = readState();
  if (rejected?.skuId && !st.dislikedSkuIds.includes(rejected.skuId)) {
    st.dislikedSkuIds = [...st.dislikedSkuIds, rejected.skuId].slice(-30);
  }
  if (rejected?.color) bumpMap(st.colorScores, rejected.color, -0.5);
  if (accepted) {
    bumpMap(st.colorScores, accepted.color, 1);
    bumpMap(st.brandScores, accepted.brand, 1);
    if (accepted.skuId) {
      st.dislikedSkuIds = st.dislikedSkuIds.filter((id) => id !== accepted.skuId);
    }
    if (typeof accepted.priceRp === "number" && accepted.priceRp > 0) {
      st.priceSum += accepted.priceRp;
      st.priceCount += 1;
    }
  }
  st.interactionCount += 1;
  writeState(st);
}

export function recordStudioPickTaste(sku: {
  id: string;
  brand?: string;
  color?: string;
  priceRp?: number;
  formality?: number;
}): void {
  const st = readState();
  bumpMap(st.colorScores, sku.color, 1.5);
  bumpMap(st.brandScores, sku.brand, 1.5);
  if (typeof sku.formality === "number") {
    st.formalitySum += sku.formality;
    st.formalityCount += 1;
  }
  if (typeof sku.priceRp === "number" && sku.priceRp > 0) {
    st.priceSum += sku.priceRp;
    st.priceCount += 1;
  }
  st.dislikedSkuIds = st.dislikedSkuIds.filter((id) => id !== sku.id);
  st.interactionCount += 1;
  writeState(st);
}

export function getUserTasteSummary(): RagUserTasteProfile | null {
  const st = readState();
  if (st.interactionCount <= 0) return null;

  const preferredColors = Object.entries(st.colorScores)
    .filter(([, score]) => score >= 1.5)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([c]) => c);

  const likedBrands = Object.entries(st.brandScores)
    .filter(([, score]) => score >= 1.5)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([b]) => b);

  const avgFormality =
    st.formalityCount > 0 ? (Math.round(st.formalitySum / st.formalityCount) as 0 | 1 | 2 | 3) : null;
  const avgPrice = st.priceCount > 0 ? st.priceSum / st.priceCount : null;
  const preferredPriceTier =
    avgPrice === null ? null : avgPrice < 450_000 ? "budget" : avgPrice > 950_000 ? "premium" : "mid";

  return {
    preferredColors,
    preferredFormality: avgFormality,
    preferredPriceTier,
    likedBrands,
    dislikedSkuIds: st.dislikedSkuIds.slice(-20),
    interactionCount: st.interactionCount,
  };
}

export function resetUserTasteProfile(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event("looku_taste_updated"));
  } catch {}
}
