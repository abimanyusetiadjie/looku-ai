import fs from "fs";
import path from "path";
import type { RagCatalogSku } from "@/lib/rag-types";

export type ForecastHorizonDays = 30 | 60 | 90;
export type RetailMomentKey = "normal" | "peak_holiday" | "mid_year" | "transition";
export type InventoryStatus = "UNDERSTOCK" | "OPTIMAL" | "OVERSTOCK";
export type ServiceLevelPct = 90 | 95 | 99;

export const USD_TO_IDR_BENCHMARK = 16000;
export const INVENTORY_SERVICE_LEVEL_Z = 1.65; // Default 95% Cycle Service Level (Chopra & Meindl; Heizer & Render)
export const SERVICE_LEVEL_Z_MAP: Record<ServiceLevelPct, number> = {
  90: 1.28,
  95: 1.65,
  99: 2.33,
};
export const EOQ_ORDERING_COST_USD = 45; // Standard fashion retail PO processing cost ($45/order)
export const EOQ_HOLDING_COST_RATE = 0.22; // 22% annual holding cost rate of unit price

export interface B2BInventoryAssessment {
  currentStockUnits: number;
  leadTimeDays: number;
  reviewToUnitScale: number;
  serviceLevelPct: ServiceLevelPct;
  serviceLevelZ: number;
  skuUncertaintyCv: number;
  eoqUnits: number;
  abcClass: "A" | "B" | "C";
  xyzClass: "X" | "Y" | "Z";
  abcXyzCell: string;
  scaledHorizonDemand: number;
  scaledLowerBound: number;
  scaledUpperBound: number;
  cqrP10Horizon: number;
  cqrP90Horizon: number;
  dailyDemandRate: number;
  leadTimeDemand: number;
  safetyStock: number;
  reorderPoint: number;
  targetCycleStock: number;
  stockGapUnits: number;
  recommendedRestockUnits: number;
  excessStockUnits: number;
  daysOfInventory: number | null;
  stockCoveragePct: number;
  status: InventoryStatus;
  statusLabel: string;
  actionSummary: string;
  revenueAtRiskUsd: number;
  overstockValueUsd: number;
}

export interface B2BSkuSummary {
  id: string;
  name: string;
  brand: string;
  category: string;
  subCategory: string;
  subgroup: string;
  gender: string;
  hijabFriendly: boolean;
  colorName: string;
  colorHex: string;
  priceUsd: number;
  priceRp: number;
  rating: number;
  reviewCount: number; // Real Amazon rating_number (demand proxy)
  releaseYear: number;
  productAgeDays: number;
  numImages: number;
  mlPredictedReviews: number; // Real Stacking Ensemble OOF output
  mlHighDemandProbPct: number; // Real Stacking Classifier OOF probability (%)
  mlSegmentName: string; // Real K-Means k=4 portfolio cluster
  abcXyzCell: string; // Real ABC Pareto x XYZ Quantile Volatility cell
  mlUncertaintyCv: number; // Learned CQR Quantile spread CV
  demandTier: "High-Demand" | "Above-Average" | "Moderate" | "Low-Demand";
  imageUrl: string;
  productUrl: string;
}

export interface B2BSkuPrediction {
  sku: {
    id: string;
    name: string;
    brand: string;
    category: string;
    categoryLabel: string;
    subCategory: string;
    subgroup: string;
    gender: string;
    hijabFriendly: boolean;
    colorName: string;
    colorHex: string;
    material: string;
    priceUsd: number;
    priceRp: number;
    rating: number;
    reviewCount: number;
    releaseYear: number;
    productAgeYears: number;
    numImages: number;
    numFeatures: number;
    storeSkuCount: number;
    abcClass: "A" | "B" | "C";
    xyzClass: "X" | "Y" | "Z";
    abcXyzCell: string;
    imageUrl: string;
    productUrl: string;
  };
  scenario: {
    horizonDays: ForecastHorizonDays;
    discountPct: number;
    moment: RetailMomentKey;
    momentLabel: string;
    empiricalSeasonIndex: number;
    empiricalPriceBeta: number;
    elasticitySource: string;
  };
  mlInference: {
    baselinePredictedReviews: number;
    baselineAnnualVelocity: number;
    highDemandProbPct: number;
    projectedHorizonDemandIndex: number;
    lowerBoundIndex: number;
    upperBoundIndex: number;
    cqrP10HorizonIndex: number;
    cqrP50HorizonIndex: number;
    cqrP90HorizonIndex: number;
    skuUncertaintyCv: number;
    priceLiftPct: number;
    seasonLiftPct: number;
    effectivePriceUsd: number;
    effectivePriceRp: number;
    projectedGrossIndexUsd: number;
    projectedGrossIndexRp: number;
    demandTier: "High-Demand" | "Above-Average" | "Moderate" | "Low-Demand";
    portfolioSegment: string;
    holdoutMapePct: number;
    monthlyTrajectory: Array<{
      monthLabel: string;
      seasonIndex: number;
      demandIndex: number;
      grossIndexUsd: number;
    }>;
  };
  featureBreakdown: Array<{
    variable: string;
    observedValue: string;
    modelDirection: "positive" | "negative" | "neutral";
    detail: string;
  }>;
  b2bRecommendations: string[];
  inventoryAssessment?: B2BInventoryAssessment;
  crossSellBundles: Array<{
    id: string;
    name: string;
    brand: string;
    category: string;
    subgroup: string;
    priceUsd: number;
    priceRp: number;
    rating: number;
    reviewCount: number;
    imageUrl: string;
    associationLift: number;
    combinedBundleUsd: number;
    combinedBundleRp: number;
  }>;
}

export interface B2BComparisonVerdict {
  winnerDemand: "A" | "B" | "TIE";
  winnerProbability: "A" | "B" | "TIE";
  winnerGrossIndex: "A" | "B" | "TIE";
  demandDiff: number;
  probDiffPct: number;
  grossDiffUsd: number;
  summary: string;
  allocationRecommendation: string;
}

const CAT_LABELS: Record<string, string> = {
  atasan: "Atasan & Dress",
  bawahan: "Bawahan",
  outer_hijab: "Outer & Knitwear",
  sepatu: "Sepatu & Footwear",
  aksesoris: "Tas & Aksesoris",
};

const MOMENT_CONFIG: Record<RetailMomentKey, { label: string; months: number[] }> = {
  normal: {
    label: "Rata-Rata Kalender Tahunan (12 Bulan)",
    months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  },
  peak_holiday: {
    label: "Puncak Musim Belanja (Desember – Januari)",
    months: [12, 1],
  },
  mid_year: {
    label: "Musim Semi & Mid-Year (Maret – Juli)",
    months: [3, 4, 5, 6, 7],
  },
  transition: {
    label: "Periode Transisi / Off-Peak (Februari & Sep – Nov)",
    months: [2, 9, 10, 11],
  },
};

let cachedReport: any | null = null;
let cachedCatalog: RagCatalogSku[] | null = null;
let cachedCatMedianPriceUsd: Record<string, number> | null = null;

export function loadB2BAnalyticsReport(): any {
  if (!cachedReport) {
    const p = path.join(process.cwd(), "data", "b2b-sales-analytics.json");
    cachedReport = JSON.parse(fs.readFileSync(p, "utf-8"));
  }
  return cachedReport;
}

export function loadFullCatalog(): RagCatalogSku[] {
  if (!cachedCatalog) {
    const p = path.join(process.cwd(), "data", "rag-catalog.json");
    const raw = JSON.parse(fs.readFileSync(p, "utf-8"));
    cachedCatalog = Array.isArray(raw) ? raw : raw.items || [];
  }
  return cachedCatalog!;
}

function getCategoryMedianPricesUsd(): Record<string, number> {
  if (cachedCatMedianPriceUsd) return cachedCatMedianPriceUsd;
  const items = loadFullCatalog();
  const buckets: Record<string, number[]> = {};
  for (const it of items) {
    const p = Number(it.priceUsd ?? it.priceRp / USD_TO_IDR_BENCHMARK);
    if (!buckets[it.category]) buckets[it.category] = [];
    buckets[it.category].push(p);
  }
  const med: Record<string, number> = {};
  for (const [k, arr] of Object.entries(buckets)) {
    arr.sort((a, b) => a - b);
    med[k] = arr[Math.floor(arr.length / 2)] || 29.99;
  }
  cachedCatMedianPriceUsd = med;
  return med;
}

function getDemandTier(probPct: number): B2BSkuSummary["demandTier"] {
  if (probPct >= 65) return "High-Demand";
  if (probPct >= 48) return "Above-Average";
  if (probPct >= 30) return "Moderate";
  return "Low-Demand";
}

function getEmpiricalMomentIndex(report: any, moment: RetailMomentKey): number {
  const cfg = MOMENT_CONFIG[moment] || MOMENT_CONFIG.normal;
  const monthlySeasonality: Array<{ monthNum: number; seasonalityIndex: number }> =
    report?.timeSeriesForecast?.monthlySeasonality || [];
  if (monthlySeasonality.length === 0 || moment === "normal") return 1.0;

  const matched = monthlySeasonality.filter((m) => cfg.months.includes(m.monthNum));
  if (matched.length === 0) return 1.0;
  const avg = matched.reduce((s, m) => s + Number(m.seasonalityIndex || 1), 0) / matched.length;
  return Math.round(avg * 1000) / 1000;
}

export function getAllCompactCatalogSummaries(): B2BSkuSummary[] {
  const items = loadFullCatalog();

  return items.map((sku) => {
    const priceUsd = Number(sku.priceUsd ?? Math.round((sku.priceRp / USD_TO_IDR_BENCHMARK) * 100) / 100);
    const probPct = Math.round(Number(sku.mlHighDemandProb ?? 0.35) * 1000) / 10;
    const mlPredRev = Math.round(Number(sku.mlPredictedReviews ?? sku.soldCount) * 10) / 10;

    return {
      id: sku.id,
      name: sku.name,
      brand: sku.brand,
      category: sku.category,
      subCategory: sku.subCategory,
      subgroup: sku.subgroup || sku.subCategory,
      gender: sku.gender,
      hijabFriendly: sku.hijabFriendly,
      colorName: sku.colorName,
      colorHex: sku.colorHex,
      priceUsd,
      priceRp: sku.priceRp,
      rating: sku.rating,
      reviewCount: sku.soldCount,
      releaseYear: Number(sku.releaseYear ?? 2021),
      productAgeDays: Number(sku.productAgeDays ?? 730),
      numImages: Number(sku.numImages ?? 4),
      mlPredictedReviews: mlPredRev,
      mlHighDemandProbPct: probPct,
      mlSegmentName: sku.mlSegmentName || "Value & Emerging Everyday Basics",
      abcXyzCell: sku.abcXyzCell || "BY",
      mlUncertaintyCv: Number(sku.mlUncertaintyCv ?? 0.25),
      demandTier: getDemandTier(probPct),
      imageUrl: sku.imageUrl,
      productUrl: sku.productUrl || sku.shopeeUrl,
    };
  });
}

export function assessSkuInventory(params: {
  prediction: B2BSkuPrediction;
  currentStockUnits: number;
  leadTimeDays?: number;
  reviewToUnitScale?: number;
  serviceLevelPct?: ServiceLevelPct;
}): B2BInventoryAssessment {
  const { prediction } = params;
  const currentStockUnits = Math.max(0, Math.round(Number(params.currentStockUnits) || 0));
  const leadTimeDays = Math.max(1, Math.min(60, Math.round(Number(params.leadTimeDays) || 14)));
  const rawScale = Number(params.reviewToUnitScale);
  const reviewToUnitScale = rawScale === 5 || rawScale === 10 ? rawScale : 1;
  const rawSvc = Number(params.serviceLevelPct);
  const serviceLevelPct: ServiceLevelPct = rawSvc === 90 || rawSvc === 99 ? rawSvc : 95;
  const serviceLevelZ = SERVICE_LEVEL_Z_MAP[serviceLevelPct];

  const horizonDays = prediction.scenario.horizonDays || 90;
  const effectivePriceUsd = prediction.mlInference.effectivePriceUsd;
  const skuUncertaintyCv = Math.max(0.1, Number(prediction.mlInference.skuUncertaintyCv || 0.25));

  const scaledHorizonDemand = Math.max(
    1,
    Math.round(prediction.mlInference.projectedHorizonDemandIndex * reviewToUnitScale * 10) / 10
  );
  const scaledLowerBound = Math.max(
    0.5,
    Math.round(prediction.mlInference.lowerBoundIndex * reviewToUnitScale * 10) / 10
  );
  const scaledUpperBound = Math.max(
    scaledHorizonDemand,
    Math.round(prediction.mlInference.upperBoundIndex * reviewToUnitScale * 10) / 10
  );
  const cqrP10Horizon = Math.max(
    0.5,
    Math.round(prediction.mlInference.cqrP10HorizonIndex * reviewToUnitScale * 10) / 10
  );
  const cqrP90Horizon = Math.max(
    scaledHorizonDemand,
    Math.round(prediction.mlInference.cqrP90HorizonIndex * reviewToUnitScale * 10) / 10
  );

  const dailyDemandRate = Math.max(0.01, Math.round((scaledHorizonDemand / horizonDays) * 100) / 100);
  const leadTimeDemand = Math.round(dailyDemandRate * leadTimeDays * 10) / 10;

  // Per-SKU uncertainty sigma learned via Split Conformal Quantile Regression (P10-P90)
  const dailySigma = dailyDemandRate * skuUncertaintyCv;
  const safetyStock = Math.max(
    1,
    Math.ceil(serviceLevelZ * dailySigma * Math.sqrt(leadTimeDays))
  );
  const reorderPoint = Math.ceil(leadTimeDemand + safetyStock);
  const targetCycleStock = Math.ceil(scaledHorizonDemand + safetyStock);
  const overstockCeiling = Math.ceil(scaledUpperBound * 1.25 + safetyStock);

  // Economic Order Quantity (EOQ = sqrt(2 * D_annual * S / H))
  const annualDemandUnits = Math.max(1, dailyDemandRate * 365);
  const annualHoldingCostUsd = Math.max(0.5, effectivePriceUsd * EOQ_HOLDING_COST_RATE);
  const eoqUnits = Math.max(
    1,
    Math.round(Math.sqrt((2 * annualDemandUnits * EOQ_ORDERING_COST_USD) / annualHoldingCostUsd))
  );

  const stockGapUnits = currentStockUnits - targetCycleStock;
  const recommendedRestockUnits = Math.max(0, targetCycleStock - currentStockUnits);
  const excessStockUnits = Math.max(0, currentStockUnits - overstockCeiling);

  const daysOfInventory =
    dailyDemandRate > 0 ? Math.min(999, Math.round((currentStockUnits / dailyDemandRate) * 10) / 10) : null;
  const stockCoveragePct = Math.round((currentStockUnits / Math.max(1, scaledHorizonDemand)) * 100);

  let status: InventoryStatus = "OPTIMAL";
  let statusLabel = "Stok Optimal";
  let actionSummary = `Stok (${currentStockUnits.toLocaleString("id-ID")}) memadai untuk permintaan ${horizonDays} hari (${scaledHorizonDemand.toLocaleString("id-ID")}) · CQR P10–P90 [${cqrP10Horizon}–${cqrP90Horizon}] · EOQ ${eoqUnits} unit (Kelas ${prediction.sku.abcXyzCell}).`;

  const understockFloor = Math.ceil(scaledHorizonDemand + safetyStock * 0.5);
  if (currentStockUnits < understockFloor || currentStockUnits <= reorderPoint) {
    status = "UNDERSTOCK";
    statusLabel = "Defisit / Understock";
    actionSummary = `Risiko stockout dalam ~${daysOfInventory ?? 0} hari (Kelas ${prediction.sku.abcXyzCell}). Restock +${recommendedRestockUnits.toLocaleString("id-ID")} unit (EOQ optimal ${eoqUnits} unit/PO, ROP ${reorderPoint.toLocaleString("id-ID")} pada SL ${serviceLevelPct}%).`;
  } else if (currentStockUnits > overstockCeiling) {
    status = "OVERSTOCK";
    statusLabel = "Berlebih / Overstock";
    actionSummary = `Surplus +${excessStockUnits.toLocaleString("id-ID")} unit di atas batas atas (${overstockCeiling.toLocaleString("id-ID")}). Aktifkan promo kategori (β = ${prediction.scenario.empiricalPriceBeta}) atau bundling Apriori.`;
  }

  const revenueAtRiskUsd =
    status === "UNDERSTOCK"
      ? Math.round(Math.max(0, scaledHorizonDemand - currentStockUnits) * effectivePriceUsd * 100) / 100
      : 0;
  const overstockValueUsd =
    status === "OVERSTOCK" ? Math.round(excessStockUnits * effectivePriceUsd * 100) / 100 : 0;

  return {
    currentStockUnits,
    leadTimeDays,
    reviewToUnitScale,
    serviceLevelPct,
    serviceLevelZ,
    skuUncertaintyCv: Math.round(skuUncertaintyCv * 1000) / 1000,
    eoqUnits,
    abcClass: prediction.sku.abcClass,
    xyzClass: prediction.sku.xyzClass,
    abcXyzCell: prediction.sku.abcXyzCell,
    scaledHorizonDemand,
    scaledLowerBound,
    scaledUpperBound,
    cqrP10Horizon,
    cqrP90Horizon,
    dailyDemandRate,
    leadTimeDemand,
    safetyStock,
    reorderPoint,
    targetCycleStock,
    stockGapUnits,
    recommendedRestockUnits,
    excessStockUnits,
    daysOfInventory,
    stockCoveragePct,
    status,
    statusLabel,
    actionSummary,
    revenueAtRiskUsd,
    overstockValueUsd,
  };
}

export function predictSingleSku(params: {
  skuId: string;
  horizonDays: ForecastHorizonDays;
  discountPct: number;
  moment: RetailMomentKey;
  currentStockUnits?: number | null;
  leadTimeDays?: number;
  reviewToUnitScale?: number;
  serviceLevelPct?: ServiceLevelPct;
}): B2BSkuPrediction | null {
  const report = loadB2BAnalyticsReport();
  const catalog = loadFullCatalog();
  const sku = catalog.find((x) => x.id === params.skuId);
  if (!sku) return null;

  const horizonDays: ForecastHorizonDays =
    params.horizonDays === 30 || params.horizonDays === 60 || params.horizonDays === 90
      ? params.horizonDays
      : 90;
  const discountPct = Math.max(0, Math.min(30, Math.round(params.discountPct || 0)));
  const moment: RetailMomentKey = MOMENT_CONFIG[params.moment] ? params.moment : "normal";
  const momentCfg = MOMENT_CONFIG[moment];

  const priceUsd = Number(sku.priceUsd ?? Math.round((sku.priceRp / USD_TO_IDR_BENCHMARK) * 100) / 100);
  const effectivePriceUsd = Math.round(priceUsd * (1 - discountPct / 100) * 100) / 100;
  const effectivePriceRp = Math.round((effectivePriceUsd * USD_TO_IDR_BENCHMARK) / 1000) * 1000;

  // 1. Real ML Pre-Launch Annualized Velocity (reviews/year) from 5-Fold OOF Stacking Ensemble & Split CQR
  const productAgeDays = Math.max(30, Number(sku.productAgeDays ?? 730));
  const productAgeYears = Math.round((productAgeDays / 365.25) * 100) / 100;
  const fallbackAnnualVel = Number(sku.soldCount) / Math.max(0.25, productAgeYears);
  const baselineAnnualVelocity = Math.max(
    1,
    Math.round(Number(sku.mlPredictedVelocityPerYear ?? sku.mlPredictedReviews ?? fallbackAnnualVel) * 10) / 10
  );
  const baselinePredictedReviews = baselineAnnualVelocity;

  // 2. Per-Category Observational Cross-Sectional Log-Price Sensitivity beta_c (Train-Only 200x Bootstrap Ridge)
  const catBetaMap: Record<string, number> =
    report?.categoryPriceElasticity?.betaMap ||
    report?.inferenceModel?.categoryPriceElasticityMap ||
    {};
  const globalBeta = Number(
    report?.inferenceModel?.logPriceElasticityBeta ??
      report?.demandRegression?.logPriceElasticityBeta ??
      -0.25
  );
  const hasCatBeta = typeof catBetaMap[sku.category] === "number" && Number.isFinite(catBetaMap[sku.category]);
  const empiricalPriceBeta = hasCatBeta
    ? Number(catBetaMap[sku.category])
    : Number(sku.mlCategoryElasticity ?? globalBeta);
  const elasticitySource = hasCatBeta
    ? `Sensitivitas Harga Cross-Sectional ${CAT_LABELS[sku.category] || sku.category} (β = ${empiricalPriceBeta}, Proksi Observasional)`
    : `Sensitivitas Harga Global Ridge (β = ${empiricalPriceBeta}, Proksi Observasional)`;

  const deltaLogPrice = Math.log1p(effectivePriceUsd) - Math.log1p(priceUsd);
  const priceMult = Math.exp(empiricalPriceBeta * deltaLogPrice);
  const priceLiftPct = Math.round((priceMult - 1) * 1000) / 10;

  // 3. Genuine empirical monthly seasonality index from 38 full months (Jan 2020 - Feb 2023)
  const empiricalSeasonIndex = getEmpiricalMomentIndex(report, moment);
  const seasonLiftPct = Math.round((empiricalSeasonIndex - 1) * 1000) / 10;

  // 4. Horizon projection (30 / 60 / 90 days) scaled from ML Pre-Launch annual velocity × price sensitivity × seasonality
  const monthsCount = horizonDays / 30;
  const monthlyBase = baselineAnnualVelocity / 12;
  const projectedHorizonDemandIndex = Math.max(
    1,
    Math.round(monthlyBase * monthsCount * priceMult * empiricalSeasonIndex * 10) / 10
  );

  // 5. Split Conformal Quantile (P10/P50/P90 annualized velocity/year) scaled directly to horizon
  const holdoutMapePct = Number(report?.timeSeriesForecast?.modelComparison?.[0]?.mapePct ?? 6.76);
  const skuUncertaintyCv = Math.max(0.1, Number(sku.mlUncertaintyCv ?? 0.25));
  const rawP10 = Math.max(1, Number(sku.mlPredP10 ?? baselineAnnualVelocity * 0.45));
  const rawP50 = Math.max(1, Number(sku.mlPredP50 ?? baselineAnnualVelocity));
  const rawP90 = Math.max(rawP50, Number(sku.mlPredP90 ?? baselineAnnualVelocity * 2.1));
  const velFactor = (monthsCount / 12) * priceMult * empiricalSeasonIndex;
  const cqrP10HorizonIndex = Math.max(0.5, Math.round(rawP10 * velFactor * 10) / 10);
  const cqrP50HorizonIndex = Math.max(1, Math.round(rawP50 * velFactor * 10) / 10);
  const cqrP90HorizonIndex = Math.max(projectedHorizonDemandIndex, Math.round(rawP90 * velFactor * 10) / 10);

  const bandFrac = Math.min(0.65, skuUncertaintyCv * (1 + (monthsCount - 1) * 0.08));
  const lowerBoundIndex = Math.max(
    0.5,
    Math.round(projectedHorizonDemandIndex * (1 - bandFrac) * 10) / 10
  );
  const upperBoundIndex = Math.round(projectedHorizonDemandIndex * (1 + bandFrac) * 10) / 10;

  const abcClass = (sku.abcClass || "B") as "A" | "B" | "C";
  const xyzClass = (sku.xyzClass || "Y") as "X" | "Y" | "Z";
  const abcXyzCell = sku.abcXyzCell || `${abcClass}${xyzClass}`;

  const projectedGrossIndexUsd = Math.round(projectedHorizonDemandIndex * effectivePriceUsd * 100) / 100;
  const projectedGrossIndexRp = Math.round((projectedGrossIndexUsd * USD_TO_IDR_BENCHMARK) / 1000) * 1000;

  const highDemandProbPct = Math.round(Number(sku.mlHighDemandProb ?? 0.35) * 1000) / 10;
  const demandTier = getDemandTier(highDemandProbPct);
  const portfolioSegment = sku.mlSegmentName || "Value & Emerging Everyday Basics";

  // Monthly trajectory using actual empirical month seasonality indices
  const allSeason: Array<{ monthNum: number; monthLabel: string; seasonalityIndex: number }> =
    report?.timeSeriesForecast?.monthlySeasonality || [];
  const startMonth = momentCfg.months[0] || 1;
  const monthlyTrajectory = [];
  for (let i = 0; i < monthsCount; i++) {
    const mNum = ((startMonth - 1 + i) % 12) + 1;
    const found = allSeason.find((m) => m.monthNum === mNum);
    const sIdx = Number(found?.seasonalityIndex ?? empiricalSeasonIndex);
    const mDemand = Math.max(0.5, Math.round(monthlyBase * priceMult * sIdx * 10) / 10);
    monthlyTrajectory.push({
      monthLabel: found?.monthLabel || `Bulan ${i + 1}`,
      seasonIndex: sIdx,
      demandIndex: mDemand,
      grossIndexUsd: Math.round(mDemand * effectivePriceUsd * 100) / 100,
    });
  }

  // 6. Transparent Pre-Launch feature explanation grounded in actual SKU values vs category medians
  const catMedians = getCategoryMedianPricesUsd();
  const catMedianUsd = catMedians[sku.category] || 29.99;
  const numImages = Number(sku.numImages ?? 4);
  const numFeatures = Number(sku.numFeatures ?? 4);
  const storeSkuCount = Number(sku.storeSkuCount ?? 1);

  const topShap = report?.demandRegression?.shapExplainability?.globalImportance?.[0];
  const topDriverPct = Number(topShap?.importancePct ?? 25.0);
  const featureBreakdown: B2BSkuPrediction["featureBreakdown"] = [
    {
      variable: `Skala & Ekuitas Brand Katalog (Driver Pra-Peluncuran #1 · ~${topDriverPct.toFixed(1)}% SHAP)`,
      observedValue: `${sku.brand} (${storeSkuCount} SKU di katalog · historis ${sku.soldCount.toLocaleString("id-ID")} ulasan)`,
      modelDirection: storeSkuCount >= 5 ? "positive" : storeSkuCount <= 1 ? "negative" : "neutral",
      detail:
        storeSkuCount >= 5
          ? "Brand memiliki rekam jejak portofolio kuat pada data latih pra-peluncuran (tanpa memakai rating pasca-jual)."
          : "Brand berskala niche/tunggal; prediksi bertumpu pada teks produk, kategori, dan posisi harga.",
    },
    {
      variable: "Posisi Harga & Sensitivitas Cross-Sectional (β = " + empiricalPriceBeta.toFixed(2) + ")",
      observedValue:
        discountPct > 0
          ? `$${effectivePriceUsd.toFixed(2)} USD (diskon ${discountPct}% dari $${priceUsd.toFixed(2)})`
          : `$${priceUsd.toFixed(2)} USD (median kategori $${catMedianUsd.toFixed(2)})`,
      modelDirection:
        discountPct > 0 || priceUsd <= catMedianUsd
          ? "positive"
          : priceUsd > catMedianUsd * 1.4
          ? "negative"
          : "neutral",
      detail:
        discountPct > 0
          ? `Simulasi parametrik berbasis sensitivitas cross-sectional observasional (β = ${empiricalPriceBeta}, bukan A/B test kausal) menggeser proyeksi ${priceLiftPct >= 0 ? "+" : ""}${priceLiftPct}%.`
          : `Posisi harga ${Math.round((priceUsd / catMedianUsd) * 100)}% terhadap median kategori ${CAT_LABELS[sku.category] || sku.category}.`,
    },
    {
      variable: "Indeks Musiman Makro 38 Bulan (2020–2023)",
      observedValue: `${empiricalSeasonIndex.toFixed(3)}× (${seasonLiftPct >= 0 ? "+" : ""}${seasonLiftPct}%)`,
      modelDirection: empiricalSeasonIndex > 1.03 ? "positive" : empiricalSeasonIndex < 0.97 ? "negative" : "neutral",
      detail: `Proksi musiman makro dari 16.326 ulasan terverifikasi kategori Clothing_Shoes_and_Jewelry pada periode ${momentCfg.label}.`,
    },
    {
      variable: "Kelengkapan Konten Pra-Peluncuran (Foto, Fitur & Teks)",
      observedValue: `${numImages} foto · ${numFeatures} poin fitur · ★ ${sku.rating} (observasi pasca-jual, tidak masuk model)`,
      modelDirection: numImages >= 5 || numFeatures >= 5 ? "positive" : numImages <= 2 ? "negative" : "neutral",
      detail: "Kelengkapan foto katalog, poin fitur, dan informasi teks NLP menjadi tuas pra-peluncuran yang dapat dikendalikan tim merchandising.",
    },
  ];

  // 7. Data-driven operational recommendations
  const b2bRecommendations: string[] = [];
  if (sku.rating < 3.9) {
    b2bRecommendations.push(
      `Catatan Kualitas Historis (Rating observasi ★ ${sku.rating}): Lakukan audit keluhan bahan/sizing sebelum menambah stok, meski fitur rating dieksklusi dari model prediksi pra-peluncuran.`
    );
  } else if (highDemandProbPct >= 65) {
    b2bRecommendations.push(
      `SKU Berkecepatan Tinggi (Probabilitas Top-25% Velocity ${highDemandProbPct}%): Prioritaskan ketersediaan stok menjelang puncak musiman Desember–Januari.`
    );
  } else {
    b2bRecommendations.push(
      `Klaster ${portfolioSegment}: Optimalkan kelengkapan konten (foto, judul, poin fitur) dan uji bundling lintas kategori berbasis afinitas pengulas.`
    );
  }

  if (discountPct > 0) {
    b2bRecommendations.push(
      `Skenario Parametrik Diskon ${discountPct}% (β observasional = ${empiricalPriceBeta}): Proyeksi indeks naik ${priceLiftPct >= 0 ? "+" : ""}${priceLiftPct}%; validasikan lewat uji promo A/B terbatas agar margin bersih ($${effectivePriceUsd.toFixed(2)} USD) tetap terjaga.`
    );
  }
  if (numImages < 4) {
    b2bRecommendations.push(
      `Optimasi Katalog Visual: Produk baru memiliki ${numImages} foto — menambah variasi sudut & detail bahan merupakan tuas pra-peluncuran langsung pada model ML.`
    );
  }

  // 8. Apriori Market Basket Lift-ranked cross-sell bundles (real co-purchase lift × ML High-Demand prob)
  const liftRow: Record<string, number> =
    report?.marketBasketAssociation?.categoryLiftMatrix?.[sku.category] || {};
  const crossPool = catalog
    .filter(
      (c) =>
        c.id !== sku.id &&
        c.category !== sku.category &&
        c.gender === sku.gender &&
        c.rating >= 4.3
    )
    .sort((a, b) => {
      const liftA = Number(liftRow[a.category] ?? 1.0);
      const liftB = Number(liftRow[b.category] ?? 1.0);
      const scoreA = liftA * (0.4 + Number(a.mlHighDemandProb ?? 0.3));
      const scoreB = liftB * (0.4 + Number(b.mlHighDemandProb ?? 0.3));
      return scoreB - scoreA;
    });

  const seenCats = new Set<string>();
  const crossSellBundles: B2BSkuPrediction["crossSellBundles"] = [];
  for (const cand of crossPool) {
    if (seenCats.has(cand.category)) continue;
    seenCats.add(cand.category);
    const cPriceUsd = Number(cand.priceUsd ?? Math.round((cand.priceRp / USD_TO_IDR_BENCHMARK) * 100) / 100);
    const combUsd = Math.round((effectivePriceUsd + cPriceUsd) * 100) / 100;
    crossSellBundles.push({
      id: cand.id,
      name: cand.name,
      brand: cand.brand,
      category: cand.category,
      subgroup: cand.subgroup || cand.subCategory,
      priceUsd: cPriceUsd,
      priceRp: cand.priceRp,
      rating: cand.rating,
      reviewCount: cand.soldCount,
      imageUrl: cand.imageUrl,
      associationLift: Number(liftRow[cand.category] ?? 1.0),
      combinedBundleUsd: combUsd,
      combinedBundleRp: Math.round((combUsd * USD_TO_IDR_BENCHMARK) / 1000) * 1000,
    });
    if (crossSellBundles.length >= 3) break;
  }

  const prediction: B2BSkuPrediction = {
    sku: {
      id: sku.id,
      name: sku.name,
      brand: sku.brand,
      category: sku.category,
      categoryLabel: CAT_LABELS[sku.category] || sku.category,
      subCategory: sku.subCategory,
      subgroup: sku.subgroup || sku.subCategory,
      gender: sku.gender,
      hijabFriendly: sku.hijabFriendly,
      colorName: sku.colorName,
      colorHex: sku.colorHex,
      material: sku.material,
      priceUsd,
      priceRp: sku.priceRp,
      rating: sku.rating,
      reviewCount: sku.soldCount,
      releaseYear: Number(sku.releaseYear ?? 2021),
      productAgeYears,
      numImages,
      numFeatures,
      storeSkuCount,
      abcClass,
      xyzClass,
      abcXyzCell,
      imageUrl: sku.imageUrl,
      productUrl: sku.productUrl || sku.shopeeUrl,
    },
    scenario: {
      horizonDays,
      discountPct,
      moment,
      momentLabel: momentCfg.label,
      empiricalSeasonIndex,
      empiricalPriceBeta,
      elasticitySource,
    },
    mlInference: {
      baselinePredictedReviews,
      baselineAnnualVelocity,
      highDemandProbPct,
      projectedHorizonDemandIndex,
      lowerBoundIndex,
      upperBoundIndex,
      cqrP10HorizonIndex,
      cqrP50HorizonIndex,
      cqrP90HorizonIndex,
      skuUncertaintyCv: Math.round(skuUncertaintyCv * 1000) / 1000,
      priceLiftPct,
      seasonLiftPct,
      effectivePriceUsd,
      effectivePriceRp,
      projectedGrossIndexUsd,
      projectedGrossIndexRp,
      demandTier,
      portfolioSegment,
      holdoutMapePct,
      monthlyTrajectory,
    },
    featureBreakdown,
    b2bRecommendations,
    crossSellBundles,
  };

  if (
    params.currentStockUnits !== undefined &&
    params.currentStockUnits !== null &&
    Number.isFinite(Number(params.currentStockUnits))
  ) {
    prediction.inventoryAssessment = assessSkuInventory({
      prediction,
      currentStockUnits: Number(params.currentStockUnits),
      leadTimeDays: params.leadTimeDays,
      reviewToUnitScale: params.reviewToUnitScale,
      serviceLevelPct: params.serviceLevelPct,
    });
  }

  return prediction;
}

export function buildComparisonVerdict(a: B2BSkuPrediction, b: B2BSkuPrediction): B2BComparisonVerdict {
  const demandDiff =
    Math.round((a.mlInference.projectedHorizonDemandIndex - b.mlInference.projectedHorizonDemandIndex) * 10) / 10;
  const probDiffPct =
    Math.round((a.mlInference.highDemandProbPct - b.mlInference.highDemandProbPct) * 10) / 10;
  const grossDiffUsd =
    Math.round((a.mlInference.projectedGrossIndexUsd - b.mlInference.projectedGrossIndexUsd) * 100) / 100;

  const winnerDemand: "A" | "B" | "TIE" = demandDiff > 0.5 ? "A" : demandDiff < -0.5 ? "B" : "TIE";
  const winnerProbability: "A" | "B" | "TIE" = probDiffPct > 1 ? "A" : probDiffPct < -1 ? "B" : "TIE";
  const winnerGrossIndex: "A" | "B" | "TIE" = grossDiffUsd > 5 ? "A" : grossDiffUsd < -5 ? "B" : "TIE";

  const top = winnerDemand === "B" ? b : a;
  const other = winnerDemand === "B" ? a : b;
  const topLabel = winnerDemand === "B" ? "Produk B" : "Produk A";

  const summary =
    winnerDemand === "TIE"
      ? `Produk A (${a.sku.subgroup}) dan Produk B (${b.sku.subgroup}) memiliki proyeksi indeks permintaan yang berimbang pada skenario ${a.scenario.horizonDays} hari.`
      : `${topLabel} (${top.sku.brand} — ${top.sku.subgroup}) diproyeksikan unggul ${Math.abs(demandDiff)} poin indeks permintaan dengan probabilitas High-Demand ${top.mlInference.highDemandProbPct}% dibanding ${other.mlInference.highDemandProbPct}% pada skenario ${a.scenario.horizonDays} hari (${a.scenario.momentLabel}).`;

  const totalScore =
    a.mlInference.projectedHorizonDemandIndex + b.mlInference.projectedHorizonDemandIndex || 1;
  const shareA = Math.min(75, Math.max(25, Math.round((a.mlInference.projectedHorizonDemandIndex / totalScore) * 100)));
  const shareB = 100 - shareA;

  const allocationRecommendation = `Heuristik pembobotan proporsional indeks kecepatan permintaan (dibatasi 25%–75% untuk diversifikasi risiko): ${shareA}% untuk Produk A (${a.sku.brand}) dan ${shareB}% untuk Produk B (${b.sku.brand}).`;

  return {
    winnerDemand,
    winnerProbability,
    winnerGrossIndex,
    demandDiff,
    probDiffPct,
    grossDiffUsd,
    summary,
    allocationRecommendation,
  };
}

export interface B2BBatchInventoryInputRow {
  skuId: string;
  currentStock: number;
  leadTimeDays?: number;
}

export interface B2BBatchInventoryRow {
  skuId: string;
  name: string;
  brand: string;
  category: string;
  subgroup: string;
  imageUrl: string;
  priceUsd: number;
  effectivePriceUsd: number;
  rating: number;
  highDemandProbPct: number;
  portfolioSegment: string;
  assessment: B2BInventoryAssessment;
}

export interface B2BBatchInventoryResult {
  horizonDays: ForecastHorizonDays;
  discountPct: number;
  moment: RetailMomentKey;
  reviewToUnitScale: number;
  defaultLeadTimeDays: number;
  serviceLevelPct: ServiceLevelPct;
  summary: {
    totalEvaluated: number;
    understockCount: number;
    optimalCount: number;
    overstockCount: number;
    totalCurrentStock: number;
    totalProjectedDemand: number;
    totalRecommendedRestock: number;
    totalExcessStock: number;
    totalRevenueAtRiskUsd: number;
    totalOverstockValueUsd: number;
  };
  rows: B2BBatchInventoryRow[];
  unmatchedSkuIds: string[];
}

export function evaluateBatchInventory(params: {
  items: B2BBatchInventoryInputRow[];
  horizonDays: ForecastHorizonDays;
  discountPct: number;
  moment: RetailMomentKey;
  defaultLeadTimeDays?: number;
  reviewToUnitScale?: number;
  serviceLevelPct?: ServiceLevelPct;
}): B2BBatchInventoryResult {
  const horizonDays: ForecastHorizonDays =
    params.horizonDays === 30 || params.horizonDays === 60 || params.horizonDays === 90
      ? params.horizonDays
      : 90;
  const discountPct = Math.max(0, Math.min(30, Math.round(Number(params.discountPct) || 0)));
  const moment: RetailMomentKey = MOMENT_CONFIG[params.moment] ? params.moment : "normal";
  const defaultLeadTimeDays = Math.max(
    1,
    Math.min(60, Math.round(Number(params.defaultLeadTimeDays) || 14))
  );
  const rawScale = Number(params.reviewToUnitScale);
  const reviewToUnitScale = rawScale === 5 || rawScale === 10 ? rawScale : 1;
  const rawSvc = Number(params.serviceLevelPct);
  const serviceLevelPct: ServiceLevelPct = rawSvc === 90 || rawSvc === 99 ? rawSvc : 95;

  const seen = new Set<string>();
  const rows: B2BBatchInventoryRow[] = [];
  const unmatchedSkuIds: string[] = [];

  for (const item of params.items.slice(0, 250)) {
    const skuId = String(item.skuId || "").trim();
    if (!skuId || seen.has(skuId)) continue;
    seen.add(skuId);

    const lt =
      item.leadTimeDays && Number.isFinite(Number(item.leadTimeDays)) && Number(item.leadTimeDays) > 0
        ? Number(item.leadTimeDays)
        : defaultLeadTimeDays;

    const pred = predictSingleSku({
      skuId,
      horizonDays,
      discountPct,
      moment,
      currentStockUnits: Math.max(0, Math.round(Number(item.currentStock) || 0)),
      leadTimeDays: lt,
      reviewToUnitScale,
      serviceLevelPct,
    });

    if (!pred || !pred.inventoryAssessment) {
      unmatchedSkuIds.push(skuId);
      continue;
    }

    rows.push({
      skuId: pred.sku.id,
      name: pred.sku.name,
      brand: pred.sku.brand,
      category: pred.sku.category,
      subgroup: pred.sku.subgroup,
      imageUrl: pred.sku.imageUrl,
      priceUsd: pred.sku.priceUsd,
      effectivePriceUsd: pred.mlInference.effectivePriceUsd,
      rating: pred.sku.rating,
      highDemandProbPct: pred.mlInference.highDemandProbPct,
      portfolioSegment: pred.mlInference.portfolioSegment,
      assessment: pred.inventoryAssessment,
    });
  }

  const urgencyOrder: Record<InventoryStatus, number> = {
    UNDERSTOCK: 0,
    OVERSTOCK: 1,
    OPTIMAL: 2,
  };
  rows.sort((a, b) => {
    const uDiff = urgencyOrder[a.assessment.status] - urgencyOrder[b.assessment.status];
    if (uDiff !== 0) return uDiff;
    if (a.assessment.status === "UNDERSTOCK") {
      return b.assessment.recommendedRestockUnits - a.assessment.recommendedRestockUnits;
    }
    if (a.assessment.status === "OVERSTOCK") {
      return b.assessment.excessStockUnits - a.assessment.excessStockUnits;
    }
    return b.assessment.scaledHorizonDemand - a.assessment.scaledHorizonDemand;
  });

  const summary = rows.reduce(
    (acc, r) => {
      acc.totalEvaluated += 1;
      if (r.assessment.status === "UNDERSTOCK") acc.understockCount += 1;
      else if (r.assessment.status === "OVERSTOCK") acc.overstockCount += 1;
      else acc.optimalCount += 1;
      acc.totalCurrentStock += r.assessment.currentStockUnits;
      acc.totalProjectedDemand =
        Math.round((acc.totalProjectedDemand + r.assessment.scaledHorizonDemand) * 10) / 10;
      acc.totalRecommendedRestock += r.assessment.recommendedRestockUnits;
      acc.totalExcessStock += r.assessment.excessStockUnits;
      acc.totalRevenueAtRiskUsd =
        Math.round((acc.totalRevenueAtRiskUsd + r.assessment.revenueAtRiskUsd) * 100) / 100;
      acc.totalOverstockValueUsd =
        Math.round((acc.totalOverstockValueUsd + r.assessment.overstockValueUsd) * 100) / 100;
      return acc;
    },
    {
      totalEvaluated: 0,
      understockCount: 0,
      optimalCount: 0,
      overstockCount: 0,
      totalCurrentStock: 0,
      totalProjectedDemand: 0,
      totalRecommendedRestock: 0,
      totalExcessStock: 0,
      totalRevenueAtRiskUsd: 0,
      totalOverstockValueUsd: 0,
    }
  );

  return {
    horizonDays,
    discountPct,
    moment,
    reviewToUnitScale,
    defaultLeadTimeDays,
    serviceLevelPct,
    summary,
    rows,
    unmatchedSkuIds,
  };
}
