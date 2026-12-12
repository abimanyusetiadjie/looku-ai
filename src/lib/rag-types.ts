/**
 * LookU Multimodal Hybrid RAG Type Definitions
 * Shared across offline ingestion/indexing scripts, server RAG engine, and Chat/Vision APIs.
 */

export type RagSkuCategory = "atasan" | "bawahan" | "outer_hijab" | "sepatu" | "aksesoris";
export type RagGender = "wanita" | "pria" | "unisex";
export type RagColorFamily = "neutral" | "earth" | "pastel" | "dark" | "accent";

export interface RagCatalogSku {
  id: string;
  name: string;
  brand: string;
  category: RagSkuCategory;
  subCategory: string;
  gender: RagGender;
  hijabFriendly: boolean;
  colorName: string;
  colorHex: string;
  colorFamily: RagColorFamily;
  material: string;
  priceUsd?: number;
  priceRp: number;
  occasions: string[];
  vibes: string[];
  skinTones: Array<"fair" | "light" | "medium" | "tan" | "deep">;
  imageUrl: string;
  productUrl?: string;
  shopeeQuery?: string;
  shopeeUrl: string;
  rating: number;
  soldCount: number;
  parentAsin?: string;
  subgroup?: string;
  releaseYear?: number;
  productAgeDays?: number;
  numImages?: number;
  numFeatures?: number;
  descriptionLen?: number;
  storeSkuCount?: number;
  mlPredictedVelocityPerYear?: number;
  mlPredictedReviews?: number;
  mlHighDemandProb?: number;
  mlSegmentName?: string;
  mlPredP10?: number;
  mlPredP50?: number;
  mlPredP90?: number;
  mlUncertaintyCv?: number;
  mlCategoryElasticity?: number;
  abcClass?: "A" | "B" | "C";
  xyzClass?: "X" | "Y" | "Z";
  abcXyzCell?: string;
  source:
    | "amazon_reviews_2023_ucsd"
    | "official_indonesian_brand"
    | "verified_official_35"
    | "real_shopee_indonesia"
    | "real_fashion_packshots"
    | "curated_lookbook_300"
    | "shopee_brand_matrix"
    | "shopee_csv_import";
  searchText: string;
}

export interface RagScoredSku extends RagCatalogSku {
  scores: {
    vector: number;
    bm25: number;
    metadata: number;
    hybrid: number;
  };
}

export interface RagConversationTurn {
  role: "user" | "assistant";
  text: string;
}

export interface RagSessionSkuSnapshot {
  id: string;
  category: RagSkuCategory;
  name: string;
  brand: string;
  color: string;
  material: string;
  priceRp: number;
  rating: number;
  soldCount: number;
}

export interface RagSessionContext {
  gender?: "pria" | "wanita" | "hijab" | "any";
  hijabRequired?: boolean;
  maxTotalBudgetRp?: number | null;
  occasions?: string[];
  vibes?: string[];
  preferredColors?: string[];
  avoidColors?: string[];
  avoidSubCategories?: string[];
  skinTone?: "fair" | "light" | "medium" | "tan" | "deep" | null;
  ownedItem?: RagQueryIntent["ownedItem"];
  neededSlots?: RagSkuCategory[];
  lastSkuIds?: string[];
  shownSkuIds?: string[];
  lastItems?: RagSessionSkuSnapshot[];
}

export interface RagQueryIntent {
  rawQuery: string;
  gender: "pria" | "wanita" | "hijab" | "any";
  hijabRequired: boolean;
  maxTotalBudgetRp: number | null;
  minTotalBudgetRp: number | null;
  occasions: string[];
  vibes: string[];
  preferredColors: string[];
  avoidColors: string[];
  avoidSubCategories?: string[];
  avoidSlots?: RagSkuCategory[];
  preferredMaterials?: string[];
  monochromeRequested?: boolean;
  styleNotes?: string[];
  unavailableNotice?: { requestedTerm: string; reason: string } | null;
  skinTone: "fair" | "light" | "medium" | "tan" | "deep" | null;
  ownedItem: {
    slot: RagSkuCategory;
    name: string;
    color?: string;
    material?: string;
    vibe?: string;
  } | null;
  ownedItems?: Array<NonNullable<RagQueryIntent["ownedItem"]>>;
  neededSlots: RagSkuCategory[];
  requestedSubCategories?: Partial<Record<RagSkuCategory, string>>;
  preferredBrands?: string[];
  isSingleSlotSearch?: boolean;
  targetSwapSlots?: RagSkuCategory[];
  semanticQuery: string;
  inheritedFromMemory?: boolean;
}

export interface RagSlotCandidates {
  atasan: RagScoredSku[];
  bawahan: RagScoredSku[];
  outer_hijab: RagScoredSku[];
  sepatu: RagScoredSku[];
  aksesoris: RagScoredSku[];
}

export interface RagUserTasteProfile {
  preferredColors?: string[];
  preferredFormality?: 0 | 1 | 2 | 3 | null;
  preferredPriceTier?: "budget" | "mid" | "premium" | null;
  likedBrands?: string[];
  dislikedSkuIds?: string[];
  interactionCount?: number;
}

export interface RagClarifyingOption {
  label: string;
  prompt: string;
  dimension: "gender" | "occasion" | "budget" | "color" | "expand";
}

export interface RagTelemetry {
  mode: "supabase_pgvector" | "hybrid_in_memory_vector" | "hybrid_bm25_fallback";
  catalogSize: number;
  filteredPoolSize: number;
  embeddingUsed: boolean;
  embeddingDims: number;
  retrievalLatencyMs: number;
  totalLatencyMs: number;
  groundedSkuIds: string[];
  hallucinationPrevented: boolean;
  budgetConstraintSatisfied: boolean;
  genderConstraintSatisfied: boolean;
  proseFactualityVerified?: boolean;
  coherenceScore?: number;
  domainGuardClass?: string;
  unavailableNoticeActive?: boolean;
  cacheHit?: boolean;
  visualColorMatchedCount?: number;
  patternClashesPrevented?: number;
  personalizationApplied?: boolean;
  clarificationSuggested?: boolean;
}

export interface RagIngestReport {
  generatedAt: string;
  rawSourcesScanned: Record<string, number>;
  duplicatesRemoved: number;
  spamTitlesCleaned: number;
  deadUrlsFiltered: number;
  finalSkuCount: number;
  byCategory: Record<string, number>;
  byGender: Record<string, number>;
  bySource: Record<string, number>;
  uniqueBrands: number;
  priceRangeRp: { min: number; max: number; median: number };
}
