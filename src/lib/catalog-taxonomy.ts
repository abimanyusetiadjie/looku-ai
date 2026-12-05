/**
 * Unified Fashion Catalog Taxonomy & Apple-to-Apple Context Helpers
 * Shared across Public Catalog (/lookbook) and Executive BI Compare (/admin).
 */

export interface CategoryOption {
  id: string;
  label: string;
  shortLabel: string;
}

export interface SubCategoryOption {
  id: string;
  category: string;
  label: string;
  contextPhrase: string; // Used in Apple-to-Apple badge e.g. "Celana Jeans vs Celana Jeans"
}

export const CATALOG_CATEGORIES: CategoryOption[] = [
  { id: "all", label: "Semua Kategori", shortLabel: "Semua" },
  { id: "atasan", label: "Atasan & Baju", shortLabel: "Atasan" },
  { id: "bawahan", label: "Celana & Rok", shortLabel: "Bawahan" },
  { id: "outer_hijab", label: "Jaket & Outer", shortLabel: "Outer & Knit" },
  { id: "sepatu", label: "Sepatu", shortLabel: "Sepatu" },
  { id: "aksesoris", label: "Tas & Aksesoris", shortLabel: "Tas & Akses." },
];

export const CATALOG_SUBCATEGORIES: SubCategoryOption[] = [
  // Atasan & Baju
  { id: "tshirt", category: "atasan", label: "Kaos & Blus", contextPhrase: "Kaos & Blus" },
  { id: "shirt", category: "atasan", label: "Kemeja & Polo", contextPhrase: "Kemeja & Polo" },
  { id: "dress", category: "atasan", label: "Dress & Jumpsuit", contextPhrase: "Dress & Jumpsuit" },
  // Bawahan (Celana & Rok)
  { id: "trousers", category: "bawahan", label: "Celana Panjang & Chino", contextPhrase: "Celana Panjang" },
  { id: "jeans", category: "bawahan", label: "Celana Jeans", contextPhrase: "Celana Jeans" },
  { id: "shorts", category: "bawahan", label: "Celana Pendek", contextPhrase: "Celana Pendek" },
  { id: "skirt", category: "bawahan", label: "Rok", contextPhrase: "Rok" },
  // Jaket & Outer
  { id: "outer", category: "outer_hijab", label: "Jaket, Coat & Blazer", contextPhrase: "Jaket & Blazer" },
  { id: "knit_outer", category: "outer_hijab", label: "Sweater & Hoodie", contextPhrase: "Sweater & Hoodie" },
  { id: "hijab", category: "outer_hijab", label: "Scarf & Syal", contextPhrase: "Scarf & Syal" },
  // Sepatu
  { id: "sneakers", category: "sepatu", label: "Sneakers & Sport", contextPhrase: "Sneakers" },
  { id: "sandals", category: "sepatu", label: "Sandal, Flats & Mules", contextPhrase: "Sandal & Flats" },
  { id: "loafers", category: "sepatu", label: "Loafers, Formal & Heels", contextPhrase: "Sepatu Formal" },
  { id: "boots", category: "sepatu", label: "Boots", contextPhrase: "Boots" },
  // Tas & Aksesoris
  { id: "bag", category: "aksesoris", label: "Tas & Dompet", contextPhrase: "Tas & Dompet" },
  { id: "accessories", category: "aksesoris", label: "Aksesoris Fashion", contextPhrase: "Aksesoris" },
];

export const OCCASION_OPTIONS: Array<{ id: string; label: string }> = [
  { id: "all", label: "Semua Acara" },
  { id: "kantor", label: "Kantor & Kerja" },
  { id: "formal", label: "Formal" },
  { id: "kuliah", label: "Kuliah" },
  { id: "hangout", label: "Hangout" },
  { id: "santai", label: "Santai Harian" },
  { id: "olahraga", label: "Olahraga" },
  { id: "kondangan", label: "Kondangan / Pesta" },
];

export const CATEGORY_LABEL_MAP: Record<string, string> = Object.fromEntries(
  CATALOG_CATEGORIES.filter((c) => c.id !== "all").map((c) => [c.id, c.label])
);

export const SUBCATEGORY_LABEL_MAP: Record<string, string> = Object.fromEntries(
  CATALOG_SUBCATEGORIES.map((s) => [s.id, s.label])
);

export function getCategoryLabel(cat?: string): string {
  if (!cat) return "Lainnya";
  return CATEGORY_LABEL_MAP[cat] || cat;
}

export function getSubCategoryLabel(sub?: string, fallbackCat?: string): string {
  if (sub && SUBCATEGORY_LABEL_MAP[sub]) return SUBCATEGORY_LABEL_MAP[sub];
  return getCategoryLabel(fallbackCat);
}

export function getSubCategoriesForCategory(cat: string): SubCategoryOption[] {
  if (!cat || cat === "all") return CATALOG_SUBCATEGORIES;
  return CATALOG_SUBCATEGORIES.filter((s) => s.category === cat);
}

export function getGenderLabel(gender?: string): string {
  if (gender === "pria") return "Pria";
  if (gender === "wanita") return "Wanita";
  return "Unisex";
}

/**
 * Checks if two SKUs are strictly Apple-to-Apple comparable.
 * - strict = true (default): exact same category AND subCategory (e.g. Celana Jeans vs Celana Jeans)
 * - strict = false: same broad category (e.g. Celana Jeans vs Celana Chino inside Bawahan)
 */
export function isAppleToAppleMatch(
  a: { category: string; subCategory?: string; gender?: string },
  b: { category: string; subCategory?: string; gender?: string },
  opts?: { strictSubCategory?: boolean; sameGender?: boolean }
): boolean {
  if (a.category !== b.category) return false;
  if (opts?.strictSubCategory !== false && a.subCategory && b.subCategory) {
    if (a.subCategory !== b.subCategory) return false;
  }
  if (opts?.sameGender && a.gender && b.gender && a.gender !== b.gender) {
    return false;
  }
  return true;
}
