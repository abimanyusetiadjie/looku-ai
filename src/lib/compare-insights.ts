import type { RagCatalogSku } from "./rag-types";
import { getVisualColorEntry } from "./visual-color-map";

const CANONICAL_TO_ID_LABEL: Record<string, string> = {
  "Burgundy / Red": "Merah / Burgundy",
  Black: "Hitam",
  "White / Ivory": "Putih / Ivory",
  Navy: "Navy",
  "Blue / Denim": "Biru / Denim",
  "Olive / Green": "Hijau / Olive",
  "Beige / Sand": "Krem / Beige",
  "Brown / Earth": "Cokelat",
  "Charcoal / Gray": "Abu-abu",
  "Rose / Pink": "Pink / Rose",
  "Terracotta / Orange": "Oranye / Terracotta",
  "Mustard / Gold": "Kuning / Mustard",
  "Plum / Lavender": "Ungu / Plum",
};

export interface HonestColorInfo {
  label: string;
  hex: string | null;
  isFallback: boolean;
}

export interface StyleTraits {
  fit: string[];
  details: string[];
  styleCues: string[];
  formality: "Formal / Kantor" | "Smart-Casual" | "Santai / Kasual" | "Sporty / Aktif";
  summaryTags: string[];
}

export interface AnalyzedCompareItem {
  sku: RagCatalogSku;
  valueScore: number; // 0-100 composite buyer value index
  bayesianRating: number;
  priceScore: number; // 0-100 relative price efficiency
  trustScore: number; // 0-100 review volume proof
  priceDiffRp: number;
  priceDiffPct: number;
  isBestValue: boolean;
  isCheapest: boolean;
  isTopRated: boolean;
  isMostReviewed: boolean;
  traits: StyleTraits;
  honestColor: HonestColorInfo;
  uniqueOccasions: string[];
  uniqueVibes: string[];
  verdictLine: string;
  stylistPrompt: string;
}

export interface CompareAnalysisResult {
  items: AnalyzedCompareItem[];
  bestValueId: string | null;
  minPriceRp: number;
  maxPriceRp: number;
  maxSold: number;
  maxRating: number;
  diffs: {
    price: boolean;
    rating: boolean;
    value: boolean;
    formality: boolean;
    traits: boolean;
    occasions: boolean;
    vibes: boolean;
    skinTones: boolean;
    material: boolean;
    color: boolean;
  };
  headlineVerdict: string;
}

const GENERIC_COLORS = new Set([
  "",
  "neutral",
  "netral",
  "neutral stone",
  "unknown",
  "assorted",
  "n/a",
]);

const TITLE_COLOR_RULES: Array<{ re: RegExp; label: string; hex: string }> = [
  { re: /\bnavy\b/i, label: "Navy", hex: "#1E3A5F" },
  { re: /\b(indigo|denim)\b/i, label: "Biru Denim", hex: "#3B5998" },
  { re: /\b(light blue|sky blue|baby blue)\b/i, label: "Biru Muda", hex: "#60A5FA" },
  { re: /\b(royal blue|cobalt|blue)\b/i, label: "Biru", hex: "#2563EB" },
  { re: /\b(black|jet|onyx)\b/i, label: "Hitam", hex: "#18181B" },
  { re: /\b(white|ivory|off[- ]?white)\b/i, label: "Putih", hex: "#F8FAFC" },
  { re: /\b(charcoal|dark gr[ae]y)\b/i, label: "Abu Gelap", hex: "#3F3F46" },
  { re: /\b(gr[ae]y|heather|silver)\b/i, label: "Abu-abu", hex: "#94A3B8" },
  { re: /\b(olive|army|moss)\b/i, label: "Hijau Olive", hex: "#4D5D3B" },
  { re: /\b(emerald|forest|sage|green|teal)\b/i, label: "Hijau", hex: "#0F766E" },
  { re: /\b(khaki|beige|cream|sand|oatmeal|taupe|tan|camel)\b/i, label: "Khaki / Beige", hex: "#C8B69E" },
  { re: /\b(brown|espresso|chocolate|cognac|chestnut)\b/i, label: "Cokelat", hex: "#6F4E37" },
  { re: /\b(burgundy|wine|maroon)\b/i, label: "Burgundy", hex: "#7F1D1D" },
  { re: /\b(red|crimson|scarlet)\b/i, label: "Merah", hex: "#DC2626" },
  { re: /\b(pink|blush|rose|coral)\b/i, label: "Pink / Rose", hex: "#EC4899" },
  { re: /\b(purple|lavender|violet|plum)\b/i, label: "Ungu", hex: "#7C3AED" },
  { re: /\b(yellow|mustard|gold)\b/i, label: "Kuning / Mustard", hex: "#D97706" },
  { re: /\b(orange|rust|terracotta)\b/i, label: "Oranye / Terracotta", hex: "#C84B31" },
  { re: /\b(floral|hawaiian|tropical|plaid|camo|print|striped|leopard)\b/i, label: "Motif / Print", hex: "#475569" },
];

export function resolveHonestColor(sku: RagCatalogSku): HonestColorInfo {
  // P1: Pixel-verified dominant color directly from actual product photo takes highest priority!
  const visual = getVisualColorEntry(sku.id);
  if (visual && visual.c && visual.r >= 0.25) {
    return {
      label: CANONICAL_TO_ID_LABEL[visual.c] || visual.c,
      hex: visual.h || sku.colorHex || null,
      isFallback: false,
    };
  }
  const raw = (sku.colorName || "").trim();
  if (raw && !GENERIC_COLORS.has(raw.toLowerCase())) {
    return {
      label: raw,
      hex: sku.colorHex || null,
      isFallback: false,
    };
  }
  const hay = sku.name || "";
  for (const rule of TITLE_COLOR_RULES) {
    if (rule.re.test(hay)) {
      return {
        label: rule.label,
        hex: rule.hex,
        isFallback: false,
      };
    }
  }
  return {
    label: "Sesuai Foto Produk",
    hex: null,
    isFallback: true,
  };
}

export function extractStyleTraits(sku: RagCatalogSku): StyleTraits {
  const hay = `${sku.name || ""} ${sku.subgroup || ""}`.toLowerCase();
  const fit: string[] = [];
  const details: string[] = [];
  const styleCues: string[] = [];

  // Fit & Silhouette
  if (/\bslim[- ]?fit\b|\btailored\b/.test(hay)) fit.push("Slim-Fit");
  else if (/\boversized\b|\bboyfriend\b|\bbaggy\b/.test(hay)) fit.push("Oversized");
  else if (/\brelaxed\b|\bloose\b|\bcomfort fit\b/.test(hay)) fit.push("Relaxed Fit");
  else if (/\bregular[- ]?fit\b|\bclassic[- ]?fit\b/.test(hay)) fit.push("Regular Fit");
  else if (/\bathletic\b|\bcompression\b/.test(hay)) fit.push("Athletic Fit");

  if (/\bhigh[- ]?(waist|rise)\b/.test(hay)) fit.push("High-Waist");
  if (/\bskinny\b/.test(hay)) fit.push("Skinny");
  if (/\bwide[- ]?leg\b|\bpalazzo\b/.test(hay)) fit.push("Wide-Leg");
  if (/\bstraight[- ]?leg\b|\b501\b/.test(hay)) fit.push("Straight-Leg");
  if (/\ba-line\b|\bfit and flare\b/.test(hay)) fit.push("A-Line");
  if (/\bplatform\b|\bchunky\b/.test(hay)) fit.push("Sol Platform");
  if (/\bwedge\b/.test(hay)) fit.push("Wedge");
  if (/\bmaxi\b/.test(hay)) fit.push("Panjang Maxi");
  else if (/\bmidi\b/.test(hay)) fit.push("Panjang Midi");
  else if (/\bmini\b|\bcropped\b|\bcrop\b/.test(hay)) fit.push("Potongan Crop/Mini");

  // Construction & Sleeve Details
  if (/\blong[- ]?sleeve\b/.test(hay)) details.push("Lengan Panjang");
  else if (/\bshort[- ]?sleeve\b/.test(hay)) details.push("Lengan Pendek");
  else if (/\bsleeveless\b|\btank\b|\bcamisole\b/.test(hay)) details.push("Tanpa Lengan");

  if (/\bhooded\b|\bhoodie\b/.test(hay)) details.push("Bertudung (Hoodie)");
  if (/\bzip[- ]?(up|front)?\b|\bfull[- ]?zip\b|\bquarter[- ]?zip\b/.test(hay)) details.push("Resleting (Zip)");
  if (/\bbutton[- ]?(down|up)\b/.test(hay)) details.push("Berkancing");
  if (/\bv[- ]?neck\b/.test(hay)) details.push("Kerah V-Neck");
  else if (/\bcrew[- ]?neck\b/.test(hay)) details.push("Kerah Crewneck");
  else if (/\bturtleneck\b|\bmock neck\b/.test(hay)) details.push("Kerah Tinggi");
  if (/\bslip[- ]?on\b|\bloafer\b/.test(hay)) details.push("Slip-On Praktis");
  else if (/\blace[- ]?up\b/.test(hay)) details.push("Bertali (Lace-Up)");
  if (/\bwaterproof\b|\bwater[- ]?resistant\b|\brain\b/.test(hay)) details.push("Tahan Air");
  if (/\bstretch\b|\belastic\b|\bspandex\b/.test(hay)) details.push("Bahan Melar (Stretch)");
  if (/\bbreathable\b|\bmesh\b|\bquick[- ]?dry\b/.test(hay)) details.push("Sejuk / Breathable");
  if (/\bpocket\b|\bpockets\b|\bcargo\b/.test(hay)) details.push("Multi-Saku");

  // Style & Pattern Cues
  if (/\boxford\b/.test(hay)) styleCues.push("Oxford Klasik");
  if (/\bhawaiian\b|\btropical\b|\bbeach\b/.test(hay)) styleCues.push("Tropis / Pantai");
  if (/\bfloral\b|\bflower\b/.test(hay)) styleCues.push("Motif Floral");
  if (/\bplaid\b|\bflannel\b|\bcheckered\b/.test(hay)) styleCues.push("Kotak / Flannel");
  if (/\bstripe\b|\bstriped\b/.test(hay)) styleCues.push("Motif Garis");
  if (/\bpolo\b/.test(hay)) styleCues.push("Kerah Polo");
  if (/\bblazer\b|\bsuit\b|\btuxedo\b|\bdress shirt\b|\bdress pant\b/.test(hay)) styleCues.push("Rapi / Formal");
  if (/\bdenim\b|\bjean\b/.test(hay)) styleCues.push("Denim");
  if (/\bchino\b|\bkhaki\b/.test(hay)) styleCues.push("Chino");
  if (/\bfleece\b|\bsherpa\b|\bthermal\b|\bpuffer\b/.test(hay)) styleCues.push("Hangat / Layering");
  if (/\bknit\b|\bsweater\b|\bcardigan\b/.test(hay)) styleCues.push("Rajut (Knit)");
  if (/\bvintage\b|\bretro\b/.test(hay)) styleCues.push("Vintage");
  if (/\bsport\b|\brunning\b|\bgym\b|\bworkout\b|\btraining\b|\byoga\b|\bactive\b/.test(hay)) {
    styleCues.push("Sporty / Aktif");
  }

  // Formality Classification
  const occs = (sku.occasions || []).map((o) => o.toLowerCase());
  let formality: StyleTraits["formality"] = "Santai / Kasual";
  if (
    /\bblazer\b|\bsuit\b|\bdress shirt\b|\bformal\b|\bbusiness\b|\bworkwear\b/.test(hay) ||
    occs.includes("formal")
  ) {
    formality = "Formal / Kantor";
  } else if (
    /\boxford\b|\bpolo\b|\bchino\b|\bloafer\b|\bslim[- ]?fit\b|\bcardigan\b|\btunic\b|\bwork\b/.test(hay) ||
    occs.includes("kantor")
  ) {
    formality = "Smart-Casual";
  } else if (
    /\brunning\b|\bgym\b|\bworkout\b|\btraining\b|\bathletic\b|\bsport\b|\byoga\b/.test(hay) ||
    occs.includes("olahraga")
  ) {
    formality = "Sporty / Aktif";
  }

  const summaryTags = Array.from(new Set([...fit, ...details, ...styleCues])).slice(0, 4);

  return {
    fit,
    details,
    styleCues,
    formality,
    summaryTags,
  };
}

export const SKIN_TONE_LABELS: Record<string, string> = {
  fair: "Putih Cerah",
  light: "Kuning Langsat",
  medium: "Sawo Cerah",
  tan: "Sawo Matang",
  deep: "Gelap Eksotis",
};

function shortProductName(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  return words.slice(0, 5).join(" ");
}

export function analyzeCompareItems(rawItems: RagCatalogSku[]): CompareAnalysisResult | null {
  if (rawItems.length < 2) return null;

  const minPriceRp = Math.min(...rawItems.map((x) => x.priceRp || 0));
  const maxPriceRp = Math.max(...rawItems.map((x) => x.priceRp || 0));
  const maxRating = Math.max(...rawItems.map((x) => x.rating || 0));
  const minRating = Math.min(...rawItems.map((x) => x.rating || 0));
  const maxSold = Math.max(...rawItems.map((x) => x.soldCount || 0));
  const minSold = Math.min(...rawItems.map((x) => x.soldCount || 0));
  const maxLogSold = Math.max(1, ...rawItems.map((x) => Math.log10((x.soldCount || 0) + 1)));

  // Pre-extract traits & colors
  const extracted = rawItems.map((sku) => ({
    sku,
    traits: extractStyleTraits(sku),
    honestColor: resolveHonestColor(sku),
  }));

  // Compute objective Value Index (0-100) using Bayesian Rating + Price Efficiency + Review Proof
  const PRIOR_M = 150;
  const PRIOR_C = 4.3;

  const scored = extracted.map(({ sku, traits, honestColor }) => {
    const v = Math.max(0, sku.soldCount || 0);
    const r = Math.max(0, sku.rating || 0);
    const bayesianRating = (v / (v + PRIOR_M)) * r + (PRIOR_M / (v + PRIOR_M)) * PRIOR_C;

    // Normalize Bayesian rating 3.5..5.0 -> 0..100
    const ratingScore = Math.max(0, Math.min(100, ((bayesianRating - 3.5) / 1.5) * 100));

    // Relative price efficiency inside compared group
    const priceDiffRp = (sku.priceRp || 0) - minPriceRp;
    const priceDiffPct = minPriceRp > 0 ? Math.round((priceDiffRp / minPriceRp) * 100) : 0;
    const priceScore =
      maxPriceRp > minPriceRp
        ? Math.max(25, Math.round(100 - ((sku.priceRp - minPriceRp) / (maxPriceRp - minPriceRp)) * 60))
        : 85;

    // Review volume proof (log-scaled, floor 25)
    const trustScore = Math.max(25, Math.min(100, Math.round((Math.log10(v + 1) / maxLogSold) * 100)));

    const valueScore = Math.round(0.45 * ratingScore + 0.35 * priceScore + 0.2 * trustScore);

    return {
      sku,
      traits,
      honestColor,
      bayesianRating,
      priceScore,
      trustScore,
      valueScore,
      priceDiffRp,
      priceDiffPct,
    };
  });

  const maxValue = Math.max(...scored.map((x) => x.valueScore));
  const minValue = Math.min(...scored.map((x) => x.valueScore));
  const bestValueEntry = scored.find((x) => x.valueScore === maxValue) || scored[0];

  // Differentiate unique occasions & vibes per item
  const occasionCounts: Record<string, number> = {};
  const vibeCounts: Record<string, number> = {};
  for (const s of scored) {
    for (const o of Array.from(new Set(s.sku.occasions || []))) {
      occasionCounts[o] = (occasionCounts[o] || 0) + 1;
    }
    for (const vb of Array.from(new Set(s.sku.vibes || []))) {
      vibeCounts[vb] = (vibeCounts[vb] || 0) + 1;
    }
  }

  const items: AnalyzedCompareItem[] = scored.map((s) => {
    const isBestValue = maxValue > minValue && s.valueScore === maxValue;
    const isCheapest = maxPriceRp > minPriceRp && s.sku.priceRp === minPriceRp;
    const isTopRated = maxRating > minRating && s.sku.rating === maxRating;
    const isMostReviewed = maxSold > minSold && s.sku.soldCount === maxSold;

    const uniqueOccasions = (s.sku.occasions || []).filter((o) => occasionCounts[o] < scored.length);
    const uniqueVibes = (s.sku.vibes || []).filter((vb) => vibeCounts[vb] < scored.length);

    // Build concrete 1-sentence buyer verdict
    const strengths: string[] = [];
    if (isCheapest && maxPriceRp > minPriceRp) {
      const saveRp = maxPriceRp - s.sku.priceRp;
      strengths.push(`paling hemat (selisih hingga Rp ${saveRp.toLocaleString("id-ID")})`);
    }
    if (isTopRated) {
      strengths.push(`rating tertinggi (${s.sku.rating.toFixed(1)}★)`);
    }
    if (isMostReviewed) {
      strengths.push(`paling teruji (${s.sku.soldCount.toLocaleString("id-ID")} ulasan)`);
    }
    if (s.traits.summaryTags.length > 0) {
      strengths.push(`karakter ${s.traits.summaryTags.slice(0, 3).join(" · ")}`);
    } else {
      strengths.push(`nuansa ${s.traits.formality}`);
    }

    const verdictLine = `Cocok bila mencari ${strengths.slice(0, 3).join(", ")}.`;

    const stylistPrompt = `Buatkan rekomendasi padu-padan outfit lengkap untuk ${s.sku.brand} ${shortProductName(
      s.sku.name
    )} (${s.traits.formality.toLowerCase()}) agar serasi dari katalog look.u`;

    return {
      sku: s.sku,
      valueScore: s.valueScore,
      bayesianRating: Number(s.bayesianRating.toFixed(2)),
      priceScore: s.priceScore,
      trustScore: s.trustScore,
      priceDiffRp: s.priceDiffRp,
      priceDiffPct: s.priceDiffPct,
      isBestValue,
      isCheapest,
      isTopRated,
      isMostReviewed,
      traits: s.traits,
      honestColor: s.honestColor,
      uniqueOccasions,
      uniqueVibes,
      verdictLine,
      stylistPrompt,
    };
  });

  // Diff detection across rows so "Hanya Perbedaan" hides identical/redundant rows cleanly
  const setSize = (arr: string[]) => new Set(arr).size;
  const diffs = {
    price: maxPriceRp > minPriceRp,
    rating: maxRating > minRating || maxSold > minSold,
    value: maxValue > minValue,
    formality: setSize(items.map((x) => x.traits.formality)) > 1,
    traits: setSize(items.map((x) => x.traits.summaryTags.join("|"))) > 1,
    occasions: setSize(items.map((x) => [...(x.sku.occasions || [])].sort().join("|"))) > 1,
    vibes: setSize(items.map((x) => [...(x.sku.vibes || [])].sort().join("|"))) > 1,
    skinTones: setSize(items.map((x) => [...(x.sku.skinTones || [])].sort().join("|"))) > 1,
    material: setSize(items.map((x) => (x.sku.material || "Standard Textile").toLowerCase())) > 1,
    color: setSize(items.map((x) => x.honestColor.label.toLowerCase())) > 1,
  };

  // Top-level concise verdict headline
  const priceSpreadRp = maxPriceRp - minPriceRp;
  const headlineVerdict =
    maxValue > minValue
      ? `${bestValueEntry.sku.brand} unggul secara keseluruhan (Indeks Nilai ${bestValueEntry.valueScore}/100)${
          priceSpreadRp > 0 ? ` · Rentang harga selisih Rp ${priceSpreadRp.toLocaleString("id-ID")}` : ""
        }.`
      : `Kedua produk memiliki Indeks Nilai seimbang (${maxValue}/100) — pilih berdasarkan gaya potongan dan acara utama Anda.`;

  return {
    items,
    bestValueId: maxValue > minValue ? bestValueEntry.sku.id : null,
    minPriceRp,
    maxPriceRp,
    maxSold,
    maxRating,
    diffs,
    headlineVerdict,
  };
}
