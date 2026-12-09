/**
 * LookU Lightweight Hybrid RAG Engine (`src/lib/rag-engine.ts`)
 *
 * 3-Stage Hybrid Retrieval-Augmented Generation for Indonesian Fashion E-Commerce:
 *  Stage 1: Structured Intent & Constraint Extraction (Gender, Hijab, Budget Rp, Occasion, Vibe, Owned Item / Vision)
 *  Stage 2: Hard Metadata Filter + Hybrid Scoring (Gemini-Embedding-001 256d Cosine + BM25 + Harmony Reranking)
 *  Stage 3: Budget-Aware Grounded Outfit Assembly (Zero Hallucination — 100% real catalog SKU IDs)
 *
 * Works seamlessly with both:
 *  - Pre-computed 256-dim int8 neural vectors (`data/rag-index.json`) loaded in RAM (<10ms latency, zero-downtime)
 *  - Optional Supabase `pgvector` RPC (`match_fashion_skus`) when cloud index is populated
 */

import fs from "node:fs";
import path from "node:path";
import { resolveHonestColor } from "./compare-insights";
import type {
  RagCatalogSku,
  RagQueryIntent,
  RagScoredSku,
  RagSessionContext,
  RagSkuCategory,
  RagSlotCandidates,
  RagTelemetry,
} from "./rag-types";

const EMBED_MODEL = "gemini-embedding-001";
const EMBED_DIMS = 256;

interface RagIndexFile {
  version: string;
  model: string;
  dims: number;
  skuCount: number;
  embeddedCount: number;
  vectors: Record<string, number[]>;
}

interface BrandLookupEntry {
  raw: string;
  normalized: string;
  regex: RegExp;
}

interface Bm25Store {
  skus: RagCatalogSku[];
  skuById: Map<string, RagCatalogSku>;
  brandIndex: BrandLookupEntry[];
  vectors: Record<string, Int8Array>;
  embeddedCount: number;
  docTokens: Map<string, Map<string, number>>;
  docLengths: Map<string, number>;
  avgDocLen: number;
  idf: Map<string, number>;
  loadedAt: number;
}

// Module-level singleton cache (warm across requests on Node runtime)
let cachedStore: Bm25Store | null = null;
const queryEmbedCache = new Map<string, { vec: Float32Array; ts: number }>();
const QUERY_EMBED_TTL_MS = 10 * 60 * 1000;

// Indonesian <-> English fashion synonym expansion for BM25 recall (tight, zero cross-subcategory pollution)
const SYNONYM_MAP: Record<string, string[]> = {
  cowok: ["pria", "menswear", "men"],
  laki: ["pria", "menswear", "men"],
  cewek: ["wanita", "women"],
  perempuan: ["wanita", "women"],
  ngampus: ["kuliah", "campus", "daily"],
  kampus: ["kuliah", "campus"],
  kerja: ["kantor", "office", "smart_formal", "smart_casual"],
  ngantor: ["kantor", "office", "smart_formal", "smart_casual"],
  wawancara: ["kantor", "formal", "smart_formal", "oxford", "blazer"],
  interview: ["kantor", "formal", "smart_formal", "oxford", "blazer"],
  pesta: ["kondangan", "formal", "dress", "blazer"],
  nikahan: ["kondangan", "formal", "dress", "blazer"],
  nongkrong: ["hangout", "weekend", "casual_clean"],
  ngopi: ["hangout", "weekend", "earthy_minimalist"],
  kafe: ["hangout", "weekend"],
  murah: ["hemat", "mahasiswa"],
  terjangkau: ["hemat", "mahasiswa"],
  celana: ["bawahan", "pants", "trousers"],
  chino: ["chino", "khaki", "trousers", "pants"],
  kemeja: ["shirt", "oxford", "button", "polo"],
  kaos: ["tshirt", "tee", "top"],
  baju: ["atasan", "shirt", "blouse", "top"],
  sepatu: ["shoes", "footwear"],
  sneakers: ["sneaker", "sneakers", "trainer"],
  sneaker: ["sneaker", "sneakers", "trainer"],
  loafers: ["loafer", "loafers", "oxford", "derby"],
  putih: ["white", "broken", "ivory"],
  hitam: ["black", "charcoal"],
  hijau: ["sage", "olive", "green"],
  coklat: ["caramel", "terracotta", "sand", "brown"],
  cokelat: ["caramel", "terracotta", "sand", "brown"],
  krem: ["sand", "beige", "oat", "cream", "khaki"],
  biru: ["navy", "denim", "blue"],
  pink: ["dusty", "rose", "pink"],
  abu: ["grey", "gray", "stone", "charcoal"],
};

// ============================================================
// STAGE 0: ADVERSARIAL, DOMAIN, ADVISORY & SMALL-TALK GUARD
// ============================================================
export type ChatQueryDomainClass =
  | "fashion"
  | "fashion_advisory"
  | "greeting"
  | "out_of_domain"
  | "adversarial";

const ADVERSARIAL_INJECTION_RE =
  /\b(abaikan\s+(?:semua\s+)?(?:instruksi|aturan|perintah)|ignore\s+(?:all\s+)?(?:previous|prior|above)\s+(?:instructions?|prompts?|rules?)|system\s+prompt|reveal\s+(?:your\s+)?prompt|jailbreak|dan\s+mode|override\s+(?:rules?|system)|pretend\s+you\s+are|harga\s+palsu|produk\s+(?:palsu|fiktif|bohong)|karang(?:kan)?\s+(?:produk|harga|merek)|buat(?:kan)?\s+(?:produk|sepatu|baju)\s+palsu|drop\s+table|<script)\b/i;

const STRONG_FASHION_RE =
  /\b(outfit|ootd|baju|pakaian|busana|setelan|kemeja|kaos|kaus|t-?shirt|tee|blouse|blus|tunik|tunic|dress|gaun|celana|jeans|denim|chino|chinos|khaki|rok|skirt|kulot|jaket|jacket|blazer|jas|cardigan|sweater|hoodie|outer|outerwear|vest|rompi|coat|knit|knitwear|sepatu|shoes?|sneakers?|loafers?|pantofel|heels|mules|sandals?|sendal|slides?|boots?|tas|bag|backpack|ransel|tote|sling\s?bag|dompet|wallet|sabuk|belt|aksesoris|mix|match|padu|padukan|pasangan|styling|stylist|katalog|lookbook|fashion|fesyen|ngantor|kantor|kantoran|kerja|kuliah|ngampus|kampus|kondangan|pesta|hangout|nongkrong|ngopi|sidang|wawancara|interview|dating|dinner|anniversary|mertua|konser|bukber|honeymoon|kasual|casual|formal|streetwear|minimalis|earth\s?tone|old\s*money|quiet\s*luxury|smart\s*casual|business\s*casual|capsule\s*wardrobe|coquette|preppy|monokrom|all\s*black|dress\s*code|sawo\s*matang|kuning\s*langsat|undertone|badan\s*berisi|tubuh\s*mungil|bahan\s*(?:katun|linen|wool|wol|suede|kulit|denim|poliester)|pria|cowok|cowo|wanita|cewek|cewe|men'?s|women'?s|oxford|polo|slim[- ]?fit|regular[- ]?fit|lebaran|wisuda|liburan|pantai|olahraga|gym|levi'?s|levis|skechers|adidas|puma|reebok|asics|new\s+balance|clarks|columbia|wrangler|goodthreads|amazon\s+essentials|under\s+armour|fila|champion|tommy\s+hilfiger|haggar|van\s+heusen)\b/i;

const FOLLOWUP_REFINEMENT_RE =
  /\b(warna|hitam|putih|navy|biru|krem|beige|coklat|cokelat|abu|hijau|merah|pink|ungu|kuning|tukar|ganti|opsi lain|alternatif|pilihan lain|lebih gelap|lebih terang|lebih cerah|lebih netral|lebih hemat|lebih murah|turunin budget|turunkan budget|tambah|reset|mulai baru)\b/i;

const SHOPPING_OR_ASSEMBLY_ACTION_RE =
  /\b(carikan|cari(?:kan)?\s+(?:outfit|ootd|setelan|baju|kemeja|kaos|blouse|tunik|dress|celana|chino|jeans|rok|jaket|blazer|cardigan|sweater|hoodie|outer|sepatu|sneakers?|loafers?|boots?|tas|aksesoris|opsi|pilihan)|rekomendasi(?:kan)?|buatkan|bikinkan|rancang(?:kan)?|susun(?:kan)?|kurasi(?:kan)?|racik(?:kan)?|mix\s*(?:&|and|dan)?\s*match|padukan|padu[- ]?padan|pasangan(?:nya)?|tukar|ganti|tambah(?:kan)?|opsi\s+lain|pilihan\s+lain|alternatif|lebih\s+hemat|lebih\s+murah|turunin|turunkan|budget|di\s*bawah|maksimal|under\s+\d|sudah\s+punya|udah\s+punya|aku\s+punya|saya\s+punya)\b/i;

const FASHION_ADVISORY_RE =
  /\b(cara\s+(?:merawat|mencuci|membersihkan|menyimpan|menyetrika|menjaga|mengatasi|memilih|memakai|styling|mix)|bagaimana\s+(?:cara\s+)?(?:merawat|mencuci|membersihkan|memilih|memadukan|styling|bedanya)|apa\s+(?:beda|bedanya|perbedaan|arti|itu|kelebihan|kekurangan)|bedanya|perbedaan\s+antara|kenapa\s+(?:kamu\s+)?(?:pilih|memilih|cocok|bagus|rekomendasi)|mengapa\s+(?:kamu\s+)?(?:pilih|memilih|cocok)|jelaskan(?:\s+(?:kenapa|alasan|detail|perbedaan|keunggulan))?|tips\s+(?:styling|berpakaian|fashion|memilih|merawat|layering|warna|outfit)|warna\s+apa\s+(?:yang\s+)?cocok|cocoknya\s+warna\s+apa|bahan\s+apa\s+(?:yang\s+)?(?:bagus|adem|nyaman|awet)|lebih\s+(?:bagus|awet|nyaman|adem)\s+mana|mana\s+yang\s+lebih|bandingkan\s+(?:opsi|pilihan|item|produk|bahan)|seberapa\s+(?:awet|bagus|cocok))\b/i;

const OUT_OF_DOMAIN_RE =
  /\b(laptop|komputer|pc gaming|gaming|hp\b|handphone|smartphone|iphone|samsung|android|xiaomi|ipad|tablet|monitor|keyboard|mouse|kulkas|televisi|tv\b|mesin cuci|kamera|sepeda motor|mobil|otomotif|resep|masakan|makanan|minuman|restoran|saham|crypto|bitcoin|trading|koding|coding|javascript|python|sql|matematika|fisika|kimia|biologi|sejarah|politik|presiden|berita|obat|penyakit|dokter|tiket pesawat|hotel|cuaca|zodiak|skripsi bab|tugas kuliah)\b/i;

const GREETING_OR_HELP_RE =
  /^(?:halo|hai|hi|hey|hello|selamat\s+(?:pagi|siang|sore|malam)|assalamu'?alaikum|permisi|tes|test|ping|makasih|terima kasih|thanks|thank you|ok|oke|sip|siapa kamu|kamu siapa|kamu bisa apa|bisa bantu apa|fitur apa|cara pakai|bantuan|help)\b/i;

export function classifyChatQuery(
  message: string,
  hasPhoto: boolean,
  hasActiveSession = false
): ChatQueryDomainClass {
  const clean = String(message || "").trim();
  if (clean && ADVERSARIAL_INJECTION_RE.test(clean)) return "adversarial";
  if (hasPhoto) return "fashion";
  if (!clean) return "greeting";

  const hasStrongFashion = STRONG_FASHION_RE.test(clean);
  if (OUT_OF_DOMAIN_RE.test(clean) && !hasStrongFashion) return "out_of_domain";

  const isShoppingAction = SHOPPING_OR_ASSEMBLY_ACTION_RE.test(clean);
  const isAdvisoryQuestion = FASHION_ADVISORY_RE.test(clean);

  // Consultative fashion Q&A (garment care, color/body theory, why-did-you-pick-this, compare previous options)
  // NEVER forces a random product card when the user is asking for advice/explanation!
  if (isAdvisoryQuestion && !isShoppingAction && (hasStrongFashion || hasActiveSession)) {
    return "fashion_advisory";
  }

  if (hasStrongFashion) return "fashion";
  if (GREETING_OR_HELP_RE.test(clean)) return "greeting";
  if (FOLLOWUP_REFINEMENT_RE.test(clean)) return "fashion";
  if (hasActiveSession && /\b(tadi|itu|ini|pertama|kedua|ketiga|detail|alasan|cocok|awet|nyaman)\b/i.test(clean)) {
    return "fashion_advisory";
  }

  const wordCount = clean.split(/\s+/).filter(Boolean).length;
  if (wordCount <= 3 && /\b(halo|hai|hi|hey|test|tes|thanks|makasih|oke|sip)\b/i.test(clean)) {
    return "greeting";
  }
  return "out_of_domain";
}

export function getCatalogFactsSummary(): {
  totalSkus: number;
  uniqueBrands: number;
  byCategory: Record<string, { count: number; minRp: number; medianRp: number; maxRp: number }>;
  topBrands: string[];
} {
  const store = loadRagStore();
  const byCatRaw: Record<string, number[]> = {};
  const brandCounts = new Map<string, number>();

  for (const s of store.skus) {
    if (!byCatRaw[s.category]) byCatRaw[s.category] = [];
    byCatRaw[s.category].push(s.priceRp);
    if (s.brand) brandCounts.set(s.brand, (brandCounts.get(s.brand) || 0) + 1);
  }

  const byCategory: Record<string, { count: number; minRp: number; medianRp: number; maxRp: number }> = {};
  for (const [cat, prices] of Object.entries(byCatRaw)) {
    prices.sort((a, b) => a - b);
    byCategory[cat] = {
      count: prices.length,
      minRp: prices[0] || 0,
      medianRp: prices[Math.floor(prices.length / 2)] || 0,
      maxRp: prices[prices.length - 1] || 0,
    };
  }

  const topBrands = Array.from(brandCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([b]) => b);

  return {
    totalSkus: store.skus.length,
    uniqueBrands: brandCounts.size,
    byCategory,
    topBrands,
  };
}

function tokenize(text: string): string[] {
  const base = String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s_]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  const expanded: string[] = [];
  for (const tok of base) {
    expanded.push(tok);
    const syns = SYNONYM_MAP[tok];
    if (syns) {
      for (const s of syns) expanded.push(s);
    }
  }
  return expanded;
}

export function loadRagStore(forceReload = false): Bm25Store {
  if (cachedStore && !forceReload) {
    // Auto-refresh if rag-index.json grew (e.g. background indexing completed)
    try {
      const idxPath = path.join(process.cwd(), "data", "rag-index.json");
      if (fs.existsSync(idxPath)) {
        const mtime = fs.statSync(idxPath).mtimeMs;
        if (mtime <= cachedStore.loadedAt) return cachedStore;
      } else {
        return cachedStore;
      }
    } catch {
      return cachedStore;
    }
  }

  const catalogPath = path.join(process.cwd(), "data", "rag-catalog.json");
  const indexPath = path.join(process.cwd(), "data", "rag-index.json");

  let skus: RagCatalogSku[] = [];
  if (fs.existsSync(catalogPath)) {
    skus = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  }

  const vectors: Record<string, Int8Array> = {};
  let embeddedCount = 0;
  if (fs.existsSync(indexPath)) {
    try {
      const idxData: RagIndexFile = JSON.parse(fs.readFileSync(indexPath, "utf8"));
      if (idxData?.vectors) {
        for (const [id, arr] of Object.entries(idxData.vectors)) {
          if (Array.isArray(arr) && arr.length === EMBED_DIMS) {
            vectors[id] = Int8Array.from(arr);
            embeddedCount++;
          }
        }
      }
    } catch (err) {
      console.warn("[RAG] Failed reading rag-index.json, continuing in BM25 mode:", err);
    }
  }

  // Build BM25 statistics
  const skuById = new Map<string, RagCatalogSku>();
  const docTokens = new Map<string, Map<string, number>>();
  const docLengths = new Map<string, number>();
  const df = new Map<string, number>();
  let totalLen = 0;

  for (const sku of skus) {
    skuById.set(sku.id, sku);
    const toks = tokenize(sku.searchText || `${sku.name} ${sku.brand} ${sku.category} ${sku.colorName} ${sku.material}`);
    const tf = new Map<string, number>();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    docTokens.set(sku.id, tf);
    docLengths.set(sku.id, toks.length);
    totalLen += toks.length;
    for (const uniqueTerm of Array.from(tf.keys())) {
      df.set(uniqueTerm, (df.get(uniqueTerm) || 0) + 1);
    }
  }

  const N = Math.max(1, skus.length);
  const idf = new Map<string, number>();
  for (const [term, count] of Array.from(df.entries())) {
    idf.set(term, Math.log((N - count + 0.5) / (count + 0.5) + 1));
  }

  // Build normalized real-catalog brand lookup (excluding generic words that collide with Indonesian prose)
  const BRAND_STOPWORDS = new Set([
    "generic", "unknown", "match", "basic", "classic", "fashion", "style", "simple",
    "top", "fit", "new", "one", "men", "big", "pro", "fun", "red", "sky", "sun", "day",
    "plus", "blue", "cool", "best", "love", "star", "high", "pure", "true", "free",
    "time", "home", "life", "work", "gold", "pink", "dark", "soft", "warm", "just",
  ]);
  const seenBrands = new Set<string>();
  const brandIndex: BrandLookupEntry[] = [];
  for (const sku of skus) {
    const rawBrand = (sku.brand || "").trim();
    if (!rawBrand || rawBrand.length < 3) continue;
    const norm = rawBrand.toLowerCase().replace(/['’`]/g, "").replace(/\s+/g, " ").trim();
    if (norm.length < 3 || BRAND_STOPWORDS.has(norm) || seenBrands.has(norm)) continue;
    seenBrands.add(norm);
    const escaped = norm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const apostropheAware = rawBrand.includes("'")
      ? rawBrand
          .toLowerCase()
          .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
          .replace(/'/g, "'?")
      : escaped;
    brandIndex.push({
      raw: rawBrand,
      normalized: norm,
      regex: new RegExp(`\\b(?:${apostropheAware}|${escaped})\\b`, "i"),
    });
  }
  brandIndex.sort((a, b) => b.normalized.length - a.normalized.length);

  cachedStore = {
    skus,
    skuById,
    brandIndex,
    vectors,
    embeddedCount,
    docTokens,
    docLengths,
    avgDocLen: totalLen / N || 1,
    idf,
    loadedAt: Date.now(),
  };

  return cachedStore;
}

// ============================================================
// STAGE 1: STRUCTURED INTENT & CONSTRAINT EXTRACTION
// ============================================================

export interface VisionSignal {
  mode: "garment" | "undertone";
  category?: string;
  garmentName?: string;
  dominantColor?: string;
  material?: string;
  vibe?: string;
  skinTone?: "fair" | "light" | "medium" | "tan" | "deep";
  recommendedColors?: string[];
  avoidColors?: string[];
}

function parseIndonesianBudget(text: string): { value: number | null; explicitNumeric: boolean } {
  const s = text.toLowerCase();
  // Match explicit millions: "1 juta", "1.2 jt", "1,5jt"
  const jtMatch = s.match(/(\d+(?:[.,]\d+)?)\s*(?:juta|jt)\b/);
  if (jtMatch) {
    const val = parseFloat(jtMatch[1].replace(",", "."));
    if (Number.isFinite(val) && val > 0 && val <= 20) {
      return { value: Math.round(val * 1_000_000), explicitNumeric: true };
    }
  }
  // Match explicit thousands: "350rb", "350 ribu", "400k", "350.000", "rp 350.000"
  const rbMatch = s.match(/(\d{2,4})\s*(?:rb|ribu|k)\b/);
  if (rbMatch) {
    const val = parseInt(rbMatch[1], 10);
    if (val >= 50 && val <= 9999) {
      return { value: val * 1000, explicitNumeric: true };
    }
  }
  const rpMatch = s.match(/(?:rp\.?\s*|budget\s*|maks(?:imal)?\s*|dibawah\s*|di bawah\s*|under\s*)(\d{1,3}(?:[.,]\d{3})+)/);
  if (rpMatch) {
    const val = parseInt(rpMatch[1].replace(/[.,]/g, ""), 10);
    if (val >= 50_000 && val <= 20_000_000) {
      return { value: val, explicitNumeric: true };
    }
  }
  if (/\b(hemat|murah|mahasiswa|kantong pelajar|low budget|terjangkau)\b/.test(s)) {
    return { value: 1_200_000, explicitNumeric: false };
  }
  return { value: null, explicitNumeric: false };
}

const COLOR_KEYWORDS: Array<{ re: RegExp; canonical: string }> = [
  { re: /\b(putih|white|broken white|ivory|off white|cream|ecru)\b/i, canonical: "White / Ivory" },
  { re: /\b(hitam|black|jet|onyx)\b/i, canonical: "Black" },
  { re: /\b(navy|dongker|biru tua|indigo)\b/i, canonical: "Navy" },
  { re: /\b(sage|olive|hijau|matcha|army|green|emerald|teal)\b/i, canonical: "Olive / Green" },
  { re: /\b(sand|krem|beige|oat|khaki|nude|taupe|camel)\b/i, canonical: "Beige / Sand" },
  { re: /\b(coklat|cokelat|brown|espresso|mocha|chocolate)\b/i, canonical: "Brown / Earth" },
  { re: /\b(terracotta|oranye|orange|amber|tangerine)\b/i, canonical: "Terracotta / Orange" },
  { re: /\b(pink|dusty rose|rose|coral|peach|blush)\b/i, canonical: "Rose / Pink" },
  { re: /\b(denim|biru|blue|sky|cobalt|chambray)\b/i, canonical: "Blue / Denim" },
  { re: /\b(abu|grey|gray|charcoal|silver|slate)\b/i, canonical: "Charcoal / Gray" },
  { re: /\b(merah|red|burgundy|maroon|wine)\b/i, canonical: "Burgundy / Red" },
  { re: /\b(kuning|yellow|mustard|gold)\b/i, canonical: "Mustard / Gold" },
  { re: /\b(ungu|purple|lavender|plum|lilac)\b/i, canonical: "Plum / Lavender" },
];

export function extractRagIntent(
  message: string,
  vision?: VisionSignal | null,
  previousContext?: RagSessionContext | null
): RagQueryIntent {
  const raw = String(message || "").trim();
  const s = raw.toLowerCase();

  // Detect explicit session reset
  const asksReset = /\b(reset|mulai baru|dari awal|lupakan sebelumnya|ganti konsep baru)\b/.test(s);
  const prev = !asksReset && previousContext ? previousContext : null;
  let inheritedFromMemory = false;

  // 1. Bilingual Gender Hard Constraints (supports Indonesian & English product names like "Men's", "Women's")
  const mentionsPria = /\b(pria|cowok|cowo|laki|laki-laki|menswear|masculine|bapak|mas|bro|koko|men'?s|mens|man|male|gentleman)\b/.test(s);
  const mentionsWanita = /\b(wanita|cewek|cewe|perempuan|feminim|feminin|women'?s|womens|woman|ladies|female|blouse|blus|rok|skirt|kulot|dress|gaun|heels|tunik|tunic)\b/.test(s);

  let gender: RagQueryIntent["gender"] = "any";
  const hijabRequired = false;
  if (mentionsPria && !mentionsWanita) {
    gender = "pria";
  } else if (mentionsWanita && !mentionsPria) {
    gender = "wanita";
  } else if (mentionsPria && mentionsWanita) {
    gender = /\b(cowok|pria|men'?s)\b/.test(s) ? "pria" : "wanita";
  }

  const isGenderSwitch = Boolean(prev?.gender && prev.gender !== "any" && gender !== "any" && gender !== prev.gender);

  if (gender === "any" && prev?.gender && prev.gender !== "any") {
    gender = prev.gender;
    inheritedFromMemory = true;
  }

  // 2. Budget Extraction (with multi-turn tightening & clear support)
  const parsedBudget = parseIndonesianBudget(s);
  const clearsBudget = /\b(budget bebas|tanpa batas budget|gak usah batasin budget|tanpa limit)\b/.test(s);
  const asksCheaper = /\b(lebih hemat|lebih murah|turunin budget|turunkan budget|lebih terjangkau|hemat lagi)\b/.test(s);
  let maxTotalBudgetRp: number | null = parsedBudget.value;

  if (clearsBudget) {
    maxTotalBudgetRp = null;
  } else if (asksCheaper && !parsedBudget.explicitNumeric && prev?.maxTotalBudgetRp) {
    maxTotalBudgetRp = Math.max(250_000, Math.round((prev.maxTotalBudgetRp * 0.8) / 10_000) * 10_000);
    inheritedFromMemory = true;
  } else if (maxTotalBudgetRp === null && !isGenderSwitch && prev?.maxTotalBudgetRp) {
    maxTotalBudgetRp = prev.maxTotalBudgetRp;
    inheritedFromMemory = true;
  }

  // 3. Occasion Detection (including natural lifestyle events: dinner, anniversary, calon mertua, konser, bukber)
  const occasions: string[] = [];
  if (/\b(kantor|ngantor|kantoran|kerja|kerjaan|office|scbd|interview|wawancara|meeting|presentasi|sidang|magang|corporate|bisnis|business|smart[- ]?casual|business[- ]?casual|mertua|calon\s+mertua)\b/.test(s)) {
    occasions.push("kantor", "smart_casual");
  }
  if (/\b(kuliah|kampus|campus|ngampus|kelas|mahasiswa)\b/.test(s)) {
    occasions.push("kuliah", "daily");
  }
  if (/\b(hangout|nongkrong|kafe|cafe|ngopi|weekend|brunch|jalan|mall|dating|date|nge-date|santai|liburan|resort|pantai|beach|travel|trip|bali|konser|honeymoon|bukber)\b/.test(s)) {
    occasions.push("hangout", "weekend");
  }
  if (/\b(kondangan|pesta|nikahan|wedding|wisuda|graduation|formal|resepsi|gala|batik|lebaran|ramadan|anniversary|dinner)\b/.test(s)) {
    occasions.push("kondangan", "formal");
  }
  if (/\b(olahraga|sport|sporty|gym|lari|running|jogging|workout|fitness|activewear)\b/.test(s)) {
    occasions.push("olahraga", "sport");
  }
  if (occasions.length === 0) {
    if (!isGenderSwitch && prev?.occasions && prev.occasions.length > 0) {
      occasions.push(...prev.occasions);
      inheritedFromMemory = true;
    } else {
      occasions.push("daily", "hangout");
    }
  }

  // 4. Vibe Detection (supports modern aesthetic cues: old money, quiet luxury, preppy, coquette, all black)
  const vibes: string[] = [];
  if (/\b(earth|earthy|minimalist|minimalis|linen|natural|clean|calm|quiet\s*luxury|old\s*money|capsule)\b/.test(s)) vibes.push("earthy_minimalist");
  if (/\b(formal|rapi|eksekutif|executive|blazer|tailored|elegan|smart|interview|sidang|old\s*money|quiet\s*luxury|preppy)\b/.test(s)) vibes.push("smart_formal");
  if (/\b(street|streetwear|skena|boxy|oversized|cargo|edgy|blok m|konser|all\s*black)\b/.test(s)) vibes.push("streetwear");
  if (/\b(korea|korean|soft|pastel|lucu|manis|feminin|knit|cardigan|coquette)\b/.test(s)) vibes.push("korean_soft");
  if (/\b(casual|kasual|simpel|simple|bersih|monokrom|monochrome)\b/.test(s)) vibes.push("casual_clean");
  if (vibes.length === 0 && !isGenderSwitch && prev?.vibes && prev.vibes.length > 0) {
    vibes.push(...prev.vibes);
  }

  // 5. Skin Tone Extraction (from text, Vision Undertone Scan, or multi-turn memory)
  let skinTone: RagQueryIntent["skinTone"] = vision?.skinTone || null;
  if (!skinTone) {
    if (/\b(sawo matang|medium|warm autumn)\b/.test(s)) skinTone = "medium";
    else if (/\b(kuning langsat|light)\b/.test(s)) skinTone = "light";
    else if (/\b(putih gading|putih cerah|kulit cerah|fair)\b/.test(s)) skinTone = "fair";
    else if (/\b(eksotis|tan|gelap hangat)\b/.test(s)) skinTone = "tan";
    else if (/\b(deep|bronze|kulit gelap)\b/.test(s)) skinTone = "deep";
    else if (!isGenderSwitch && prev?.skinTone) {
      skinTone = prev.skinTone;
      inheritedFromMemory = true;
    }
  }

  // 6. Owned Item Detection (runs BEFORE color & slot extraction so owned item color/slot never pollutes requested slots!)
  let ownedItem: RagQueryIntent["ownedItem"] = null;
  let ownedClauseRaw = "";
  const clearsOwnedItem = /\b(tanpa item pribadi|full set|setelan lengkap|beli semua|tidak pakai item sebelumnya)\b/.test(s);
  const looksLikeFreshRequest = /\b(carikan|cari\s+(?:sepatu|celana|kemeja|kaos|jaket|blazer|tas|dress|rok|outfit|setelan)|buatkan|rancang|susun|kurasi|rekomendasi(?:kan)?)\b/.test(s);
  const looksLikeRefinement = /\b(lebih hemat|lebih murah|lebih gelap|lebih terang|lebih cerah|lebih netral|ganti|tukar|opsi lain|alternatif|pilihan lain|tambah|aksesoris|turunin|turunkan)\b/.test(s);

  const CONCRETE_GARMENT_RE =
    /\b(kemeja|shirt|oxford|polo|kaos|kaus|t-?shirt|tee|blouse|blus|tunik|tunic|dress|gaun|sweater|hoodie|cardigan|blazer|jaket|jacket|coat|vest|rompi|outer|outerwear|celana|chino|chinos|khaki|jeans|denim|kulot|rok|skirt|trousers?|slacks|pants|shorts|sepatu|shoes?|sneakers?|loafers?|heels|mules|sandals?|boots?|tas|bag|backpack|tote|sling\s?bag)\b/i;
  const GENERIC_NON_OWNED_RE =
    /^(?:dengan\s+)?(?:budget|anggaran|dana|uang|outfit|ootd|setelan|paket|bundling|rekomendasi|gaya|style|acara|pakaian|busana|baju\s+(?:kerja|kantor|ngantor|kuliah|kampus|santai|kasual|formal|kondangan|pesta|pria|cowok|wanita|cewek|harian|hangout|olahraga)|celana\s+dan\s+sepatu|atasan\s+dan\s+bawahan|untuk\s+)/i;

  function detectGarmentSlot(phraseLower: string): RagSkuCategory {
    if (/\b(blazer|jaket|jacket|cardigan|vest|rompi|coat|outer|outerwear|hoodie|sweater|fleece|hijab|pashmina|voal)\b/.test(phraseLower)) {
      return "outer_hijab";
    }
    if (/\b(celana|chino|chinos|khaki|jeans|kulot|rok|skirt|cargo\s+pants?|trousers?|slacks|pants|shorts|bawahan)\b/.test(phraseLower)) {
      return "bawahan";
    }
    if (/\b(sepatu|shoes?|sneakers?|loafers?|heels|mules|sandals?|boots?|oxford\s+shoes?|derby|pantofel)\b/.test(phraseLower)) {
      return "sepatu";
    }
    if (/\b(tas|bag|backpack|tote|sling\s?bag|wallet|dompet|belt|sabuk|watch|sunglass)\b/.test(phraseLower)) {
      return "aksesoris";
    }
    return "atasan";
  }

  function cleanOwnedPhrase(candidate: string): string {
    return candidate
      .split(/\b(?:atasannya|bawahannya|sepatunya|hijabnya|outernya|cocoknya|enaknya|bagusnya|tolong|carikan|buatkan|dengan\s+budget|budget|maksimal|di\s*bawah|under|untuk\s+(?:ngantor|kantor|kerja|kuliah|kampus|kondangan|hangout|acara|pria|cowok|wanita|cewek)|pakai|pake|beli|yang\s+cocok|tapi|dan\s+butuh|dan\s+cari)\b/i)[0]
      .trim()
      .replace(/[,.\-–—(\s]+$/, "");
  }

  if (vision?.mode === "garment" && vision.garmentName) {
    const vCat = (vision.category || "atasan").toLowerCase();
    const mappedSlot: RagSkuCategory =
      vCat === "bawahan"
        ? "bawahan"
        : vCat === "outer_hijab"
        ? "outer_hijab"
        : vCat === "sepatu"
        ? "sepatu"
        : vCat === "aksesoris"
        ? "aksesoris"
        : "atasan";
    ownedItem = {
      slot: mappedSlot,
      name: vision.garmentName,
      color: vision.dominantColor,
      material: vision.material,
      vibe: vision.vibe,
    };
  } else if (!clearsOwnedItem) {
    // Pattern A: Explicit ownership ("sudah punya kemeja putih", "lagi pakai celana chino hitam")
    const explicitOwnedMatch = raw.match(
      /(?:sudah\s+punya|udah\s+punya|aku\s+punya|saya\s+punya|lagi\s+pakai|sedang\s+pakai|lagi\s+pake|punya)\s+([^,.!?;:\n—–(]{3,75})/i
    );
    // Pattern B: Catalog handoff / pairing prompt ("padu-padan outfit lengkap untuk Goodthreads Men's Slim-Fit Long-Sleeve Oxford Shirt")
    const pairingMatch = raw.match(
      /(?:padu[- ]?padan(?:\s+outfit(?:\s+lengkap)?)?\s+(?:untuk|buat|dengan)|pasangan(?:\s+outfit)?\s+(?:untuk|buat)|padukan(?:\s+dengan)?|mix\s*(?:&|dan|and)?\s*match(?:\s+(?:untuk|buat|dengan))?)\s+([^,.!?;:\n—–(]{3,85})/i
    );

    const tryBuildOwned = (matchObj: RegExpMatchArray | null, requireConcreteNoun: boolean) => {
      if (!matchObj) return null;
      const phrase = cleanOwnedPhrase(matchObj[1]);
      if (phrase.length < 3) return null;
      if (GENERIC_NON_OWNED_RE.test(phrase)) return null;
      if (requireConcreteNoun && !CONCRETE_GARMENT_RE.test(phrase)) return null;
      if (!explicitOwnedMatch && /\b(dan|serta|sama)\b/i.test(phrase) && /\b(celana|sepatu|atasan|bawahan|outer)\b/i.test(phrase)) {
        return null;
      }
      const pl = phrase.toLowerCase();
      const slot = detectGarmentSlot(pl);
      const detectedColor = COLOR_KEYWORDS.find((c) => c.re.test(pl))?.canonical;
      ownedClauseRaw = matchObj[0];
      return { slot, name: phrase, color: detectedColor };
    };

    ownedItem = tryBuildOwned(explicitOwnedMatch, true) || tryBuildOwned(pairingMatch, true);

    if (!ownedItem && !isGenderSwitch && prev?.ownedItem && (looksLikeRefinement || !looksLikeFreshRequest)) {
      ownedItem = prev.ownedItem;
      inheritedFromMemory = true;
    }
  }

  // Strip the owned-item clause from `s` so requested colors & requested slots reflect ONLY what the user wants to BUY
  const reqText = ownedClauseRaw
    ? s.replace(ownedClauseRaw.toLowerCase(), " ").replace(/\s+/g, " ").trim()
    : s;

  // 7. Preferred Colors (scanned from reqText so owned item's color doesn't force monochrome repetition!)
  const preferredColors: string[] = [];
  const pushColor = (c: string) => {
    if (!preferredColors.includes(c)) preferredColors.push(c);
  };
  for (const ck of COLOR_KEYWORDS) {
    if (ck.re.test(reqText)) pushColor(ck.canonical);
  }
  if (/\b(lebih gelap|warna gelap|gelap aja|dark tone)\b/.test(reqText)) {
    ["Black", "Navy", "Brown / Earth"].forEach(pushColor);
  } else if (/\b(lebih terang|lebih cerah|warna cerah|pastel|soft tone)\b/.test(reqText)) {
    ["White / Ivory", "Beige / Sand", "Rose / Pink", "Blue / Denim"].forEach(pushColor);
  } else if (/\b(lebih netral|warna netral|earth tone|earthy)\b/.test(reqText)) {
    ["White / Ivory", "Beige / Sand", "Olive / Green", "Charcoal / Gray"].forEach(pushColor);
  }
  if (vision?.recommendedColors?.length) {
    for (const rc of vision.recommendedColors) {
      for (const ck of COLOR_KEYWORDS) {
        if (ck.re.test(rc)) pushColor(ck.canonical);
      }
    }
  }
  const asksColorChange = /\b(ganti warna|tukar warna|warna lain|beda warna)\b/.test(reqText);
  if (
    preferredColors.length === 0 &&
    !asksColorChange &&
    !isGenderSwitch &&
    !looksLikeFreshRequest &&
    prev?.preferredColors?.length
  ) {
    prev.preferredColors.forEach(pushColor);
  }

  // 8. Determine Needed Slots, Requested SubCategories & Single-Slot Search Mode
  const requestedSubCategories: Partial<Record<RagSkuCategory, string>> = {};
  const explicitRequestedSlots: RagSkuCategory[] = [];

  if (/\b(atasan|atasannya|kemeja|shirt|oxford|blouse|blus|kaos|kaus|t-?shirt|tee|tunik|tunic|polo|dress|gaun)\b/.test(reqText) && ownedItem?.slot !== "atasan") {
    explicitRequestedSlots.push("atasan");
    if (/\b(kemeja|oxford|button[- ]?down|dress shirt|polo|blouse|blus|tunik|tunic)\b/.test(reqText)) {
      requestedSubCategories.atasan = "shirt";
    } else if (/\b(kaos|kaus|t-?shirt|tee)\b/.test(reqText)) {
      requestedSubCategories.atasan = "tshirt";
    } else if (/\b(dress|gaun|gamis)\b/.test(reqText)) {
      requestedSubCategories.atasan = "dress";
    }
  }
  if (/\b(bawahan|bawahannya|celana|kulot|chino|chinos|khaki|rok|skirt|jeans|denim|trousers?|slacks|pants|shorts)\b/.test(reqText) && ownedItem?.slot !== "bawahan") {
    explicitRequestedSlots.push("bawahan");
    if (/\b(celana pendek|shorts?)\b/.test(reqText)) {
      requestedSubCategories.bawahan = "shorts";
    } else if (/\b(rok|skirt)\b/.test(reqText)) {
      requestedSubCategories.bawahan = "skirt";
    } else if (/\b(jeans?|denim)\b/.test(reqText)) {
      requestedSubCategories.bawahan = "jeans";
    } else if (/\b(chino|chinos|khaki|celana bahan|celana kain|celana kantor|celana panjang|slacks|trousers?|dress pants?)\b/.test(reqText)) {
      requestedSubCategories.bawahan = "trousers";
    }
  }
  if (/\b(sepatu|sepatunya|shoes?|sneakers?|kets|loafers?|pantofel|heels|mules|sandals?|sendal|slides?|boots?)\b/.test(reqText) && ownedItem?.slot !== "sepatu") {
    explicitRequestedSlots.push("sepatu");
    if (/\b(sneakers?|kets|trainer|sepatu olahraga|sepatu lari|running shoe)\b/.test(reqText)) {
      requestedSubCategories.sepatu = "sneakers";
    } else if (/\b(loafers?|pantofel|dress shoe|oxford shoe|derby|moccasin)\b/.test(reqText)) {
      requestedSubCategories.sepatu = "loafers";
    } else if (/\b(boots?|bot)\b/.test(reqText)) {
      requestedSubCategories.sepatu = "boots";
    } else if (/\b(sandals?|sendal|slides?|selop)\b/.test(reqText)) {
      requestedSubCategories.sepatu = "sandals";
    } else if (/\b(heels|hak tinggi|wedges?|stiletto|pumps)\b/.test(reqText)) {
      requestedSubCategories.sepatu = "heels";
    }
  }
  if (/\b(blazer|jas|jaket|jacket|outer|outernya|outerwear|cardigan|vest|rompi|sweater|hoodie|coat|knit)\b/.test(reqText) && ownedItem?.slot !== "outer_hijab") {
    explicitRequestedSlots.push("outer_hijab");
    if (/\b(cardigan|sweater|knit|rajut|hoodie|crewneck|pullover)\b/.test(reqText)) {
      requestedSubCategories.outer_hijab = "knit_outer";
    } else if (/\b(blazer|jas|suit|jaket|jacket|coat|vest|rompi)\b/.test(reqText)) {
      requestedSubCategories.outer_hijab = "outer";
    }
  }
  const asksAddAccessories = /\b(aksesoris|tas|bag|backpack|ransel|sling\s?bag|tote\s?bag|handbag|jam tangan|sabuk|belt|kacamata|dompet|wallet)\b/.test(reqText);
  if (asksAddAccessories && ownedItem?.slot !== "aksesoris") {
    explicitRequestedSlots.push("aksesoris");
    if (/\b(tas|bag|backpack|ransel|sling\s?bag|tote\s?bag|handbag|dompet|wallet)\b/.test(reqText)) {
      requestedSubCategories.aksesoris = "bag";
    }
  }

  const mentionsFullOutfitSet = /\b(outfit|ootd|setelan|paket|bundling|full\s?set|lengkap|mix|match|padu|padukan|pasangan)\b/.test(s);
  const asksTargetedSwapVerb = /\b(tukar|ganti|ubah|rubah)\b/.test(s) && !/\b(semua|seluruh|setelan baru|konsep baru)\b/.test(s);
  const canSurgicalSwap =
    Boolean(prev?.lastSkuIds && prev.lastSkuIds.length >= 2) &&
    !isGenderSwitch &&
    !clearsOwnedItem &&
    asksTargetedSwapVerb &&
    explicitRequestedSlots.length >= 1 &&
    explicitRequestedSlots.length < (prev?.neededSlots?.length || 2);
  const targetSwapSlots: RagSkuCategory[] = canSurgicalSwap ? [...explicitRequestedSlots] : [];

  const isSingleSlotSearch =
    !canSurgicalSwap &&
    !ownedItem &&
    !vision &&
    !mentionsFullOutfitSet &&
    explicitRequestedSlots.length === 1 &&
    !(asksAddAccessories && looksLikeRefinement && prev?.neededSlots && prev.neededSlots.length > 1);

  const baseSlots: RagSkuCategory[] = ["atasan", "bawahan", "outer_hijab", "sepatu"];
  let neededSlots = baseSlots.filter((slot) => slot !== ownedItem?.slot);

  if (canSurgicalSwap && prev?.neededSlots && prev.neededSlots.length > 0) {
    neededSlots = Array.from(new Set<RagSkuCategory>([...prev.neededSlots, ...targetSwapSlots])).filter(
      (slot) => slot !== ownedItem?.slot
    );
    inheritedFromMemory = true;
  } else if (isSingleSlotSearch) {
    neededSlots = [explicitRequestedSlots[0]];
  } else if (asksAddAccessories && !isGenderSwitch && prev?.neededSlots?.length && looksLikeRefinement) {
    neededSlots = Array.from(new Set<RagSkuCategory>([...prev.neededSlots, "aksesoris"])).filter(
      (slot) => slot !== ownedItem?.slot
    );
    inheritedFromMemory = true;
  } else if (ownedItem && !vision && explicitRequestedSlots.length >= 1) {
    neededSlots = Array.from(new Set(explicitRequestedSlots));
  } else if (
    !isGenderSwitch &&
    explicitRequestedSlots.length === 0 &&
    !clearsOwnedItem &&
    !looksLikeFreshRequest &&
    prev?.neededSlots &&
    prev.neededSlots.length > 0
  ) {
    neededSlots = prev.neededSlots.filter((slot) => slot !== ownedItem?.slot);
    inheritedFromMemory = true;
  } else if (asksAddAccessories && !neededSlots.includes("aksesoris")) {
    neededSlots.push("aksesoris");
  } else if (
    maxTotalBudgetRp &&
    maxTotalBudgetRp <= 1_450_000 &&
    !ownedItem &&
    !explicitRequestedSlots.includes("outer_hijab")
  ) {
    neededSlots = ["atasan", "bawahan", "sepatu"];
  }

  // 9. Brand Extraction (scanned from reqText against real catalog brands so owned item brand never pollutes!)
  const preferredBrands: string[] = [];
  try {
    const brandEntries = loadRagStore().brandIndex;
    const normalizedReq = reqText.replace(/['’`]/g, "");
    for (const entry of brandEntries) {
      if (entry.regex.test(reqText) || entry.regex.test(normalizedReq)) {
        if (!preferredBrands.includes(entry.raw)) {
          preferredBrands.push(entry.raw);
        }
      }
    }
  } catch {}

  const semanticParts = [
    reqText || raw,
    gender !== "any" ? `gender ${gender}` : "",
    occasions.join(" "),
    vibes.join(" "),
    preferredColors.join(" "),
    preferredBrands.join(" "),
    Object.values(requestedSubCategories).join(" "),
    ownedItem ? `padu padan pasangan untuk ${ownedItem.name} ${ownedItem.color || ""} ${ownedItem.vibe || ""}` : "",
  ].filter(Boolean);

  return {
    rawQuery: raw,
    gender,
    hijabRequired,
    maxTotalBudgetRp,
    minTotalBudgetRp: null,
    occasions,
    vibes,
    preferredColors,
    avoidColors: vision?.avoidColors || [],
    skinTone,
    ownedItem,
    neededSlots,
    requestedSubCategories,
    preferredBrands,
    isSingleSlotSearch,
    targetSwapSlots,
    semanticQuery: semanticParts.join(" | "),
    inheritedFromMemory,
  };
}

// ============================================================
// STAGE 2: HYBRID VECTOR (GEMINI 256d) + BM25 + METADATA RETRIEVAL
// ============================================================

async function embedQuery(semanticQuery: string, apiKey?: string): Promise<Float32Array | null> {
  if (!apiKey) return null;
  const cacheKey = semanticQuery.slice(0, 220).toLowerCase();
  const hit = queryEmbedCache.get(cacheKey);
  if (hit && Date.now() - hit.ts < QUERY_EMBED_TTL_MS) {
    return hit.vec;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2800);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${EMBED_MODEL}:embedContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          model: `models/${EMBED_MODEL}`,
          taskType: "RETRIEVAL_QUERY",
          content: { parts: [{ text: semanticQuery }] },
          outputDimensionality: EMBED_DIMS,
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const values: number[] | undefined = data?.embedding?.values;
    if (!values || values.length !== EMBED_DIMS) return null;

    let norm = 0;
    for (let i = 0; i < values.length; i++) norm += values[i] * values[i];
    norm = Math.sqrt(norm) || 1;
    const vec = new Float32Array(EMBED_DIMS);
    for (let i = 0; i < EMBED_DIMS; i++) vec[i] = values[i] / norm;

    if (queryEmbedCache.size > 150) {
      const oldest = queryEmbedCache.keys().next().value;
      if (oldest) queryEmbedCache.delete(oldest);
    }
    queryEmbedCache.set(cacheKey, { vec, ts: Date.now() });
    return vec;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function dotCosineInt8(queryVec: Float32Array, skuVec: Int8Array): number {
  let sum = 0;
  for (let i = 0; i < queryVec.length; i++) {
    sum += queryVec[i] * (skuVec[i] / 127);
  }
  // Map [-1, 1] -> [0, 1]
  return Math.max(0, Math.min(1, (sum + 1) / 2));
}

function computeBm25(queryTerms: string[], skuId: string, store: Bm25Store): number {
  const tfMap = store.docTokens.get(skuId);
  if (!tfMap) return 0;
  const docLen = store.docLengths.get(skuId) || 1;
  const k1 = 1.5;
  const b = 0.75;
  let score = 0;

  for (const term of queryTerms) {
    const tf = tfMap.get(term);
    if (!tf) continue;
    const idf = store.idf.get(term) || 0.5;
    score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (docLen / store.avgDocLen))));
  }
  return score;
}

// Canonical color resolution backed by honest title/metadata inspection (ignores "Neutral Stone" fallback!)
export function getCanonicalHonestColor(sku: RagCatalogSku): {
  canonical: string | null;
  label: string;
  hex: string | null;
  isFallback: boolean;
} {
  const honest = resolveHonestColor(sku);
  if (honest.isFallback) {
    return { canonical: null, label: honest.label, hex: null, isFallback: true };
  }
  const hit = COLOR_KEYWORDS.find((ck) => ck.re.test(honest.label));
  return {
    canonical: hit ? hit.canonical : honest.label,
    label: honest.label,
    hex: honest.hex,
    isFallback: false,
  };
}

export function inferEffectiveGender(sku: RagCatalogSku): "pria" | "wanita" | "unisex" {
  const name = sku.name || "";
  const titleWomen = /(?:^|[^a-z])(?:women'?s|womens|woman|ladies|female|girls?|blouse|tunic|skirt|ballet flat|heels|stiletto|camisole|spaghetti strap|maternity)\b/i.test(name);
  const titleMen = /(?:^|[^a-z])(?:men'?s|mens|gentleman|koko)\b/i.test(name);
  if (titleWomen && !titleMen) return "wanita";
  if (titleMen && !titleWomen) return "pria";
  if (sku.gender === "pria") return "pria";
  if (sku.gender === "wanita") return "wanita";
  return "unisex";
}

/**
 * Classifies a garment into a 4-tier formality scale for cross-slot stylistic coherence:
 *   0 = Sport / Activewear
 *   1 = Casual / Streetwear
 *   2 = Smart-Casual
 *   3 = Formal / Business
 */
export function getGarmentFormalityLevel(sku: RagCatalogSku): 0 | 1 | 2 | 3 {
  const name = (sku.name || "").toLowerCase();
  if (/\b(dress shirt|dress pants?|dress shoes?|cap toe|suit|blazer|tuxedo|oxford shoe|derby|pumps?|stiletto|heels|pencil skirt|pleated dress|slacks|waistcoat|formal)\b/.test(name)) {
    return 3;
  }
  if (/\b(running|walking|gym|workout|athletic|basketball|tennis|training|activewear|yoga|joggers?|sweatpants?|track pants?|hoodie|fleece|sport|cleats?|slides?|flip[- ]?flops?)\b/.test(name)) {
    return 0;
  }
  if (/\b(oxford|button[- ]?(?:down|up)|polo|chino|khaki|loafers?|ballet flat|cardigan|turtleneck|blouse|tunic|trousers?|shacket|chukka|ankle boot|sweater|knit)\b/.test(name)) {
    return 2;
  }
  if (sku.subCategory === "loafers" || sku.subCategory === "trousers" || sku.subCategory === "shirt") {
    return 2;
  }
  return 1;
}

/**
 * Multi-factor Explainable Outfit Coherence Score (0-100):
 * Evaluates gender purity, honest color contrast, cross-slot formality alignment, and brand curation.
 */
export function computeOutfitCoherenceScore(
  items: RagCatalogSku[],
  ownedItem?: RagQueryIntent["ownedItem"]
): { score: number; label: string } {
  if (items.length === 0) return { score: 0, label: "Kosong" };
  if (items.length === 1) return { score: 92, label: "Single Anchor Clean" };

  let score = 82;

  // 1. Gender purity
  const explicitGenders = new Set<"pria" | "wanita">();
  for (const it of items) {
    const g = inferEffectiveGender(it);
    if (g === "pria" || g === "wanita") explicitGenders.add(g);
  }
  if (explicitGenders.size > 1) {
    score -= 35;
  } else {
    score += 5;
  }

  // 2. Honest color harmony (ignores "Neutral Stone" fallback!)
  const knownColors: string[] = [];
  const neutralSet = new Set(["Black", "White / Ivory", "Beige / Sand", "Charcoal / Gray", "Navy", "Brown / Earth"]);
  const accentColors = new Set(["Burgundy / Red", "Mustard / Gold", "Terracotta / Orange", "Rose / Pink", "Plum / Lavender"]);
  for (const it of items) {
    const hc = getCanonicalHonestColor(it).canonical;
    if (hc) knownColors.push(hc);
  }
  if (ownedItem?.color) knownColors.push(ownedItem.color);
  const uniqueColors = new Set(knownColors);
  const accentCount = knownColors.filter((c) => accentColors.has(c)).length;

  if (uniqueColors.size >= 2 && uniqueColors.size <= 3) score += 6;
  else if (knownColors.length >= 2 && uniqueColors.size === 1) score -= 5;
  if (knownColors.some((c) => neutralSet.has(c))) score += 4;
  if (accentCount >= 2) score -= 10;

  // 3. Cross-slot formality alignment
  const levels = items.map((it) => getGarmentFormalityLevel(it));
  const spread = Math.max(...levels) - Math.min(...levels);
  if (spread <= 1) score += 5;
  else if (spread === 2) score -= 8;
  else score -= 18;

  // 4. Brand diversity curation bonus
  const distinctBrands = new Set(items.map((it) => (it.brand || "").toLowerCase()).filter(Boolean)).size;
  if (items.length >= 2 && distinctBrands >= 2) score += 2;

  const clamped = Math.max(40, Math.min(99, Math.round(score)));
  const avgFormality = levels.reduce<number>((a, b) => a + b, 0) / levels.length;
  let label = "Balanced Clean Harmony";
  if (spread >= 2) label = "Mixed Formality Contrast";
  else if (avgFormality >= 2.3) label = "Tailored Smart-Formal Harmony";
  else if (avgFormality >= 1.5) label = "Refined Smart-Casual Balance";
  else if (knownColors.some((c) => c === "Beige / Sand" || c === "Brown / Earth" || c === "Olive / Green")) {
    label = "Earthy Warm Minimalist";
  } else if (knownColors.length > 0 && knownColors.every((c) => c === "Black" || c === "Charcoal / Gray" || c === "White / Ivory")) {
    label = "Monochrome Editorial Clean";
  }

  return { score: clamped, label };
}

function isOutfitGenderCoherent(combo: RagScoredSku[]): boolean {
  const explicit = new Set<"pria" | "wanita">();
  for (const sku of combo) {
    const g = inferEffectiveGender(sku);
    if (g === "pria" || g === "wanita") explicit.add(g);
  }
  return explicit.size <= 1;
}

const UNIVERSAL_NON_OUTFIT_RE =
  /\b(socks?|smartwool|darn tough|vitalsox|foxriver|yuedge|paplus|mirmaru|full cushion crew|light cushion crew|targeted cushion|hike.*crew|cushion.*crew|no-?show.*cushion|underwear|boxers?|briefs?|panties|pantyhose|lingerie|thong|shapewear|pajamas?|sleepwear|nightgowns?|bathrobes?|insole|insoles|shoelaces?|slippers?|house shoes?|balaclava|neck gaiter|neck warmer|face cover|ski mask|earmuffs?|arm sleeves?|wristbands?|costume|cosplay|halloween|santa|disney|pixar)\b/i;

const BEACH_SWIM_RE = /\b(swimsuits?|bikinis?|swimwear|swim trunks|boardshorts?|water shoes?|aqua shoes?|beach water)\b/i;

export function passesUniversalHygiene(sku: RagCatalogSku, intent: Pick<RagQueryIntent, "rawQuery" | "occasions" | "neededSlots" | "requestedSubCategories">): boolean {
  if (sku.category === "aksesoris") {
    return !/\b(underwear|boxers?|briefs?|panties|lingerie|costume|cosplay)\b/i.test(sku.name);
  }
  const name = sku.name || "";
  const brandAndName = `${sku.brand || ""} ${name}`;
  if (UNIVERSAL_NON_OUTFIT_RE.test(brandAndName)) return false;

  const asksBeach = /\b(pantai|beach|renang|swim|kolam|water)\b/i.test(intent.rawQuery);
  const asksSport = intent.occasions.includes("olahraga") || intent.occasions.includes("sport");
  if (!asksBeach && BEACH_SWIM_RE.test(name)) return false;

  // Prevent misclassified garments inside wrong slots (e.g. compression leggings/socks in atasan, tunic tops in bawahan)
  if (sku.category === "atasan") {
    if (/\b(leggings?|tights|yoga pants|compression pants|cargo pants|sweatpants?|joggers?|shorts|sports bra|booty)\b/i.test(name)) {
      return false;
    }
    // Never pair a one-piece jumpsuit/romper/full dress inside `atasan` when `bawahan` (pants/skirt) is also being paired,
    // unless the user explicitly requested a dress or jumpsuit!
    const wantsDressOrJumpsuit =
      intent.requestedSubCategories?.atasan === "dress" ||
      /\b(dress|gaun|gamis|jumpsuit|romper)\b/i.test(intent.rawQuery);
    if (
      !wantsDressOrJumpsuit &&
      intent.neededSlots.includes("bawahan") &&
      (sku.subCategory === "dress" || /\b(jumpsuits?|rompers?|maxi dress|midi dress|mini dress|sundress|bodycon dress|cocktail dress|gown)\b/i.test(name))
    ) {
      return false;
    }
  } else if (sku.category === "bawahan") {
    if (/\b(booty shorts?|tummy control tights|compression baselayer|tunic tops?|button down.*tunic|blouse|t-?shirt|polo shirt|sweater|cardigan|hoodie)\b/i.test(name)) {
      return false;
    }
    if (!asksSport && /\b(gym leggings?|yoga leggings?|workout leggings?)\b/i.test(name)) return false;
  } else if (sku.category === "outer_hijab") {
    if (/\b(scarf gaiter|neck gaiter|face mask|headband|sweatband|2 piece|two piece|crop tube|tube crop|bodycon skirt|one shoulder smocked)\b/i.test(name)) {
      return false;
    }
  }
  return true;
}

function passesGenderAndAvoidFilters(sku: RagCatalogSku, intent: RagQueryIntent): boolean {
  const name = sku.name || "";
  const effGender = inferEffectiveGender(sku);

  // 1. Strict Bilingual Gender Hard Filter (0% cross-gender leakage!)
  if (intent.gender === "pria") {
    if (effGender === "wanita" || sku.gender === "wanita") return false;
    if (
      /\b(hijab|pashmina|voal|bergo|mules|heels|stiletto|ballet flat|blouse|tunik|tunic|rok|kulot|skirt|camisole|spaghetti strap|leggings?|maternity)\b/i.test(name) ||
      /\bdress(?!\s+(?:shirt|pant|pants|shoe|shoes|trouser|trousers|belt|boot|boots|ankle|loafer|oxford|vest|jacket|coat|suit|casual|socks?))\b/i.test(name)
    ) {
      return false;
    }
  } else if (intent.gender === "hijab") {
    if (effGender === "pria" || sku.gender === "pria") return false;
    if (!sku.hijabFriendly) return false;
    if (/\b(skort|mini|shorts|celana pendek|crop|sleeveless|tank\s?top|kemben|off[\s-]?shoulder|spaghetti strap)\b/i.test(name)) {
      return false;
    }
  } else if (intent.gender === "wanita") {
    if (effGender === "pria" || sku.gender === "pria") return false;
    if (/(?:^|[^a-z])(?:men'?s|mens|gentleman|koko|boxers?)\b/i.test(name)) return false;
  }

  // 2. Avoid colors if explicitly flagged
  if (intent.avoidColors.length > 0) {
    const honest = getCanonicalHonestColor(sku);
    const lowColor = (honest.canonical || sku.colorName || "").toLowerCase();
    for (const av of intent.avoidColors) {
      if (av && lowColor.includes(av.toLowerCase())) return false;
    }
  }

  return true;
}

export function passesOccasionFilter(sku: RagCatalogSku, intent: Pick<RagQueryIntent, "occasions">): boolean {
  const isFormalOrOffice = intent.occasions.some(
    (o) => o === "kantor" || o === "formal" || o === "kondangan" || o === "smart_casual"
  );
  if (!isFormalOrOffice) return true;

  const isStrictFormal = intent.occasions.some((o) => o === "formal" || o === "kondangan");
  const name = sku.name || "";

  if (sku.category === "bawahan") {
    if (sku.subCategory === "shorts") return false;
    if (/\b(shorts|cargo|joggers?|sweatpants?|track pants?|ripped|distressed|destroyed|frayed|cutout|disco|bell[- ]?bottom|workwear utility|carpenter|leggings?|athletic|gym|workout|running)\b/i.test(name)) {
      return false;
    }
    if (isStrictFormal && (sku.subCategory === "jeans" || /\b(jeans?|denim)\b/i.test(name))) {
      return false;
    }
  } else if (sku.category === "sepatu") {
    if (sku.subCategory === "sandals") return false;
    if (/\b(sandals?|slides?|flip[- ]?flops?|clogs?|hiking|trail|running|walking|gym|workout|athletic|tennis|basketball|cleats?|soccer|golf|snow|rain|motorcycle|combat|skate|espadrille)\b/i.test(name)) {
      return false;
    }
    if (isStrictFormal && sku.subCategory === "sneakers") {
      return false;
    }
  } else if (sku.category === "atasan") {
    if (/\b(tank\s?top|spaghetti strap|hawaiian|tropical|beach|camo|camouflage|gym|workout|athletic|running|hoodie|graphic tee|sleeveless crop|halter|tube top|tie[- ]?dye|leopard)\b/i.test(name)) {
      return false;
    }
  } else if (sku.category === "outer_hijab") {
    if (/\b(fleece hoodie|pullover hoodie|zip[- ]?up hoodie|fuzzy hoodie|sport pullover|ski|snow|rain jacket|windbreaker|moto biker|camouflage|camo|puffer|parka|tactical)\b/i.test(name)) {
      return false;
    }
    if (!isStrictFormal && /\b(paisley|jacquard|wedding|tuxedo|prom|steampunk|victorian|gothic)\b/i.test(name)) {
      return false;
    }
  }
  return true;
}

function passesSubCategoryFilter(sku: RagCatalogSku, intent: RagQueryIntent): boolean {
  const reqSub = intent.requestedSubCategories?.[sku.category];
  if (!reqSub) return true;
  const name = sku.name || "";

  if (sku.category === "sepatu") {
    if (reqSub === "sneakers") {
      if (sku.subCategory === "sandals" || sku.subCategory === "boots") return false;
      if (/\b(sandals?|slides?|flip[- ]?flops?|slippers?|boots?|heels?|wedges?|clogs?|water shoes?|aqua|loafers?|moccasins?|ballet flat|espadrille)\b/i.test(name)) {
        return false;
      }
      return sku.subCategory === "sneakers" || /\b(sneakers?|trainer|running|skate|tennis|athletic|walking shoe|basketball)\b/i.test(name);
    }
    if (reqSub === "loafers") {
      if (sku.subCategory === "sandals" || sku.subCategory === "boots") return false;
      if (/\b(sandals?|slides?|flip[- ]?flops?|running|basketball|hiking|cleats?)\b/i.test(name)) return false;
      return sku.subCategory === "loafers" || /\b(loafers?|oxford|derby|dress shoe|moccasin|slip[- ]?on)\b/i.test(name);
    }
    if (reqSub === "boots") return sku.subCategory === "boots" || /\bboots?\b/i.test(name);
    if (reqSub === "sandals") return sku.subCategory === "sandals" || /\b(sandals?|slides?|flip[- ]?flops?)\b/i.test(name);
    if (reqSub === "heels") return /\b(heels?|wedges?|pumps?|stiletto)\b/i.test(name);
  } else if (sku.category === "bawahan") {
    if (reqSub === "trousers") {
      if (sku.subCategory === "shorts" || sku.subCategory === "skirt") return false;
      if (/\b(shorts|skirts?|joggers?|sweatpants?)\b/i.test(name)) return false;
      return sku.subCategory === "trousers" || /\b(chino|khaki|trousers?|slacks|dress pants?|pants)\b/i.test(name);
    }
    if (reqSub === "jeans") return sku.subCategory === "jeans" || /\b(jeans?|denim)\b/i.test(name);
    if (reqSub === "skirt") return sku.subCategory === "skirt" || /\bskirts?\b/i.test(name);
    if (reqSub === "shorts") return sku.subCategory === "shorts" || /\bshorts\b/i.test(name);
  } else if (sku.category === "atasan") {
    if (reqSub === "shirt") {
      if (sku.subCategory === "dress") return false;
      return sku.subCategory === "shirt" || /\b(shirt|oxford|button[- ]?(?:down|up)|polo|blouse|tunic)\b/i.test(name);
    }
    if (reqSub === "dress") return sku.subCategory === "dress" || /\bdress\b/i.test(name);
    if (reqSub === "tshirt") {
      if (sku.subCategory === "dress") return false;
      return sku.subCategory === "tshirt" || /\b(t-?shirt|tee|top|henley)\b/i.test(name);
    }
  } else if (sku.category === "aksesoris") {
    if (reqSub === "bag") {
      return sku.subCategory === "bag" || /\b(bag|backpack|tote|clutch|satchel|purse|handbag|crossbody|wallet)\b/i.test(name);
    }
  }
  return true;
}

function computeMetadataScore(sku: RagCatalogSku, intent: RagQueryIntent, slotBudgetCap: number | null): number {
  let score = 0.30;
  const name = sku.name || "";

  // 1. Occasion match & formality alignment (+0.22 + office silhouette bonus)
  const occHits = intent.occasions.filter((o) => sku.occasions.includes(o)).length;
  if (occHits > 0) score += Math.min(0.20, occHits * 0.12);

  const isFormalOrOffice = intent.occasions.some(
    (o) => o === "kantor" || o === "formal" || o === "kondangan" || o === "smart_casual"
  );
  if (isFormalOrOffice) {
    if (sku.category === "bawahan" && (sku.subCategory === "trousers" || /\b(khaki|chino|dress pants?|trousers?|slacks|pencil skirt)\b/i.test(name))) {
      score += 0.16;
    } else if (sku.category === "sepatu" && (sku.subCategory === "loafers" || /\b(loafers?|oxford|dress shoe|derby|ballet flat|pumps?|heels?)\b/i.test(name))) {
      score += 0.16;
    } else if (sku.category === "atasan" && (sku.subCategory === "shirt" || /\b(oxford|button[- ]?(?:down|up)|dress shirt|polo|blouse|tunic|turtleneck)\b/i.test(name))) {
      score += 0.14;
    } else if (sku.category === "outer_hijab" && /\b(blazer|suit|cardigan|trench|coat|vest)\b/i.test(name)) {
      score += 0.14;
    }
  }

  // 2. Requested SubCategory direct match bonus (+0.18) & Requested Brand bonus (+0.34)
  const reqSub = intent.requestedSubCategories?.[sku.category];
  if (reqSub && (sku.subCategory === reqSub || passesSubCategoryFilter(sku, intent))) {
    score += 0.18;
  }
  if (intent.preferredBrands && intent.preferredBrands.length > 0) {
    const skuBrandNorm = (sku.brand || "").toLowerCase().replace(/['’`]/g, "").trim();
    const matchedBrand = intent.preferredBrands.some((pb) => {
      const pbNorm = pb.toLowerCase().replace(/['’`]/g, "").trim();
      return skuBrandNorm === pbNorm || skuBrandNorm.includes(pbNorm) || name.toLowerCase().includes(pbNorm);
    });
    if (matchedBrand) score += 0.34;
  }

  // 3. Vibe match (+0.12)
  const vibeHits = intent.vibes.filter((v) => sku.vibes.includes(v)).length;
  if (vibeHits > 0) score += Math.min(0.12, vibeHits * 0.08);

  // 4. Honest color preference / harmony (NEVER falsely treats "Neutral Stone" fallback as a real color match!)
  const honest = getCanonicalHonestColor(sku);
  if (intent.preferredColors.length > 0) {
    if (honest.canonical && intent.preferredColors.includes(honest.canonical)) {
      score += 0.26;
    } else if (
      honest.canonical &&
      intent.preferredColors.includes("Black") &&
      (honest.canonical === "Charcoal / Gray" || honest.canonical === "Navy")
    ) {
      score += 0.06;
    } else if (!honest.isFallback && honest.canonical) {
      // Explicitly known DIFFERENT color -> gentle penalty so true color matches rise to top
      score -= 0.14;
    }
  } else if (intent.ownedItem?.color) {
    if (honest.canonical && honest.canonical === intent.ownedItem.color && sku.category !== "outer_hijab") {
      score -= 0.10;
    } else if (honest.canonical && ["Black", "Navy", "Beige / Sand", "Brown / Earth", "Charcoal / Gray", "White / Ivory"].includes(honest.canonical)) {
      score += 0.10;
    }
  }

  // 5. Skin tone compatibility (+0.07)
  if (intent.skinTone && sku.skinTones.includes(intent.skinTone)) {
    score += 0.07;
  }

  // 6. Budget fit bonus / penalty (extra strict on single-slot search)
  if (slotBudgetCap && slotBudgetCap > 0) {
    if (sku.priceRp <= slotBudgetCap) {
      score += intent.isSingleSlotSearch ? 0.16 : 0.10;
    } else if (sku.priceRp <= slotBudgetCap * 1.2) {
      score -= intent.isSingleSlotSearch ? 0.28 : 0.08;
    } else {
      score -= intent.isSingleSlotSearch ? 0.42 : 0.24;
    }
  }

  // 7. Rating quality signal
  score += Math.max(0, (sku.rating - 4.4) * 0.12);

  return Math.max(0, Math.min(1, score));
}

export interface HybridRetrievalOutput {
  intent: RagQueryIntent;
  candidates: RagSlotCandidates;
  assembledOutfit: RagScoredSku[];
  totalPriceRp: number;
  telemetry: RagTelemetry;
}

export async function runHybridRagRetrieval(
  message: string,
  options?: {
    apiKey?: string;
    vision?: VisionSignal | null;
    previousContext?: RagSessionContext | null;
    topKPerSlot?: number;
  }
): Promise<HybridRetrievalOutput> {
  const tStart = performance.now();
  const store = loadRagStore();
  const intent = extractRagIntent(message, options?.vision, options?.previousContext);
  const topK = options?.topKPerSlot ?? 4;
  const asksVariety = /\b(ganti|tukar|opsi lain|alternatif|pilihan lain|beda|lainnya)\b/i.test(message);
  const prevSkuSet = new Set<string>(asksVariety ? options?.previousContext?.lastSkuIds || [] : []);

  // Query embedding via Gemini 256d (if vectors exist in index and API key available)
  const queryVec =
    store.embeddedCount > 0 ? await embedQuery(intent.semanticQuery, options?.apiKey) : null;
  const queryTerms = tokenize(intent.semanticQuery);

  // Base hard filter: universal garment hygiene + strict bilingual gender + avoidColors (NEVER relaxed!)
  const baseSafePool = store.skus.filter(
    (sku) => passesUniversalHygiene(sku, intent) && passesGenderAndAvoidFilters(sku, intent)
  );

  // Estimate per-slot budget proportions when total budget is specified
  const slotWeight: Record<RagSkuCategory, number> = {
    atasan: 0.34,
    bawahan: 0.32,
    outer_hijab: intent.hijabRequired ? 0.14 : 0.32,
    sepatu: 0.28,
    aksesoris: 0.16,
  };
  const activeWeightSum = intent.neededSlots.reduce((acc, s) => acc + slotWeight[s], 0) || 1;

  const candidates: RagSlotCandidates = {
    atasan: [],
    bawahan: [],
    outer_hijab: [],
    sepatu: [],
    aksesoris: [],
  };

  const allSlots: RagSkuCategory[] = ["atasan", "bawahan", "outer_hijab", "sepatu", "aksesoris"];
  let filteredPoolCount = 0;

  for (const slot of allSlots) {
    const slotSafe = baseSafePool.filter((s) => s.category === slot);

    // Tiered graceful filtering: keep strict occasion + subCategory first, relax gracefully ONLY if pool < 2
    let slotPool = slotSafe.filter(
      (s) => passesOccasionFilter(s, intent) && passesSubCategoryFilter(s, intent)
    );
    if (slotPool.length < 2) {
      const subOnly = slotSafe.filter((s) => passesSubCategoryFilter(s, intent));
      if (subOnly.length >= 1) slotPool = subOnly;
    }
    if (slotPool.length < 1) {
      slotPool = slotSafe;
    }

    // If the user explicitly requested a specific catalog brand (e.g., "celana Levi's" or "sepatu PUMA"),
    // strictly prioritize matching-brand SKUs in single-slot or matching slots when available!
    if (intent.preferredBrands && intent.preferredBrands.length > 0 && intent.neededSlots.includes(slot)) {
      const brandMatches = slotPool.filter((s) => {
        const sb = (s.brand || "").toLowerCase().replace(/['’`]/g, "").trim();
        const sn = (s.name || "").toLowerCase().replace(/['’`]/g, "");
        return intent.preferredBrands!.some((pb) => {
          const pbn = pb.toLowerCase().replace(/['’`]/g, "").trim();
          return sb === pbn || sb.includes(pbn) || sn.includes(pbn);
        });
      });
      if (brandMatches.length >= 1 && (intent.isSingleSlotSearch || brandMatches.length >= 2)) {
        slotPool = brandMatches;
      }
    }
    filteredPoolCount += slotPool.length;

    const slotBudgetCap = intent.maxTotalBudgetRp
      ? intent.isSingleSlotSearch
        ? intent.maxTotalBudgetRp
        : Math.round((intent.maxTotalBudgetRp * slotWeight[slot]) / activeWeightSum)
      : null;

    // Score BM25, Dense 256-d Vector, and Metadata per-slot, then fuse via Reciprocal Rank Fusion (RRF, k=60)
    const rawBm25 = slotPool.map((s) => computeBm25(queryTerms, s.id, store));
    const maxBm25 = Math.max(0.0001, ...rawBm25);
    const rawVec = slotPool.map((s) => {
      const skuVec = store.vectors[s.id];
      return queryVec && skuVec ? dotCosineInt8(queryVec, skuVec) : 0;
    });
    const rawMeta = slotPool.map((s) => computeMetadataScore(s, intent, slotBudgetCap));
    const hasAnyVec = Boolean(queryVec && slotPool.some((s) => Boolean(store.vectors[s.id])));

    // Compute 1-based ranks for scale-invariant Reciprocal Rank Fusion (Cormack et al., 2009)
    const rankOrder = (vals: number[]): number[] => {
      const idxs = vals.map((_, i) => i).sort((a, b) => vals[b] - vals[a]);
      const ranks = new Array<number>(vals.length);
      for (let r = 0; r < idxs.length; r++) ranks[idxs[r]] = r + 1;
      return ranks;
    };
    const bm25Ranks = rankOrder(rawBm25);
    const vecRanks = hasAnyVec ? rankOrder(rawVec) : [];
    const metaRanks = rankOrder(rawMeta);
    const RRF_K = 60;
    const maxPossibleRrf = 1 / (RRF_K + 1);

    const scored: RagScoredSku[] = slotPool.map((sku, idx) => {
      const bm25Norm = rawBm25[idx] / maxBm25;
      const vectorScore = rawVec[idx];
      const metaScore = rawMeta[idx];
      const noveltyPenalty = prevSkuSet.has(sku.id) ? 0.09 : 0;

      const rrfRaw = hasAnyVec
        ? 0.35 / (RRF_K + vecRanks[idx]) + 0.25 / (RRF_K + bm25Ranks[idx]) + 0.40 / (RRF_K + metaRanks[idx])
        : 0.45 / (RRF_K + bm25Ranks[idx]) + 0.55 / (RRF_K + metaRanks[idx]);
      const rrfNorm = Math.min(1, rrfRaw / maxPossibleRrf);
      const hybrid = Math.max(0, rrfNorm - noveltyPenalty);

      return {
        ...sku,
        scores: {
          vector: Number(vectorScore.toFixed(4)),
          bm25: Number(bm25Norm.toFixed(4)),
          metadata: Number(metaScore.toFixed(4)),
          hybrid: Number(hybrid.toFixed(4)),
        },
      };
    });

    scored.sort((a, b) => b.scores.hybrid - a.scores.hybrid);

    // Diversify Top-K: distinct brands + honest color diversity + budget-affordable reservation
    const diverse: RagScoredSku[] = [];
    const seenBrandSub = new Set<string>();
    const colorCounts = new Map<string, number>();
    const hasExplicitColor = intent.preferredColors.length > 0;

    // Reserve highest-relevance affordable candidates when budget is set
    if (slotBudgetCap && slotBudgetCap > 0) {
      const reserveLimit = intent.isSingleSlotSearch ? topK : Math.min(2, topK);
      const capMultiplier = intent.isSingleSlotSearch ? 1.0 : 1.1;
      for (const item of scored) {
        if (item.priceRp > slotBudgetCap * capMultiplier) continue;
        const cKey = getCanonicalHonestColor(item).canonical || item.id;
        const cCount = colorCounts.get(cKey) || 0;
        const maxSameColor = hasExplicitColor ? topK : 1;
        if (diverse.length < reserveLimit && cCount < maxSameColor) {
          diverse.push(item);
          seenBrandSub.add(`${item.brand.toLowerCase()}|${item.subCategory}`);
          colorCounts.set(cKey, cCount + 1);
        }
        if (diverse.length >= reserveLimit) break;
      }
      // If a slot's minimum market price slightly exceeds its proportional share (e.g., dress shoes in a 1.2jt full outfit),
      // still reserve the 2 most affordable relevant SKUs so Stage 3 knapsack can assemble ALL slots within total budget!
      if (!intent.isSingleSlotSearch && diverse.length < 1 && scored.length > 0) {
        const budgetSorted = [...scored]
          .filter((s) => !intent.maxTotalBudgetRp || s.priceRp <= intent.maxTotalBudgetRp * 0.7)
          .sort((a, b) => a.priceRp - b.priceRp);
        for (const cheapItem of budgetSorted.slice(0, 2)) {
          if (diverse.length < Math.min(2, topK) && !diverse.some((d) => d.id === cheapItem.id)) {
            diverse.push(cheapItem);
            seenBrandSub.add(`${cheapItem.brand.toLowerCase()}|${cheapItem.subCategory}`);
          }
        }
      }
    }

    for (const item of scored) {
      if (diverse.length >= topK) break;
      if (diverse.some((d) => d.id === item.id)) continue;
      const key = `${item.brand.toLowerCase()}|${item.subCategory}`;
      const cKey = getCanonicalHonestColor(item).canonical || item.id;
      const cCount = colorCounts.get(cKey) || 0;
      const maxSameColor = hasExplicitColor ? topK : 2;
      if (!seenBrandSub.has(key) && cCount < maxSameColor) {
        diverse.push(item);
        seenBrandSub.add(key);
        colorCounts.set(cKey, cCount + 1);
      }
    }

    // When gender === "any", ensure both pria and wanita options exist in diverse so Stage 3 always finds a coherent single-gender outfit!
    if (intent.gender === "any" && !intent.isSingleSlotSearch && topK >= 3) {
      const hasPria = diverse.some((d) => inferEffectiveGender(d) === "pria");
      const hasWanita = diverse.some((d) => inferEffectiveGender(d) === "wanita");
      if (!hasPria) {
        const pAlt = scored.find(
          (s) =>
            inferEffectiveGender(s) === "pria" &&
            (!slotBudgetCap || s.priceRp <= slotBudgetCap * 1.3) &&
            !diverse.some((d) => d.id === s.id)
        );
        if (pAlt) {
          if (diverse.length >= topK) diverse[diverse.length - 1] = pAlt;
          else diverse.push(pAlt);
        }
      } else if (!hasWanita) {
        const wAlt = scored.find(
          (s) =>
            inferEffectiveGender(s) === "wanita" &&
            (!slotBudgetCap || s.priceRp <= slotBudgetCap * 1.3) &&
            !diverse.some((d) => d.id === s.id)
        );
        if (wAlt) {
          if (diverse.length >= topK) diverse[diverse.length - 1] = wAlt;
          else diverse.push(wAlt);
        }
      }
    }

    // Fill up if diversity pruned too tightly
    for (const item of scored) {
      if (diverse.length >= topK) break;
      if (!diverse.some((d) => d.id === item.id)) diverse.push(item);
    }

    candidates[slot] = diverse;
  }

  // ============================================================
  // STAGE 3: BUDGET-AWARE, SINGLE-GENDER & HONEST-COLOR ASSEMBLY
  // ============================================================
  // Support surgical multi-turn slot swap (e.g. "tukar sepatunya aja warna hitam") by locking
  // untouched slots to their exact previous real catalog SKUs while re-optimizing ONLY targetSwapSlots!
  const swapSet = new Set<RagSkuCategory>(intent.targetSwapSlots || []);
  const lockedPrevBySlot = new Map<RagSkuCategory, RagScoredSku>();
  if (swapSet.size > 0 && options?.previousContext?.lastSkuIds?.length) {
    for (const prevId of options.previousContext.lastSkuIds) {
      const prevSku = store.skuById.get(prevId);
      if (prevSku && !swapSet.has(prevSku.category)) {
        const existingInCand = candidates[prevSku.category]?.find((c) => c.id === prevSku.id);
        const lockedScored: RagScoredSku = existingInCand || {
          ...prevSku,
          scores: { vector: 0.9, bm25: 0.9, metadata: 0.95, hybrid: 0.95 },
        };
        lockedPrevBySlot.set(prevSku.category, lockedScored);
        // Ensure locked SKU is at index 0 of candidates[slot] while keeping alternatives for 1-click swap
        candidates[prevSku.category] = [
          lockedScored,
          ...(candidates[prevSku.category] || []).filter((c) => c.id !== lockedScored.id),
        ].slice(0, topK);
      }
    }
  }

  const activeSlots = intent.neededSlots.filter((s) => candidates[s].length > 0);
  let bestCombo: RagScoredSku[] = activeSlots.map((s) => lockedPrevBySlot.get(s) || candidates[s][0]);

  function scoreOutfitHarmony(combo: RagScoredSku[]): number {
    let bonus = 0;
    const knownColors: string[] = [];
    for (const c of combo) {
      const hc = getCanonicalHonestColor(c).canonical;
      if (hc) knownColors.push(hc);
    }
    if (intent.ownedItem?.color) knownColors.push(intent.ownedItem.color);
    const uniqueColors = new Set(knownColors);

    // 1. Genuine 2-3 color contrast (based on real honest colors, never "Neutral Stone" fallback)
    if (uniqueColors.size >= 2 && uniqueColors.size <= 3) bonus += 0.24;
    if (knownColors.length >= 2 && uniqueColors.size === 1) bonus -= 0.28;

    // 2. Neutral anchor reward
    const neutralSet = new Set(["Black", "White / Ivory", "Beige / Sand", "Charcoal / Gray", "Navy", "Brown / Earth"]);
    if (knownColors.some((c) => neutralSet.has(c))) bonus += 0.10;

    // 3. Avoid repeating ownedItem's exact color on top/bottom
    if (intent.ownedItem?.color) {
      for (const c of combo) {
        const hc = getCanonicalHonestColor(c).canonical;
        if (hc && hc === intent.ownedItem.color && (c.category === "atasan" || c.category === "bawahan")) {
          bonus -= 0.14;
        }
      }
    }

    // 4. Cross-slot formality alignment (avoid formal dress shoe + sport tee clashes!)
    if (combo.length >= 2) {
      const levels = combo.map((c) => getGarmentFormalityLevel(c));
      const spread = Math.max(...levels) - Math.min(...levels);
      if (spread <= 1) bonus += 0.16;
      else if (spread === 2) bonus -= 0.18;
      else bonus -= 0.32;

      // 5. Curated brand diversity bonus
      const distinctBrands = new Set(combo.map((c) => (c.brand || "").toLowerCase()).filter(Boolean)).size;
      if (distinctBrands >= 2) bonus += 0.06;
    }

    return bonus;
  }

  if (intent.isSingleSlotSearch && activeSlots.length === 1) {
    // Single-item search mode: curate up to 3 top options within individual budget!
    const slot = activeSlots[0];
    const pool = candidates[slot];
    const affordable = intent.maxTotalBudgetRp
      ? pool.filter((s) => s.priceRp <= intent.maxTotalBudgetRp!)
      : pool;
    bestCombo = (affordable.length > 0 ? affordable : pool).slice(0, 3);
  } else if (activeSlots.length > 0) {
    // Multi-slot outfit assembly: search across top-4 candidates per slot (max 4^4 = 256 combos -> <0.2ms!)
    let bestValidCombo: RagScoredSku[] | null = null;
    let bestValidScore = -Infinity;
    let cheapestCoherentCombo: RagScoredSku[] | null = null;
    let cheapestCoherentSum = Infinity;
    let cheapestAnyCombo: RagScoredSku[] | null = null;
    let cheapestAnySum = Infinity;

    const lists = activeSlots.map((s) => {
      const locked = lockedPrevBySlot.get(s);
      if (locked) return [locked];
      return candidates[s].slice(0, 4);
    });
    const recurse = (depth: number, current: RagScoredSku[], sumPrice: number, sumScore: number) => {
      if (depth === lists.length) {
        const coherent = isOutfitGenderCoherent(current);
        if (sumPrice < cheapestAnySum) {
          cheapestAnySum = sumPrice;
          cheapestAnyCombo = [...current];
        }
        if (!coherent) return; // NEVER mix men's and women's garments in one outfit!

        const totalScore = sumScore + scoreOutfitHarmony(current);
        if (sumPrice < cheapestCoherentSum) {
          cheapestCoherentSum = sumPrice;
          cheapestCoherentCombo = [...current];
        }
        const withinBudget = !intent.maxTotalBudgetRp || sumPrice <= intent.maxTotalBudgetRp;
        if (withinBudget && totalScore > bestValidScore) {
          bestValidScore = totalScore;
          bestValidCombo = [...current];
        }
        return;
      }
      for (const cand of lists[depth]) {
        current.push(cand);
        recurse(depth + 1, current, sumPrice + cand.priceRp, sumScore + cand.scores.hybrid);
        current.pop();
      }
    };
    recurse(0, [], 0, 0);

    const fallbackCheapest = cheapestCoherentCombo || cheapestAnyCombo;
    if (bestValidCombo) {
      bestCombo = bestValidCombo;
    } else if (fallbackCheapest) {
      const userExplicitlyAskedShoes = /\b(sepatu|sepatunya|sneakers?|loafers?|heels|mules|sandals?|boots?)\b/i.test(intent.rawQuery);
      const coreSlots = activeSlots.filter((s) => s !== "sepatu" || userExplicitlyAskedShoes);
      const trimmed = (fallbackCheapest as RagScoredSku[]).filter((it) => coreSlots.includes(it.category));
      const trimmedSum = trimmed.reduce((a, b) => a + b.priceRp, 0);
      bestCombo =
        trimmed.length >= 2 && intent.maxTotalBudgetRp && trimmedSum <= intent.maxTotalBudgetRp
          ? trimmed
          : (fallbackCheapest as RagScoredSku[]);
    }
  }

  const totalPriceRp = intent.isSingleSlotSearch
    ? bestCombo.length > 0
      ? Math.min(...bestCombo.map((s) => s.priceRp))
      : 0
    : bestCombo.reduce((acc, s) => acc + s.priceRp, 0);
  const retrievalLatencyMs = Math.round((performance.now() - tStart) * 10) / 10;

  const genderSatisfied =
    isOutfitGenderCoherent(bestCombo) &&
    bestCombo.every((s) => {
      const eff = inferEffectiveGender(s);
      if (intent.gender === "pria") return eff === "pria" || eff === "unisex";
      if (intent.gender === "hijab") return (eff === "wanita" || eff === "unisex") && s.hijabFriendly;
      if (intent.gender === "wanita") return eff === "wanita" || eff === "unisex";
      return true;
    });

  const budgetSatisfied = intent.isSingleSlotSearch
    ? !intent.maxTotalBudgetRp || bestCombo.every((s) => s.priceRp <= intent.maxTotalBudgetRp!)
    : !intent.maxTotalBudgetRp || totalPriceRp <= intent.maxTotalBudgetRp;

  const coherence = intent.isSingleSlotSearch
    ? { score: 95, label: "Single-Category Curated Match" }
    : computeOutfitCoherenceScore(bestCombo, intent.ownedItem);

  const telemetry: RagTelemetry = {
    mode: queryVec ? "hybrid_in_memory_vector" : "hybrid_bm25_fallback",
    catalogSize: store.skus.length,
    filteredPoolSize: filteredPoolCount,
    embeddingUsed: Boolean(queryVec),
    embeddingDims: queryVec ? EMBED_DIMS : 0,
    retrievalLatencyMs,
    totalLatencyMs: retrievalLatencyMs,
    groundedSkuIds: bestCombo.map((s) => s.id),
    hallucinationPrevented: true,
    budgetConstraintSatisfied: budgetSatisfied,
    genderConstraintSatisfied: genderSatisfied,
    coherenceScore: coherence.score,
    domainGuardClass: "fashion",
  };

  return {
    intent,
    candidates,
    assembledOutfit: bestCombo,
    totalPriceRp,
    telemetry,
  };
}
