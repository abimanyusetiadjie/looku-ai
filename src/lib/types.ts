export type GenderPreference = "female" | "male" | "unisex";

export type SkinToneType =
  | "fair" // Putih Gading
  | "light" // Kuning Langsat
  | "medium" // Sawo Matang
  | "tan" // Eksotis Tropis
  | "deep"; // Deep Bronze

export type AgeRangeType =
  | "teens" // 15-19
  | "20s" // 20-29 (Kuliah & First Job)
  | "30s" // 30-39 (Career & Young Chic)
  | "40s_plus"; // 40+ (Mature & Polished)

export type OccasionType =
  | "kuliah"
  | "kantor"
  | "hangout"
  | "kondangan"
  | "dating"
  | "olahraga"
  | "santai_rumah";

export type WeatherType =
  | "panas_terik"
  | "hujan_dingin"
  | "ruangan_ac"
  | "mendung_lembab";

export type BudgetRange =
  | "hemat" // < 200rb
  | "menengah" // 200rb - 500rb
  | "premium" // > 500rb
  | "bebas";

export type VibeStyle =
  | "casual_clean"
  | "korean_soft"
  | "earthy_minimalist"
  | "streetwear"
  | "smart_formal"
  | "vintage_retro";

export interface UserPreferences {
  stylingMode?: "solo" | "couple" | "bestie";
  gender: GenderPreference;
  skinTone: SkinToneType;
  ageRange: AgeRangeType;
  occasion: OccasionType;
  isModestHijab: boolean;
  hijabMaterial?: "voal" | "pashmina" | "paris" | "jersey" | "bebas";
  fittingPreference?: "oversized" | "regular" | "smart_tucked";
  weather: WeatherType;
  budget: BudgetRange;
  vibe: VibeStyle;
  customNotes?: string;
  ownedItem?: string; // Item pakaian yang sudah dimiliki pengguna untuk di-mix & match
}

export type FashionBrand = "UNIQLO" | "H&M" | "ZARA" | "COS" | "LOCAL_CURATED";

/**
 * 3-Layer Hybrid Visual Architecture for LookU:
 * - "editorial_ai": Layer 1 — Product-Conditioned AI Editorial Visual (Cross-Brand Styling + Verified SKUs)
 * - "real_packshot": Layer 2 — Authentic Official Brand Packshot / Catalog Reference
 * - "real_ootd": Layer 3 — Real OOTD Photography (Ground Truth Nusantara Validation Set)
 */
export type VisualSourceType = "editorial_ai" | "real_ootd" | "real_packshot";

export interface OutfitItem {
  category: "atasan" | "bawahan" | "outer_hijab" | "sepatu" | "aksesoris";
  skuId?: string;
  name: string;
  material: string;
  color: string;
  colorHex?: string;
  estimatedPrice: string;
  shopeeQuery: string;
  tokopediaQuery?: string;
  shopeeUrl?: string; // Direct link affiliate/toko resmi Shopee yang diatur Admin
  tokopediaUrl?: string; // Direct link toko resmi Tokopedia yang diatur Admin
  imageUrl?: string;
  isOwnedItem?: boolean; // True jika item ini adalah baju milik pengguna sendiri
  brand?: FashionBrand | string;
  brandUrl?: string; // Direct link ke toko resmi brand (e.g. uniqlo.com/id atau id.hm.com)
  isOfficialBrand?: boolean;
  isVerifiedDupe?: boolean;
  dupeBrand?: string;
  dupePrice?: string;
  dupeUrl?: string;
  cropConfig?: {
    isCrop: boolean;
    position: string;
    scale: string;
    heroUrl: string;
  };
}

export interface OOTDRecommendation {
  id: string;
  title: string;
  tagline: string;
  overallVibe: string;
  comfortRating: number;
  affordabilityRating: number;
  modestFriendly: boolean;
  skinToneMatch: string; // Deskripsi kecocokan dengan warna kulit
  whyItWorks: string;
  stylingTip: string;
  colorPalette: { name: string; hex: string }[];
  items: OutfitItem[];
  createdAt: string;
  flatlayImages?: string[];
  sweatStainResistance?: string; // Sweat-Stain Resistance Scoring (SSRS)
  hijabHarmonyTip?: string; // Panduan kombinasi warna hijab/pashmina
  costPerWearSavings?: string; // Estimasi penghematan Capsule Re-mix
  isGoldenSignature?: boolean;
  is_verified?: boolean;
  is_published?: boolean;
  visualSource?: VisualSourceType;
  heroImage?: string; // Foto model utama untuk crop & visual hero
  shopeeUrl?: string; // Direct outfit set link di Shopee
  tokopediaUrl?: string;
}

export interface TrendingLook {
  id: string;
  title: string;
  vibe: string;
  tag: string;
  category: string;
  skinToneRecommendation: string;
  priceRange: string;
  image: string;
  likes: number;
  likesCount?: number;
  outfit: OOTDRecommendation;
  isGoldenSignature?: boolean;
  is_verified?: boolean;
  is_published?: boolean;
  visualSource?: VisualSourceType;
  brand?: string;
  detailImage?: string;
  shopeeUrl?: string; // Direct affiliate link untuk outfit ini
  tokopediaUrl?: string;
}

export interface WaitlistEntry {
  email: string;
  whatsapp?: string;
  name?: string;
  favoriteStyle?: string;
  skinTone?: SkinToneType;
  createdAt: string;
}

export interface ChatOutfitCard {
  id: string;
  presetKey: string;
  title: string;
  subtitle: string;
  tagline: string;
  fabricNote: string;
  image: string;
  swatches: { name: string; hex: string }[];
  priceRange: string;
  totalPriceRp?: number;
  climateBadge: string;
  studioParam: string;
  itemsSummary: string;
  items: OutfitItem[];
  ragGrounded?: boolean;
  displayMode?: "outfit" | "single_item_list";
  slotAlternatives?: Record<string, OutfitItem[]>;
}
