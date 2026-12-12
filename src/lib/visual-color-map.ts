/**
 * Static Visual Color & Pattern Lookup Map (`src/lib/visual-color-map.ts`)
 *
 * Loads `data/rag-visual-colors.json` (pixel-extracted from all 1,000 real Amazon product photos)
 * as a pure static JSON import so it runs with 0 ms latency identically on Server, Client,
 * Vercel Serverless Functions, and TypeScript CLI audit scripts (zero `fs` dependencies).
 */

import rawVisualColors from "../../data/rag-visual-colors.json";

export interface VisualColorEntry {
  /** Canonical fashion color extracted directly from garment pixels */
  c: string;
  /** Dominant garment hex color sampled from foreground pixels */
  h: string;
  /** Dominant foreground coverage ratio (0..1) */
  r: number;
  /** Optional secondary visible color (>= 18% coverage) */
  s?: string;
  /** 1 if visually or textually patterned (plaid/striped/floral/print) */
  p?: number;
}

interface VisualColorDataset {
  version: string;
  generatedAt: string;
  totalCatalog: number;
  extractedCount: number;
  patternedCount: number;
  distribution: Record<string, number>;
  colors: Record<string, VisualColorEntry>;
}

const dataset = rawVisualColors as VisualColorDataset;

export function getVisualColorEntry(skuId: string): VisualColorEntry | null {
  if (!skuId) return null;
  return dataset.colors[skuId] || null;
}

export function getVisualColorStats() {
  return {
    version: dataset.version,
    totalCatalog: dataset.totalCatalog,
    extractedCount: dataset.extractedCount,
    patternedCount: dataset.patternedCount,
    distribution: dataset.distribution,
  };
}
