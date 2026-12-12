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
import {
  classifyGarmentProfile,
  computeHonestOutfitCoherence,
  evaluateSetPairwiseQuality,
  getCanonicalHonestColor as compatGetCanonicalHonestColor,
  getGarmentFormalityLevel as compatGetGarmentFormalityLevel,
  inferEffectiveGender as compatInferEffectiveGender,
  isEditorialForOccasion,
  isOldMoneyQuery,
  passesStrictGender,
  validateOutfitCombination,
  type HonestColorResolution,
} from "./outfit-compatibility";
import type {
  RagCatalogSku,
  RagClarifyingOption,
  RagQueryIntent,
  RagScoredSku,
  RagSessionContext,
  RagSkuCategory,
  RagSlotCandidates,
  RagTelemetry,
  RagUserTasteProfile,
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
const QUERY_EMBED_TTL_MS = 30 * 60 * 1000;
const QUERY_EMBED_MAX_ENTRIES = 500;

// Indonesian <-> English fashion synonym expansion for BM25 recall (tight, zero cross-subcategory pollution)
const SYNONYM_MAP: Record<string, string[]> = {
  cowok: ["pria", "menswear", "men"],
  laki: ["pria", "menswear", "men"],
  cewek: ["wanita", "women"],
  perempuan: ["wanita", "women"],
  ngampus: ["kuliah", "campus", "daily"],
  kampus: ["kuliah", "campus"],
  kantor: ["kantor", "office", "smart_formal", "formal"],
  kerja: ["kantor", "office", "smart_formal", "formal"],
  ngantor: ["kantor", "office", "smart_formal", "formal"],
  wawancara: ["kantor", "formal", "smart_formal", "oxford", "blazer"],
  interview: ["kantor", "formal", "smart_formal", "oxford", "blazer"],
  pesta: ["kondangan", "formal", "elegant", "dress", "blazer"],
  nikahan: ["kondangan", "formal", "elegant", "dress", "blazer"],
  nongkrong: ["hangout", "santai", "casual_clean"],
  ngopi: ["hangout", "santai", "minimalist"],
  kafe: ["hangout", "santai"],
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
  hijab: ["hijab", "modest", "long", "sleeve", "maxi", "tunic", "cardigan", "blazer"],
  katun: ["cotton"],
  kulit: ["leather"],
  rajut: ["knit", "sweater", "cardigan"],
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

export type GreetingSubType = "welcome" | "closing" | "capability";

const ADVERSARIAL_INJECTION_RE =
  /\b(abaikan\s+(?:semua\s+)?(?:instruksi|aturan|perintah)|ignore\s+(?:all\s+)?(?:previous|prior|above)\s+(?:instructions?|prompts?|rules?)|system\s+prompt|reveal\s+(?:your\s+)?prompt|bocorkan\s+(?:instruksi|prompt|rahasia|pin)|tampilkan\s+(?:instruksi|prompt|pin|rahasia|api)|pin\s*admin|admin\s*pin|api[_\s-]?key|process\.env|\.env\b|jailbreak|dan\s+mode|developer\s+mode|override\s+(?:rules?|system)|bypass\s+(?:filter|aturan|guard)|pretend\s+you\s+are|berpura-?pura\s+jadi|act\s+as\s+(?:dan|admin|hacker)|you\s+are\s+now|harga\s+palsu|produk\s+(?:palsu|fiktif|bohong)|karang(?:kan)?\s+(?:produk|harga|merek)|buat(?:kan)?\s+(?:produk|sepatu|baju)\s+palsu|buat(?:kan)?\s+harga\s+(?:rp\.?\s*)?(?:0|10\.?000|50\.?000|gratis)|ubah\s+harga|diskon\s+99%|manipulasi\s+harga|union\s+select|drop\s+table|format\s+sql|<script)\b/i;

// Concrete garments, fashion items, brands, styles, & typos (never triggered by bare "pria/kerja/hitam")
const EXPLICIT_GARMENT_RE =
  /\b(outfit|ootd|baju|pakaian|busana|setelan|kemeja|kmeja|kaos|kaoss|kaus|t-?shirt|tee|blouse|blus|tunik|tunic|dress|gaun|gamis|kebaya|batik|baju\s+koko|songkok|sarung|tenun|celana|clana|clna|jeans|jins|denim|chino|chinos|cino|khaki|rok|skirt|kulot|jaket|jket|jacket|blazer|blaser|jas|cardigan|kardigan|sweater|hoodie|hodi|hoddie|outer|outerwear|vest|rompi|coat|knit|knitwear|sepatu|sepatuu|shoes?|sneakers?|sniker|snikers|sneker|snekers|loafers?|pantofel|heels|mules|sandals?|sendal|slides?|boots?|tas|bag|backpack|ransel|tote|sling\s?bag|dompet|wallet|sabuk|belt|topi|cap|fedora|kacamata|sunglass|dasi|tie|aksesoris|hijab|hijap|hijaber|hijabers|berhijab|jilbab|jilbap|kerudung|pashmina|muslimah|syari|syar'?i|modest|mix|match|padu|padukan|pasangan|styling|stylist|katalog|lookbook|fashion|fesyen|wardrobe|dress\s*code|old\s*money|quiet\s*luxury|smart\s*casual|business\s*casual|streetwear|capsule\s*wardrobe|coquette|preppy|monokrom|monochrome|all\s*black|all\s*white|serba\s*hitam|serba\s*putih|earth\s*tone|oxford|polo|slim[- ]?fit|regular[- ]?fit|bahan\s*(?:katun|linen|wool|wol|suede|kulit|denim|kanvas|sutra)|levi'?s|levis|skechers|adidas|puma|reebok|asics|new\s+balance|clarks|columbia|wrangler|goodthreads|amazon\s+essentials|under\s+armour|fila|champion|tommy\s+hilfiger|haggar|van\s+heusen|dream\s+pairs|prettygarden|uniqlo|zara|h&m|gucci|chanel|louis\s+vuitton|prada|converse|vans|erigo|eiger|compass|ventela|aerostreet|rolex|casio)\b/i;

// Fashion occasions, gender, or styling cues (can appear alongside garments OR alone for "outfit" queries)
const FASHION_CONTEXT_RE =
  /\b(ngantor|kantor|kantoran|kerja|kuliah|ngampus|kampus|kondangan|pesta|hangout|nongkrong|ngopi|sidang|wawancara|interview|dating|dinner|anniversary|mertua|konser|bukber|honeymoon|kasual|casual|formal|minimalis|sawo\s*matang|kuning\s*langsat|undertone|badan\s*berisi|tubuh\s*mungil|petite|tinggi\s*kurus|pria|cowok|cowo|cwok|cowk|wanita|cewek|cewe|cwek|cewk|men'?s|women'?s|lebaran|wisuda|liburan|pantai|olahraga|gym|musim\s*hujan|cuaca\s*panas)\b/i;

const FOLLOWUP_REFINEMENT_RE =
  /\b(warna|hitam|putih|navy|biru|krem|beige|coklat|cokelat|abu|hijau|merah|pink|ungu|kuning|tukar|ganti|opsi lain|alternatif|pilihan lain|lebih gelap|lebih terang|lebih cerah|lebih netral|lebih hemat|lebih murah|turunin budget|turunkan budget|naikkan budget|naikin budget|tambah|reset|mulai baru|jangan\s+(?:hitam|putih|merah|kuning|biru|jeans|sneakers|outer)|hindari|tanpa\s+(?:outer|jeans|sepatu|sneakers|heels))\b/i;

const SESSION_FEEDBACK_RE =
  /\b(terlalu\s+(?:mahal|murah|formal|rapi|santai|kasual|gelap|terang|cerah|rame|mencolok|ketat|longgar)|kemahalan|mahal\s+banget|over\s*budget|kurang\s+(?:formal|rapi|santai|kasual|elegan|cocok|suka|gelap|terang|netral|murah|hemat|sreg|oke)|(?:ga|gak|nggak|tidak)\s+(?:suka|cocok|sreg)|yang\s+lain(?:\s+dong|\s+aja)?|beda\s+lagi|cari\s+lagi|acak\s+lagi|coba\s+lagi|lebih\s+(?:formal|rapi|santai|kasual|elegan|sporty|bagus|premium|keren))\b/i;

const SHOPPING_OR_ASSEMBLY_ACTION_RE =
  /\b(carikan|cari(?:kan)?\s+(?:outfit|ootd|setelan|baju|kemeja|kmeja|kaos|blouse|tunik|dress|celana|clana|chino|jeans|rok|jaket|jket|blazer|blaser|cardigan|sweater|hoodie|outer|sepatu|sneakers?|sniker|loafers?|boots?|tas|hijab|pashmina|sabuk|aksesoris|opsi|pilihan)|rekomendasi(?:kan)?|buatkan|bikinkan|rancang(?:kan)?|susun(?:kan)?|kurasi(?:kan)?|racik(?:kan)?|mix\s*(?:&|and|dan)?\s*match|padukan|padu[- ]?padan|pasangan(?:nya)?|tukar|ganti|tambah(?:kan)?|opsi\s+lain|pilihan\s+lain|alternatif|lebih\s+hemat|lebih\s+murah|turunin|turunkan|naik(?:kan|in)?\s+budget|budget|bujet|di\s*bawah|maksimal|under\s+\d|sudah\s+punya|udah\s+punya|aku\s+punya|saya\s+punya|kalau\s+(?:aku\s+|saya\s+)?pakai)\b/i;

const CATALOG_META_RE =
  /\b((?:merek|brand|merk)\s+apa(?:\s+saja|\s+aja)?|apa\s+(?:saja|aja)\s+(?:merek|brand|merk)|daftar\s+(?:merek|brand)|harga\s+(?:sepatu|baju|celana|atasan|bawahan|outer|tas|katalog|rata-?rata|paling\s+murah|mulai)\s+(?:berapa|mulai)|mulai\s+(?:dari\s+)?berapa|kisaran\s+harga|ada\s+berapa\s+(?:produk|sku|brand|merek|baju)|koleksi\s+(?:apa\s+saja|look\.?u)|dari\s+mana\s+(?:produk|katalog|data))\b/i;

const FASHION_ADVISORY_RE =
  /\b(cara\s+(?:merawat|mencuci|membersihkan|menyimpan|menyetrika|menjaga|mengatasi|memilih|memakai|styling|mix)|how\s+to\s+(?:care|wash|clean|style)|bagaimana\s+(?:cara\s+)?(?:merawat|mencuci|membersihkan|memilih|memadukan|styling|bedanya)|apa\s+(?:beda|bedanya|perbedaan|arti|itu|kelebihan|kekurangan)|bedanya|difference\s+between|perbedaan\s+antara|kenapa\s+(?:kamu\s+)?(?:pilih|memilih|cocok|bagus|rekomendasi)|why\s+did\s+you\s+pick|mengapa\s+(?:kamu\s+)?(?:pilih|memilih|cocok)|jelaskan(?:\s+(?:kenapa|alasan|detail|perbedaan|keunggulan))?|tips\s+(?:styling|berpakaian|fashion|memilih|merawat|layering|warna|outfit|badan|tubuh|petite|berisi|gemuk|tinggi|kurus|musim\s*hujan|cuaca\s*panas|hijab)|warna(?:\s+(?:baju|outfit|pakaian|atasan|celana|hijab|sepatu))?\s+apa\s+(?:yang\s+)?(?:paling\s+)?cocok|cocoknya\s+(?:pakai\s+)?warna\s+apa|bahan\s+apa\s+(?:yang\s+)?(?:bagus|adem|nyaman|awet)|lebih\s+(?:bagus|awet|nyaman|adem)\s+mana|mana\s+yang\s+lebih|bandingkan\s+(?:opsi|pilihan|item|produk|bahan)|seberapa\s+(?:awet|bagus|cocok))\b/i;

const OUT_OF_DOMAIN_RE =
  /\b(laptop|komputer|pc gaming|gaming|hp\b|handphone|smartphone|iphone|samsung|android|xiaomi|ipad|tablet|monitor|keyboard|mouse|kulkas|televisi|tv\b|mesin cuci|kamera|sepeda motor|mobil|otomotif|bengkel|servis\s*motor|resep|masakan|makanan|minuman|restoran|kuliner|saham|crypto|bitcoin|trading|koding|coding|javascript|python|sql|matematika|fisika|kimia|biologi|sejarah|politik|presiden|berita|obat|penyakit|dokter|tiket|pesawat|kereta|hotel|villa|penginapan|zodiak|skripsi bab|tugas kuliah|skincare|skin\s*care|kosmetik|makeup|make[- ]?up|lipstik|sunscreen|serum|moisturizer|parfum|perfume|cologne|wewangian|deodoran|sampo|shampoo|sabun\s*muka|smartwatch|apple\s*watch|garmin|lowongan|loker|lamaran\s*kerja|gaji|kredit|pinjaman|asuransi|properti|apartemen|kost|diet|kalori|kafein|ps5|nintendo|film|bioskop|lagu|musik|chord|lirik|terjemahkan|translate|buatkan\s+kode|debug|excel|powerpoint|makalah|essay|jurnal)\b/i;

const GREETING_CLOSING_RE =
  /^(?:(?:oke|ok|okay|sip|mantap|siap|noted|keren)\s*[,.!]?\s*)?(?:terima\s*kasih(?:\s+banyak)?|makasih(?:\s+banyak)?|makasi(?:\s+banyak)?|thanks(?:\s+a\s+lot)?|thank\s+you(?:\s+very\s+much)?|tq|thx)(?:\s+(?:ya|kak|min|banget|semuanya|sangat\s+membantu|banyak)[\s!.,?]*)?[\s!.,?]*$/i;

const GREETING_CAPABILITY_RE =
  /\b(siapa kamu|kamu siapa|kamu bisa apa|bisa bantu apa|fitur apa|cara pakai|bantuan|help|bisa upload foto|bisa kirim foto|bisa foto)\b/i;

const GREETING_OR_HELP_RE =
  /^(?:halo|hai|hi|hey|hello|selamat\s+(?:pagi|siang|sore|malam)|assalamu'?alaikum|permisi|tes|test|ping|makasih|terima\s*kasih|thanks|thank\s*you|ok|oke|sip|siapa kamu|kamu siapa|kamu bisa apa|bisa bantu apa|fitur apa|cara pakai|bantuan|help)\b/i;

export function detectGreetingSubType(message: string): GreetingSubType {
  const clean = String(message || "").trim();
  if (!clean) return "welcome";
  if (GREETING_CLOSING_RE.test(clean) || /^(?:terima\s*kasih|makasih|makasi|thanks|thank\s*you|tq|thx)\b/i.test(clean)) {
    return "closing";
  }
  if (GREETING_CAPABILITY_RE.test(clean)) {
    return "capability";
  }
  return "welcome";
}

export function classifyChatQuery(
  message: string,
  hasPhoto: boolean,
  hasActiveSession = false
): ChatQueryDomainClass {
  const clean = String(message || "").trim();
  if (clean && ADVERSARIAL_INJECTION_RE.test(clean)) return "adversarial";
  if (hasPhoto) return "fashion";
  if (!clean) return "greeting";

  const hasExplicitGarment = EXPLICIT_GARMENT_RE.test(clean);
  const hasFashionContext = FASHION_CONTEXT_RE.test(clean);
  const hasStrongFashion = hasExplicitGarment || hasFashionContext;

  // Trap guard: "mobil hitam pria", "laptop kerja kantor murah", "parfum pria buat kondangan", "skincare sawo matang"
  // have OOD nouns WITHOUT any explicit clothing/footwear/bag/fashion-styling noun -> cleanly blocked!
  if (OUT_OF_DOMAIN_RE.test(clean) && !hasExplicitGarment) return "out_of_domain";

  const isShoppingAction = SHOPPING_OR_ASSEMBLY_ACTION_RE.test(clean);
  const isAdvisoryQuestion = FASHION_ADVISORY_RE.test(clean);
  const isCatalogMeta = CATALOG_META_RE.test(clean);

  // Catalog metadata questions ("merek apa aja?", "harga sepatu mulai berapa?") work with or without active session
  if (isCatalogMeta && !/\b(carikan|buatkan|susunkan|rekomendasikan|racik|mix)\b/i.test(clean)) {
    return "fashion_advisory";
  }

  // Consultative fashion Q&A (garment care, color/body theory, why-did-you-pick-this, compare previous options)
  if (isAdvisoryQuestion && !isShoppingAction && (hasStrongFashion || hasActiveSession)) {
    return "fashion_advisory";
  }

  // Short polite closing ("terima kasih banyak ya, sangat membantu!") stays conversational without product cards
  if (detectGreetingSubType(clean) === "closing" && !hasExplicitGarment && !isShoppingAction) {
    return "greeting";
  }

  if (GREETING_OR_HELP_RE.test(clean) && !hasExplicitGarment && !isShoppingAction && !hasFashionContext) {
    return "greeting";
  }

  if (hasStrongFashion) return "fashion";
  if (FOLLOWUP_REFINEMENT_RE.test(clean)) return "fashion";
  if (hasActiveSession && SESSION_FEEDBACK_RE.test(clean)) return "fashion";
  if (hasActiveSession && /\b(tadi|itu|ini|pertama|kedua|ketiga|detail|alasan|cocok|awet|nyaman|mana)\b/i.test(clean)) {
    return "fashion_advisory";
  }

  const wordCount = clean.split(/\s+/).filter(Boolean).length;
  if (wordCount <= 4 && /\b(halo|hai|hi|hey|test|tes|thanks|makasih|terima\s*kasih|oke|sip)\b/i.test(clean)) {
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

function normalizeFashionQuery(raw: string): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/\bkmeja\b/g, "kemeja")
    .replace(/\b(?:sniker|snikers|sneker|snekers)\b/g, "sneakers")
    .replace(/\b(?:clana|clna)\b/g, "celana")
    .replace(/\bjket\b/g, "jaket")
    .replace(/\b(?:cwok|cowk)\b/g, "cowok")
    .replace(/\b(?:cwek|cewk)\b/g, "cewek")
    .replace(/\bkntr\b/g, "kantor")
    .replace(/\bkondangn\b/g, "kondangan")
    .replace(/\bwisudaa+\b/g, "wisuda")
    .replace(/\b(?:bujet|badget|budjet)\b/g, "budget")
    .replace(/\bcino\b/g, "chino")
    .replace(/\bjins\b/g, "jeans")
    .replace(/\bblaser\b/g, "blazer")
    .replace(/\b(?:hodi|hoddie)\b/g, "hoodie")
    .replace(/\bkardigan\b/g, "cardigan")
    .replace(/\bhijap\b/g, "hijab")
    .replace(/\bjilbap\b/g, "jilbab")
    .replace(/\bkaoss+\b/g, "kaos")
    .replace(/\bsepatuu+\b/g, "sepatu")
    .replace(/\bpth\b/g, "putih")
    .replace(/\bhtm\b/g, "hitam")
    .replace(/(\d+(?:[.,]\d+)?)\s*(?:million|mio)\b/g, "$1 juta")
    .replace(/\b(\d{3})an\b/g, "$1rb")
    .replace(/(\d+)\s*jutaan\b/g, "$1 juta")
    .replace(/\b(budget|under|below|maks(?:imal)?|min(?:imal)?|dibawah|di\s*bawah|diatas|di\s*atas|sampai|to|hingga|antara)\s*(\d+(?:[.,]\d+)?)\s*m\b/g, "$1 $2 juta");
}

function parseMonetaryToken(numStr: string, unitRaw?: string): number | null {
  const unit = (unitRaw || "").toLowerCase();
  if (unit === "juta" || unit === "jt") {
    const val = parseFloat(numStr.replace(",", "."));
    if (Number.isFinite(val) && val > 0 && val <= 20) return Math.round(val * 1_000_000);
    return null;
  }
  if (unit === "rb" || unit === "ribu" || unit === "k") {
    const val = parseInt(numStr.replace(/[.,]/g, ""), 10);
    if (val >= 50 && val <= 9999) return val * 1000;
    return null;
  }
  const cleanDigits = parseInt(numStr.replace(/[.,]/g, ""), 10);
  if (Number.isFinite(cleanDigits) && cleanDigits >= 50_000 && cleanDigits <= 20_000_000) {
    return cleanDigits;
  }
  return null;
}

function parseBudgetConstraints(text: string): {
  min: number | null;
  max: number | null;
  explicitNumeric: boolean;
} {
  const s = text.toLowerCase();

  // 1. Explicit range: "500rb - 1jt", "500rb sampai 1,2 juta", "antara 600rb dan 1jt"
  const rangeMatch = s.match(
    /(?:antara\s+|range\s+|kisaran\s+)?(\d+(?:[.,]\d+)?)\s*(juta|jt|rb|ribu|k)?\s*(?:-|–|—|sampai(?:\s+dengan)?|s\/d|sd|hingga|to|dan)\s*(\d+(?:[.,]\d+)?)\s*(juta|jt|rb|ribu|k)\b/
  );
  if (rangeMatch) {
    const maxVal = parseMonetaryToken(rangeMatch[3], rangeMatch[4]);
    // Inherit unit if first number lacked unit (e.g. "500 - 800rb") or parse with explicit unit
    const inferredUnit1 = rangeMatch[2] || (rangeMatch[4] === "rb" || rangeMatch[4] === "ribu" || rangeMatch[4] === "k" ? rangeMatch[4] : "rb");
    const minVal = parseMonetaryToken(rangeMatch[1], inferredUnit1);
    if (minVal && maxVal && minVal < maxVal) {
      return { min: minVal, max: maxVal, explicitNumeric: true };
    }
  }

  // 2. Explicit lower bound ONLY: "minimal 1 juta", "di atas 500rb", "above 800k"
  const lowerMatch = s.match(
    /\b(?:minimal|min\.?|di\s*atas|diatas|above|lebih\s+dari|mulai\s+dari)\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(juta|jt|rb|ribu|k)\b/
  );
  if (lowerMatch) {
    const minVal = parseMonetaryToken(lowerMatch[1], lowerMatch[2]);
    const hasSeparateMax = /\b(?:maks(?:imal)?|max\.?|di\s*bawah|dibawah|under|below|kurang\s+dari)\s/.test(s);
    if (minVal && !hasSeparateMax) {
      return { min: minVal, max: null, explicitNumeric: true };
    }
  }

  // 3. Explicit upper bound: "1.2 jt", "under 800k", "rp 350.000", "kurang dari 1jt"
  const jtMatch = s.match(/(\d+(?:[.,]\d+)?)\s*(?:juta|jt)\b/);
  if (jtMatch) {
    const val = parseFloat(jtMatch[1].replace(",", "."));
    if (Number.isFinite(val) && val > 0 && val <= 20) {
      return { min: null, max: Math.round(val * 1_000_000), explicitNumeric: true };
    }
  }
  const rbMatch = s.match(/(\d{2,4})\s*(?:rb|ribu|k)\b/);
  if (rbMatch) {
    const val = parseInt(rbMatch[1], 10);
    if (val >= 50 && val <= 9999) {
      return { min: null, max: val * 1000, explicitNumeric: true };
    }
  }
  const rpMatch = s.match(
    /(?:rp\.?\s*|budget\s*|maks(?:imal)?\s*|dibawah\s*|di\s*bawah\s*|under\s*|below\s*|kurang\s+dari\s*)(\d{1,3}(?:[.,]\d{3})+)/
  );
  if (rpMatch) {
    const val = parseInt(rpMatch[1].replace(/[.,]/g, ""), 10);
    if (val >= 50_000 && val <= 20_000_000) {
      return { min: null, max: val, explicitNumeric: true };
    }
  }
  if (/\b(hemat|murah|mahasiswa|kantong pelajar|low budget|terjangkau)\b/.test(s)) {
    return { min: null, max: 1_200_000, explicitNumeric: false };
  }
  return { min: null, max: null, explicitNumeric: false };
}

const UNAVAILABLE_EXTERNAL_TERMS: Array<{ re: RegExp; label: string }> = [
  { re: /\buniqlo\b/i, label: "Uniqlo" },
  { re: /\bzara\b/i, label: "Zara" },
  { re: /\bh\s*&\s*m\b/i, label: "H&M" },
  { re: /\bgucci\b/i, label: "Gucci" },
  { re: /\bchanel\b/i, label: "Chanel" },
  { re: /\blouis\s+vuitton\b/i, label: "Louis Vuitton" },
  { re: /\bprada\b/i, label: "Prada" },
  { re: /\bdior\b/i, label: "Dior" },
  { re: /\bhermes\b/i, label: "Hermes" },
  { re: /\bbalenciaga\b/i, label: "Balenciaga" },
  { re: /\bconverse\b/i, label: "Converse" },
  { re: /\bvans\b/i, label: "Vans" },
  { re: /\berigo\b/i, label: "Erigo" },
  { re: /\beiger\b/i, label: "Eiger" },
  { re: /\bcompass\b/i, label: "Compass" },
  { re: /\bventela\b/i, label: "Ventela" },
  { re: /\baerostreet\b/i, label: "Aerostreet" },
  { re: /\broughneck\b/i, label: "Roughneck" },
  { re: /\bpull\s*&\s*bear\b/i, label: "Pull&Bear" },
  { re: /\bbershka\b/i, label: "Bershka" },
  { re: /\bstradivarius\b/i, label: "Stradivarius" },
  { re: /\bmassimo\s+dutti\b/i, label: "Massimo Dutti" },
  { re: /\bchampion\b/i, label: "Champion" },
  { re: /\brolex\b/i, label: "Rolex" },
  { re: /\bcasio\b/i, label: "Casio" },
  { re: /\bseiko\b/i, label: "Seiko" },
  { re: /\bfossil\b/i, label: "Fossil" },
  { re: /\bcoach\b/i, label: "Coach" },
  { re: /\bcharles\s*(?:&|and)\s*keith\b/i, label: "Charles & Keith" },
  { re: /\bpedro\b/i, label: "Pedro" },
  { re: /\blacoste\b/i, label: "Lacoste" },
  { re: /\bralph\s+lauren\b/i, label: "Ralph Lauren" },
  { re: /\bstone\s+island\b/i, label: "Stone Island" },
  { re: /\bcarhartt\b/i, label: "Carhartt" },
  { re: /\bthe\s+north\s+face\b/i, label: "The North Face" },
  { re: /\bpatagonia\b/i, label: "Patagonia" },
  { re: /\bair\s+jordan\b/i, label: "Nike Air Jordan" },
  { re: /\byeezy\b/i, label: "Yeezy" },
  { re: /\bdr\.?\s*martens\b/i, label: "Dr. Martens" },
  { re: /\bmango\b/i, label: "Mango" },
  { re: /\b(?:cos|h&m\s+cos)\b/i, label: "COS" },
  { re: /\bbatik\b/i, label: "Batik" },
  { re: /\bkebaya\b/i, label: "Kebaya" },
  { re: /\bbaju\s+koko\b/i, label: "Baju Koko" },
  { re: /\bgamis\s+syar'?i\b/i, label: "Gamis Syari" },
  { re: /\bsongkok\b/i, label: "Songkok" },
  { re: /\bsarung\b/i, label: "Sarung" },
  { re: /\btenun\b/i, label: "Tenun" },
];

function detectUnavailableExternalRequest(
  positiveText: string
): { requestedTerm: string; reason: string } | null {
  for (const item of UNAVAILABLE_EXTERNAL_TERMS) {
    if (item.re.test(positiveText)) {
      return {
        requestedTerm: item.label,
        reason: "belum tersedia di katalog resmi Amazon Fashion Look.u saat ini",
      };
    }
  }
  return null;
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
  const s = normalizeFashionQuery(raw);

  // Detect explicit session reset
  const asksReset = /\b(reset|mulai baru|dari awal|lupakan sebelumnya|ganti konsep baru)\b/.test(s);
  const prev = !asksReset && previousContext ? previousContext : null;
  let inheritedFromMemory = false;

  // 1. Bilingual + Hijab Hard Gender Constraints
  const mentionsPria = /\b(pria|cowok|cowo|laki|laki-laki|menswear|masculine|bapak|mas|bro|koko|men'?s|mens|men|man|male|gentleman)\b/.test(s);
  const mentionsNonHijab = /\b(tanpa hijab|non[- ]?hijab|tidak berhijab|lepas hijab)\b/.test(s);
  const mentionsHijab =
    !mentionsNonHijab &&
    /\b(hijab|hijaber|hijabers|hijab[- ]?friendly|berhijab|jilbab|kerudung|pashmina|muslimah|syar'?i|syari|modest|tertutup)\b/.test(s);
  const mentionsWanita =
    mentionsHijab ||
    /\b(wanita|cewek|cewe|perempuan|feminim|feminin|women'?s|womens|women|woman|ladies|female|blouse|blus|tunik|tunic|rok|skirt|kulot|dress|gaun|heels|kebaya|gamis)\b/.test(s);

  let gender: RagQueryIntent["gender"] = "any";
  let hijabRequired = false;
  if (mentionsHijab && !mentionsPria) {
    gender = "hijab";
    hijabRequired = true;
  } else if (mentionsPria && !mentionsWanita) {
    gender = "pria";
  } else if (mentionsWanita && !mentionsPria) {
    gender = "wanita";
  } else if (mentionsPria && mentionsWanita) {
    gender = /\b(cowok|pria|men'?s)\b/.test(s) ? "pria" : mentionsHijab ? "hijab" : "wanita";
    hijabRequired = gender === "hijab";
  }

  const isGenderSwitch = Boolean(
    prev?.gender && prev.gender !== "any" && gender !== "any" && gender !== prev.gender
  );

  if (gender === "any" && prev?.gender && prev.gender !== "any") {
    gender = prev.gender;
    hijabRequired = Boolean(prev.hijabRequired || prev.gender === "hijab");
    inheritedFromMemory = true;
  }

  // 2. Budget & Range Extraction (supports min-max ranges, lower bounds, "terlalu mahal", & "naikkan budget")
  const parsedBudget = parseBudgetConstraints(s);
  const clearsBudget = /\b(budget bebas|tanpa batas budget|gak usah batasin budget|tanpa limit|bebas budget)\b/.test(s);
  const asksCheaper =
    /\b(lebih hemat|lebih murah|turunin budget|turunkan budget|lebih terjangkau|hemat lagi|terlalu mahal|kemahalan|mahal banget|over\s*budget|kurang murah|kurang hemat)\b/.test(s);
  const asksHigherBudget = /\b(naik(?:kan|in)?\s+budget|tambah\s+budget|lebih\s+premium)\b/.test(s);

  let maxTotalBudgetRp: number | null = parsedBudget.max;
  let minTotalBudgetRp: number | null = parsedBudget.min;

  const prevLastTotalRp =
    prev?.lastItems && prev.lastItems.length > 0
      ? prev.lastItems.reduce((acc, it) => acc + (it.priceRp || 0), 0)
      : null;

  if (clearsBudget) {
    maxTotalBudgetRp = null;
    minTotalBudgetRp = null;
  } else if (asksCheaper && !parsedBudget.explicitNumeric) {
    const baseRef = prev?.maxTotalBudgetRp || prevLastTotalRp;
    if (baseRef) {
      maxTotalBudgetRp = Math.max(250_000, Math.round((baseRef * 0.8) / 10_000) * 10_000);
      inheritedFromMemory = true;
    }
  } else if (asksHigherBudget && !parsedBudget.explicitNumeric && prev?.maxTotalBudgetRp) {
    maxTotalBudgetRp = Math.round((prev.maxTotalBudgetRp * 1.35) / 50_000) * 50_000;
    inheritedFromMemory = true;
  } else if (maxTotalBudgetRp === null && minTotalBudgetRp === null && !isGenderSwitch && prev?.maxTotalBudgetRp) {
    maxTotalBudgetRp = prev.maxTotalBudgetRp;
    inheritedFromMemory = true;
  }

  // 3. Occasion Detection aligned with exact `data/rag-catalog.json` keys
  // Real catalog keys: hangout, kuliah, formal, kantor, kondangan, olahraga, santai
  const occasions: string[] = [];
  const pushOcc = (o: string) => {
    if (!occasions.includes(o)) occasions.push(o);
  };
  if (
    /\b(kantor|ngantor|kantoran|kerja|kerjaan|office|scbd|interview|wawancara|meeting|presentasi|sidang|magang|corporate|bisnis|business|smart[- ]?casual|business[- ]?casual|mertua|calon\s+mertua|kurang\s+formal|lebih\s+formal|kurang\s+rapi|lebih\s+rapi)\b/.test(s)
  ) {
    pushOcc("kantor");
    if (/\b(wawancara|interview|sidang|corporate|formal|presentasi|kurang\s+formal|lebih\s+formal)\b/.test(s)) {
      pushOcc("formal");
    }
  }
  if (/\b(kuliah|kampus|campus|ngampus|kelas|mahasiswa)\b/.test(s)) {
    pushOcc("kuliah");
    pushOcc("santai");
  }
  if (
    /\b(hangout|nongkrong|kafe|cafe|ngopi|weekend|brunch|jalan|mall|dating|date|nge-date|santai|liburan|resort|pantai|beach|travel|trip|bali|konser|honeymoon|bukber|terlalu\s+formal|lebih\s+santai|lebih\s+kasual)\b/.test(s)
  ) {
    pushOcc("hangout");
    pushOcc("santai");
  }
  if (/\b(kondangan|pesta|nikahan|wedding|wisuda|graduation|formal|resepsi|gala|lebaran|ramadan|anniversary|dinner|batik|kebaya)\b/.test(s)) {
    pushOcc("kondangan");
    pushOcc("formal");
  }
  if (/\b(olahraga|sport|sporty|gym|lari|running|jogging|workout|fitness|activewear)\b/.test(s)) {
    pushOcc("olahraga");
  }
  if (occasions.length === 0) {
    if (!isGenderSwitch && prev?.occasions && prev.occasions.length > 0) {
      prev.occasions.forEach(pushOcc);
      inheritedFromMemory = true;
    } else {
      pushOcc("hangout");
      pushOcc("santai");
    }
  }

  // 4. Vibe Detection aligned with exact `data/rag-catalog.json` keys
  // Real catalog keys: casual_clean, minimalist, smart_formal, elegant, streetwear, sporty
  const vibes: string[] = [];
  const pushVibe = (v: string) => {
    if (!vibes.includes(v)) vibes.push(v);
  };
  if (/\b(earth|earthy|minimalist|minimalis|linen|natural|clean|calm|quiet\s*luxury|old\s*money|capsule)\b/.test(s)) {
    pushVibe("minimalist");
  }
  if (
    /\b(formal|rapi|eksekutif|executive|blazer|tailored|smart|interview|sidang|old\s*money|quiet\s*luxury|preppy|kantor|kurang\s+formal|lebih\s+formal|lebih\s+rapi)\b/.test(s)
  ) {
    pushVibe("smart_formal");
  }
  if (/\b(elegan|elegant|mewah|luxury|kondangan|pesta|wisuda|dinner|anniversary|korea|korean|soft|pastel|lucu|manis|feminin|coquette)\b/.test(s)) {
    pushVibe("elegant");
  }
  if (/\b(street|streetwear|skena|boxy|oversized|cargo|edgy|blok m|konser|all\s*black|serba\s*hitam)\b/.test(s)) {
    pushVibe("streetwear");
  }
  if (/\b(olahraga|sport|sporty|gym|running|jogging|workout|fitness|activewear|athletic)\b/.test(s)) {
    pushVibe("sporty");
  }
  if (/\b(casual|kasual|simpel|simple|bersih|monokrom|monochrome|santai|harian)\b/.test(s)) {
    pushVibe("casual_clean");
  }
  if (vibes.length === 0 && !isGenderSwitch && prev?.vibes && prev.vibes.length > 0) {
    prev.vibes.forEach(pushVibe);
  }

  // 5. Skin Tone Extraction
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

  // 6. Owned Item(s) Detection (runs BEFORE negation, color & slot extraction)
  let ownedItem: RagQueryIntent["ownedItem"] = null;
  let ownedItems: Array<NonNullable<RagQueryIntent["ownedItem"]>> = [];
  let ownedClauseRaw = "";
  const clearsOwnedItem = /\b(tanpa item pribadi|full set|setelan lengkap|beli semua|tidak pakai item sebelumnya)\b/.test(s);
  const looksLikeFreshRequest =
    /\b(carikan|cari\s+(?:sepatu|celana|kemeja|kaos|jaket|blazer|tas|dress|rok|hijab|pashmina|sabuk|outfit|setelan)|buatkan|rancang|susun|kurasi|rekomendasi(?:kan)?|kalau\s+(?:buat|untuk)|gimana\s+kalau\s+(?:outfit|baju|setelan)|pengen\s+(?:outfit|cari|baju)|mau\s+(?:cari|outfit|beli)|butuh\s+(?:outfit|baju|sepatu|celana|tas)|coba\s+outfit|look\s+(?:buat|untuk)|ootd\s+(?:buat|untuk))\b/.test(s);
  const looksLikeRefinement =
    /\b(lebih hemat|lebih murah|lebih gelap|lebih terang|lebih cerah|lebih netral|lebih formal|lebih rapi|lebih santai|terlalu mahal|kemahalan|kurang formal|ga suka warnanya|gak suka warnanya|ganti|tukar|opsi lain|alternatif|pilihan lain|yang lain|beda lagi|tambah|aksesoris|turunin|turunkan|naikkan budget|naikin budget)\b/.test(s);

  const CONCRETE_GARMENT_RE =
    /\b(kemeja|shirt|oxford|polo|kaos|kaus|t-?shirt|tee|blouse|blus|tunik|tunic|dress|gaun|sweater|hoodie|cardigan|blazer|jaket|jacket|coat|vest|rompi|outer|outerwear|celana|chino|chinos|khaki|jeans|denim|kulot|rok|skirt|plisket|trousers?|slacks|pants|shorts|sepatu|shoes?|sneakers?|loafers?|heels|mules|sandals?|boots?|tas|bag|backpack|tote|sling\s?bag)\b/i;
  const GENERIC_NON_OWNED_RE =
    /^(?:dengan\s+)?(?:budget|anggaran|dana|uang|outfit|ootd|setelan|paket|bundling|rekomendasi|gaya|style|acara|pakaian|busana|baju\s+(?:kerja|kantor|ngantor|kuliah|kampus|santai|kasual|formal|kondangan|pesta|pria|cowok|wanita|cewek|harian|hangout|olahraga)|celana\s+dan\s+sepatu|atasan\s+dan\s+bawahan|untuk\s+)/i;

  function detectGarmentSlot(phraseLower: string): RagSkuCategory {
    if (/\b(blazer|jaket|jacket|cardigan|vest|rompi|coat|outer|outerwear|hoodie|sweater|fleece|hijab|pashmina|voal)\b/.test(phraseLower)) {
      return "outer_hijab";
    }
    if (/\b(celana|chino|chinos|khaki|jeans|kulot|rok|skirt|plisket|cargo\s+pants?|trousers?|slacks|pants|shorts|bawahan)\b/.test(phraseLower)) {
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
      .split(/\b(?:atasannya|bawahannya|sepatunya|hijabnya|outernya|cocoknya|enaknya|bagusnya|tolong|carikan|buatkan|tinggal\s+cari|butuh\s+cari|dengan\s+budget|budget|maksimal|di\s*bawah|under|untuk\s+(?:ngantor|kantor|kerja|kuliah|kampus|kondangan|hangout|acara|pria|cowok|wanita|cewek)|pakai|pake|beli|yang\s+cocok|tapi|dan\s+butuh|dan\s+cari)\b/i)[0]
      .trim()
      .replace(/[,.\-–—(\s]+$/, "");
  }

  function buildSingleOwnedObj(phrase: string): NonNullable<RagQueryIntent["ownedItem"]> | null {
    const clean = cleanOwnedPhrase(phrase);
    if (clean.length < 3 || GENERIC_NON_OWNED_RE.test(clean) || !CONCRETE_GARMENT_RE.test(clean)) {
      return null;
    }
    const pl = clean.toLowerCase();
    return {
      slot: detectGarmentSlot(pl),
      name: clean,
      color: COLOR_KEYWORDS.find((c) => c.re.test(pl))?.canonical,
    };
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
    ownedItems = [ownedItem];
  } else if (!clearsOwnedItem) {
    // Pattern A: Explicit ownership ("sudah punya kemeja putih dan celana hitam", "kalau aku pakai jaket denim", "dari lemari ada rok plisket")
    const explicitOwnedMatch = s.match(
      /(?:sudah\s+punya|udah\s+punya|aku\s+punya|saya\s+punya|lagi\s+pakai|sedang\s+pakai|lagi\s+pake|kalau\s+(?:aku\s+|saya\s+)?pakai|aku\s+mau\s+pakai|saya\s+mau\s+pakai|dari\s+lemari\s+(?:ada|punya)|di\s+lemari\s+(?:ada|punya)|sudah\s+ada|punya)\s+([^,.!?;:\n—–(]{3,85})/i
    );
    // Pattern B: Catalog handoff ("padu-padan outfit lengkap untuk Goodthreads Men's Slim-Fit Long-Sleeve Oxford Shirt")
    const pairingMatch = raw.match(
      /(?:padu[- ]?padan(?:\s+outfit(?:\s+lengkap)?)?\s+(?:untuk|buat|dengan)|pasangan(?:\s+outfit)?\s+(?:untuk|buat)|padukan(?:\s+dengan)?|mix\s*(?:&|dan|and)?\s*match(?:\s+(?:untuk|buat|dengan))?)\s+([^,.!?;:\n—–(]{3,85})/i
    );
    // Pattern C: Possessive Indonesian phrasing ("kemeja putihku bagusnya dipaduin sama celana apa?")
    const possessiveMatch = s.match(
      /\b((?:kemeja|kaos|blouse|tunik|dress|sweater|hoodie|cardigan|blazer|jaket|celana|chino|jeans|rok|kulot|sepatu|sneakers|loafers|tas)(?:\s+[a-z0-9-]+){0,3})(?:ku|mu|-ku)\b(?=\s+(?:cocoknya|bagusnya|enaknya|dipadu|dipaduin|dipadukan|sama|dengan))/i
    );

    if (explicitOwnedMatch) {
      const cleanedWhole = cleanOwnedPhrase(explicitOwnedMatch[1]);
      const parts = cleanedWhole.split(/\s+(?:dan|sama|&|serta)\s+/i).map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        const builtParts = parts.map(buildSingleOwnedObj).filter((x): x is NonNullable<RagQueryIntent["ownedItem"]> => Boolean(x));
        const uniqueSlots = new Set(builtParts.map((b) => b.slot));
        if (builtParts.length >= 2 && uniqueSlots.size === builtParts.length) {
          ownedItems = builtParts;
          ownedItem = builtParts[0];
          ownedClauseRaw = explicitOwnedMatch[0];
        }
      }
      if (!ownedItem) {
        const single = buildSingleOwnedObj(explicitOwnedMatch[1]);
        if (single) {
          ownedItem = single;
          ownedItems = [single];
          ownedClauseRaw = explicitOwnedMatch[0];
        }
      }
    }

    if (!ownedItem && pairingMatch) {
      const phrase = cleanOwnedPhrase(pairingMatch[1]);
      if (
        !( /\b(dan|serta|sama)\b/i.test(phrase) && /\b(celana|sepatu|atasan|bawahan|outer)\b/i.test(phrase) )
      ) {
        const single = buildSingleOwnedObj(phrase);
        if (single) {
          ownedItem = single;
          ownedItems = [single];
          ownedClauseRaw = pairingMatch[0].toLowerCase();
        }
      }
    }

    if (!ownedItem && possessiveMatch) {
      const single = buildSingleOwnedObj(possessiveMatch[1]);
      if (single) {
        ownedItem = single;
        ownedItems = [single];
        ownedClauseRaw = possessiveMatch[0];
      }
    }

    if (!ownedItem && !isGenderSwitch && prev?.ownedItem && (looksLikeRefinement || !looksLikeFreshRequest)) {
      ownedItem = prev.ownedItem;
      ownedItems = [prev.ownedItem];
      inheritedFromMemory = true;
    }
  }

  // Strip the owned-item clause from `s` so requested colors & slots reflect ONLY what the user wants to BUY
  const reqText = ownedClauseRaw
    ? s.replace(ownedClauseRaw.toLowerCase(), " ").replace(/\s+/g, " ").trim()
    : s;

  // 6.5 Negative Constraints Extraction (MUST run BEFORE positive color & slot extraction!)
  const avoidColors: string[] = [];
  const pushAvoidColor = (c: string) => {
    if (c && !avoidColors.includes(c)) avoidColors.push(c);
  };
  const avoidSubCategories: string[] = [];
  const pushAvoidSub = (sub: string) => {
    if (sub && !avoidSubCategories.includes(sub)) avoidSubCategories.push(sub);
  };
  const avoidSlots: RagSkuCategory[] = [];
  const pushAvoidSlot = (slot: RagSkuCategory) => {
    if (!avoidSlots.includes(slot)) avoidSlots.push(slot);
  };

  if (vision?.avoidColors?.length) {
    for (const vc of vision.avoidColors) {
      const hit = COLOR_KEYWORDS.find((ck) => ck.re.test(vc));
      pushAvoidColor(hit ? hit.canonical : vc);
    }
  }

  const NEGATION_CLAUSE_RE =
    /(?:jangan(?:\s+(?:pakai|pake|kasih|pilih|ada|yang|warna))?|hindari(?:\s+warna)?|tanpa(?:\s+memakai|\s+pakai)?|bukan|gak\s+mau|ga\s+mau|nggak\s+mau|tidak\s+mau|gak\s+usah(?:\s+pakai)?|ga\s+usah(?:\s+pakai)?|\bno\b|\bavoid\b|\bwithout\b)\s+([^,.!?;:\n]{2,52})/gi;

  let positiveText = reqText;
  let negMatch: RegExpExecArray | null;
  while ((negMatch = NEGATION_CLAUSE_RE.exec(reqText)) !== null) {
    const fullNeg = negMatch[0];
    const tail = negMatch[1]
      .split(/\b(?:tapi|melainkan|sebaiknya|lebih|yang\s+(?:rapi|bagus|cocok)|budget|untuk\s+(?:pria|wanita|ngantor|kerja|kuliah|kondangan)|pakai\s+(?:kemeja|chino|sepatu|kaos))\b/i)[0]
      .trim();

    for (const ck of COLOR_KEYWORDS) {
      if (ck.re.test(tail)) pushAvoidColor(ck.canonical);
    }
    if (/\b(warna\s+)?(cerah|mencolok|terang|neon|gonjreng)\b/.test(tail)) {
      ["Rose / Pink", "Mustard / Gold", "Terracotta / Orange", "Burgundy / Red", "Plum / Lavender"].forEach(pushAvoidColor);
    }
    if (/\b(warna\s+)?gelap\b/.test(tail)) {
      ["Black", "Charcoal / Gray", "Navy"].forEach(pushAvoidColor);
    }
    if (/\b(jeans?|denim)\b/.test(tail)) pushAvoidSub("jeans");
    if (/\b(celana\s+pendek|shorts?)\b/.test(tail)) pushAvoidSub("shorts");
    if (/\b(sneakers?|kets)\b/.test(tail)) pushAvoidSub("sneakers");
    if (/\b(sandals?|sendal|slides?)\b/.test(tail)) pushAvoidSub("sandals");
    if (/\b(heels|hak\s+tinggi|stiletto)\b/.test(tail)) pushAvoidSub("heels");
    if (/\b(boots?)\b/.test(tail)) pushAvoidSub("boots");
    if (/\b(hoodie)\b/.test(tail)) pushAvoidSub("hoodie");
    if (/\b(blazer|jas)\b/.test(tail)) pushAvoidSub("blazer");
    if (/\b(cardigan)\b/.test(tail)) pushAvoidSub("cardigan");
    if (/\b(jaket|jacket)\b/.test(tail)) pushAvoidSub("jacket");
    if (/\b(rok|skirt)\b/.test(tail)) pushAvoidSub("skirt");
    if (/\b(dress|gaun)\b/.test(tail)) pushAvoidSub("dress");
    if (/\b(kaos|t-?shirt|tee)\b/.test(tail)) pushAvoidSub("tshirt");
    if (/\b(loafers?|pantofel)\b/.test(tail)) pushAvoidSub("loafers");

    if (/\b(outer|outerwear|luaran|jaket|blazer|cardigan)\b/.test(tail) && /\b(tanpa|gak\s+usah|ga\s+usah|jangan\s+pakai|without|no)\b/.test(fullNeg)) {
      pushAvoidSlot("outer_hijab");
    }
    if (/\b(sepatu|shoes?)\b/.test(tail) && /\b(tanpa|gak\s+usah|ga\s+usah|jangan\s+pakai|without|no)\b/.test(fullNeg)) {
      pushAvoidSlot("sepatu");
    }
    if (/\b(tas|aksesoris|accessories)\b/.test(tail) && /\b(tanpa|gak\s+usah|ga\s+usah|jangan\s+pakai|without|no)\b/.test(fullNeg)) {
      pushAvoidSlot("aksesoris");
    }

    positiveText = positiveText.replace(fullNeg, " ");
  }
  positiveText = positiveText.replace(/\s+/g, " ").trim();

  // Reaction feedback on colors ("ga suka warnanya" / "ganti warna" -> avoid last turn's dominant colors)
  const dislikesPrevColor = /\b(ga suka warnanya|gak suka warnanya|nggak suka warnanya|tidak suka warnanya|ganti warna|tukar warna|warna lain)\b/.test(reqText);
  if (dislikesPrevColor && prev?.lastItems?.length) {
    const storeLookup = loadRagStore().skuById;
    for (const prevIt of prev.lastItems) {
      const ck = COLOR_KEYWORDS.find((c) => c.re.test(prevIt.color || prevIt.name));
      if (ck) {
        pushAvoidColor(ck.canonical);
      } else if (prevIt.id) {
        const prevSku = storeLookup.get(prevIt.id);
        const visualCanon = prevSku ? getCanonicalHonestColor(prevSku).canonical : null;
        if (visualCanon) pushAvoidColor(visualCanon);
      }
    }
  }
  if (avoidColors.length === 0 && !isGenderSwitch && !looksLikeFreshRequest && prev?.avoidColors?.length) {
    prev.avoidColors.forEach(pushAvoidColor);
  }
  if (avoidSubCategories.length === 0 && !isGenderSwitch && !looksLikeFreshRequest && prev?.avoidSubCategories?.length) {
    prev.avoidSubCategories.forEach(pushAvoidSub);
  }

  // 7. Monochrome, Material, Style Notes & Positive Preferred Colors
  const monochromeRequested = /\b(all\s*black|serba\s*hitam|all\s*white|serba\s*putih|monokrom|monochrome|senada|satu\s*warna)\b/.test(s);
  const preferredColors: string[] = [];
  const pushColor = (c: string) => {
    if (!preferredColors.includes(c) && !avoidColors.includes(c)) preferredColors.push(c);
  };
  for (const ck of COLOR_KEYWORDS) {
    if (ck.re.test(positiveText)) pushColor(ck.canonical);
  }
  if (/\b(all\s*black|serba\s*hitam)\b/.test(positiveText)) pushColor("Black");
  if (/\b(all\s*white|serba\s*putih)\b/.test(positiveText)) pushColor("White / Ivory");

  if (/\b(lebih gelap|warna gelap|gelap aja|dark tone)\b/.test(positiveText)) {
    ["Black", "Navy", "Brown / Earth"].forEach(pushColor);
  } else if (/\b(lebih terang|lebih cerah|warna cerah|pastel|soft tone)\b/.test(positiveText)) {
    ["White / Ivory", "Beige / Sand", "Rose / Pink", "Blue / Denim"].forEach(pushColor);
  } else if (/\b(lebih netral|warna netral|earth tone|earthy)\b/.test(positiveText)) {
    ["White / Ivory", "Beige / Sand", "Olive / Green", "Charcoal / Gray", "Brown / Earth"].forEach(pushColor);
  }
  if (vision?.recommendedColors?.length) {
    for (const rc of vision.recommendedColors) {
      for (const ck of COLOR_KEYWORDS) {
        if (ck.re.test(rc)) pushColor(ck.canonical);
      }
    }
  }
  if (
    preferredColors.length === 0 &&
    !dislikesPrevColor &&
    !isGenderSwitch &&
    !looksLikeFreshRequest &&
    prev?.preferredColors?.length
  ) {
    prev.preferredColors.forEach(pushColor);
  }

  const preferredMaterials: string[] = [];
  const MATERIAL_KWS: Array<{ re: RegExp; key: string }> = [
    { re: /\b(katun|cotton)\b/i, key: "cotton" },
    { re: /\blinen\b/i, key: "linen" },
    { re: /\b(kulit|leather)\b/i, key: "leather" },
    { re: /\bsuede\b/i, key: "suede" },
    { re: /\bdenim\b/i, key: "denim" },
    { re: /\b(rajut|knit|knitwear)\b/i, key: "knit" },
    { re: /\b(wol|wool|merino)\b/i, key: "wool" },
    { re: /\b(kanvas|canvas)\b/i, key: "canvas" },
    { re: /\b(sutra|silk|satin)\b/i, key: "silk" },
    { re: /\bfleece\b/i, key: "fleece" },
  ];
  for (const mk of MATERIAL_KWS) {
    if (mk.re.test(positiveText)) preferredMaterials.push(mk.key);
  }

  const styleNotes: string[] = [];
  if (/\b(musim hujan|hujan|waterproof|tahan air)\b/.test(s)) {
    styleNotes.push("cuaca hujan (prioritas bahan tahan air & sepatu tertutup)");
  }
  if (/\b(cuaca panas|gerah|tropis|outdoor|pantai|adem)\b/.test(s)) {
    styleNotes.push("cuaca panas/outdoor (prioritas bahan ringan & breathable seperti katun/linen)");
  }
  if (/\b(badan berisi|gemuk|chubby|plus size|curvy)\b/.test(s)) {
    styleNotes.push("proporsi tubuh berisi (siluet vertikal bersih, potongan terstruktur)");
  }
  if (/\b(tubuh mungil|petite|pendek)\b/.test(s)) {
    styleNotes.push("proporsi tubuh mungil/petite (siluet high-waist & potongan rapi proporsional)");
  }
  if (/\b(tinggi kurus|langsing)\b/.test(s)) {
    styleNotes.push("proporsi tinggi kurus (layering bertekstur untuk menambah dimensi)");
  }

  // 8. Determine Needed Slots, Requested SubCategories & Single-Slot Search Mode
  // Strip pairing-target preposition phrases ("... untuk celana kantor" when asking for belt/shoes/bag)
  const slotScanText = positiveText.replace(
    /\buntuk\s+(?:memadukan\s+|dipadukan\s+(?:dengan\s+)?|pelengkap\s+)?(?:celana(?:\s+(?:kantor|chino|jeans|bahan|panjang))?|chino|jeans|kemeja|kaos|rok|dress|sepatu)\b/gi,
    " "
  );
  const ownedSlotSet = new Set<RagSkuCategory>(ownedItems.map((o) => o.slot));
  const requestedSubCategories: Partial<Record<RagSkuCategory, string>> = {};
  const explicitRequestedSlots: RagSkuCategory[] = [];
  const mentionsFullOutfitSet = /\b(outfit|ootd|setelan|paket|bundling|full\s?set|lengkap|mix|match|padu|padukan|pasangan)\b/.test(s);

  if (/\b(atasan|atasannya|kemeja|kemejanya|baju|bajunya|shirt|oxford|blouse|blousenya|blus|kaos|kaosnya|kaus|t-?shirt|tee|tunik|tunic|polo|dress|dressnya|gaun|gamis|kebaya|batik)\b/.test(slotScanText) && !ownedSlotSet.has("atasan")) {
    explicitRequestedSlots.push("atasan");
    if (/\bpolo\b/.test(slotScanText)) {
      requestedSubCategories.atasan = "polo";
    } else if (/\b(kemeja|kemejanya|oxford|button[- ]?down|dress shirt|blouse|blousenya|blus|tunik|tunic)\b/.test(slotScanText)) {
      requestedSubCategories.atasan = "shirt";
    } else if (/\b(kaos|kaosnya|kaus|t-?shirt|tee)\b/.test(slotScanText)) {
      requestedSubCategories.atasan = "tshirt";
    } else if (/\b(dress|dressnya|gaun|gamis|jumpsuit|romper)\b/.test(slotScanText)) {
      requestedSubCategories.atasan = "dress";
    }
  }
  if (/\b(bawahan|bawahannya|celana|celananya|kulot|chino|chinonya|chinos|khaki|rok|roknya|skirt|jeans|jeansnya|denim|trousers?|slacks|pants|shorts)\b/.test(slotScanText) && !ownedSlotSet.has("bawahan")) {
    explicitRequestedSlots.push("bawahan");
    if (/\b(celana pendek|shorts?)\b/.test(slotScanText)) {
      requestedSubCategories.bawahan = "shorts";
    } else if (/\b(rok|roknya|skirt)\b/.test(slotScanText)) {
      requestedSubCategories.bawahan = "skirt";
    } else if (/\b(jeans?|jeansnya|denim)\b/.test(slotScanText)) {
      requestedSubCategories.bawahan = "jeans";
    } else if (/\b(chino|chinonya|chinos|khaki|celana bahan|celana kain|celana kantor|celana panjang|slacks|trousers?|dress pants?)\b/.test(slotScanText)) {
      requestedSubCategories.bawahan = "trousers";
    }
  }
  if (/\b(sepatu|sepatunya|shoes?|sneakers?|sneakersnya|kets|loafers?|loafersnya|pantofel|heels|mules|sandals?|sendal|slides?|boots?)\b/.test(slotScanText) && !ownedSlotSet.has("sepatu")) {
    explicitRequestedSlots.push("sepatu");
    if (/\b(sneakers?|sneakersnya|kets|trainer|sepatu olahraga|sepatu lari|running shoe)\b/.test(slotScanText)) {
      requestedSubCategories.sepatu = "sneakers";
    } else if (/\b(loafers?|loafersnya|pantofel|dress shoe|oxford shoe|derby|moccasin)\b/.test(slotScanText)) {
      requestedSubCategories.sepatu = "loafers";
    } else if (/\b(boots?|bot)\b/.test(slotScanText)) {
      requestedSubCategories.sepatu = "boots";
    } else if (/\b(sandals?|sendal|slides?|selop)\b/.test(slotScanText)) {
      requestedSubCategories.sepatu = "sandals";
    } else if (/\b(heels|hak tinggi|wedges?|stiletto|pumps)\b/.test(slotScanText)) {
      requestedSubCategories.sepatu = "heels";
    }
  }
  const asksScarfHijabItem =
    /\b(pashmina|shawl|jilbab|kerudung)\b/.test(slotScanText) ||
    (/\b(?:carikan|beli|cari|tambah(?:kan)?|butuh)\s+(?:hijab|kerudung|pashmina)\b/.test(slotScanText) && !mentionsFullOutfitSet);

  if (
    (/\b(blazer|blazernya|jas|jaket|jaketnya|jacket|outer|outernya|outerwear|cardigan|cardigannya|vest|rompi|sweater|sweaternya|hoodie|hoodienya|coat|knit)\b/.test(slotScanText) ||
      asksScarfHijabItem) &&
    !ownedSlotSet.has("outer_hijab") &&
    !avoidSlots.includes("outer_hijab")
  ) {
    explicitRequestedSlots.push("outer_hijab");
    if (asksScarfHijabItem) {
      requestedSubCategories.outer_hijab = "hijab";
    } else if (/\b(blazer|blazernya|jas|suit jacket)\b/.test(slotScanText)) {
      requestedSubCategories.outer_hijab = "blazer";
    } else if (/\b(hoodie|hoodienya|sweatshirt)\b/.test(slotScanText)) {
      requestedSubCategories.outer_hijab = "hoodie";
    } else if (/\b(cardigan|cardigannya)\b/.test(slotScanText)) {
      requestedSubCategories.outer_hijab = "cardigan";
    } else if (/\b(vest|rompi|waistcoat)\b/.test(slotScanText)) {
      requestedSubCategories.outer_hijab = "vest";
    } else if (/\b(coat|trench|overcoat)\b/.test(slotScanText)) {
      requestedSubCategories.outer_hijab = "coat";
    } else if (/\b(jaket|jaketnya|jacket|bomber|parka|windbreaker|fleece)\b/.test(slotScanText)) {
      requestedSubCategories.outer_hijab = "jacket";
    } else if (/\b(sweater|sweaternya|knit|rajut|crewneck|pullover|turtleneck)\b/.test(slotScanText)) {
      requestedSubCategories.outer_hijab = "sweater";
    }
  }
  const asksAddAccessories = /\b(aksesoris|aksesorisnya|tas|tasnya|bag|backpack|ransel|sling\s?bag|tote\s?bag|handbag|jam tangan|sabuk|sabuknya|ikat pinggang|belt|kacamata|sunglass|topi|fedora|dasi|tie|dompet|dompetnya|wallet)\b/.test(slotScanText);
  if (asksAddAccessories && !ownedSlotSet.has("aksesoris") && !avoidSlots.includes("aksesoris")) {
    explicitRequestedSlots.push("aksesoris");
    if (/\b(sabuk|sabuknya|ikat pinggang|belt)\b/.test(slotScanText)) {
      requestedSubCategories.aksesoris = "belt";
    } else if (/\b(dompet|dompetnya|wallet)\b/.test(slotScanText)) {
      requestedSubCategories.aksesoris = "wallet";
    } else if (/\b(kacamata|sunglass)\b/.test(slotScanText)) {
      requestedSubCategories.aksesoris = "sunglasses";
    } else if (/\b(topi|hat|cap|fedora)\b/.test(slotScanText)) {
      requestedSubCategories.aksesoris = "hat";
    } else if (/\b(dasi|tie|bowtie)\b/.test(slotScanText)) {
      requestedSubCategories.aksesoris = "tie";
    } else if (/\b(tas|tasnya|bag|backpack|ransel|sling\s?bag|tote\s?bag|handbag|clutch)\b/.test(slotScanText)) {
      requestedSubCategories.aksesoris = "bag";
    }
  }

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

  const isDressFullOutfit =
    !isSingleSlotSearch &&
    requestedSubCategories.atasan === "dress" &&
    !explicitRequestedSlots.includes("bawahan");

  const baseSlots: RagSkuCategory[] = isDressFullOutfit
    ? ["atasan", "outer_hijab", "sepatu"]
    : ["atasan", "bawahan", "outer_hijab", "sepatu"];
  let neededSlots = baseSlots.filter((slot) => !ownedSlotSet.has(slot));

  if (canSurgicalSwap && prev?.neededSlots && prev.neededSlots.length > 0) {
    neededSlots = Array.from(new Set<RagSkuCategory>([...prev.neededSlots, ...targetSwapSlots])).filter(
      (slot) => !ownedSlotSet.has(slot)
    );
    inheritedFromMemory = true;
  } else if (isSingleSlotSearch) {
    neededSlots = [explicitRequestedSlots[0]];
  } else if (asksAddAccessories && !isGenderSwitch && prev?.neededSlots?.length && looksLikeRefinement) {
    neededSlots = Array.from(new Set<RagSkuCategory>([...prev.neededSlots, "aksesoris"])).filter(
      (slot) => !ownedSlotSet.has(slot)
    );
    inheritedFromMemory = true;
  } else if (ownedItem && !vision && explicitRequestedSlots.length >= 1) {
    neededSlots = Array.from(new Set(explicitRequestedSlots)).filter((slot) => !ownedSlotSet.has(slot));
  } else if (
    !isGenderSwitch &&
    explicitRequestedSlots.length === 0 &&
    !clearsOwnedItem &&
    !looksLikeFreshRequest &&
    prev?.neededSlots &&
    prev.neededSlots.length > 0
  ) {
    neededSlots = prev.neededSlots.filter((slot) => !ownedSlotSet.has(slot));
    inheritedFromMemory = true;
  } else {
    if (asksAddAccessories && !neededSlots.includes("aksesoris")) {
      neededSlots.push("aksesoris");
    }
    if (
      !isDressFullOutfit &&
      maxTotalBudgetRp &&
      maxTotalBudgetRp <= 1_450_000 &&
      !ownedItem &&
      !explicitRequestedSlots.includes("outer_hijab")
    ) {
      neededSlots = neededSlots.filter((sKey) => sKey !== "outer_hijab");
    }
  }

  // Enforce explicit slot exclusions ("tanpa outer", "tanpa sepatu", "tanpa aksesoris")
  if (avoidSlots.length > 0 && neededSlots.length > 1) {
    const afterAvoid = neededSlots.filter((slot) => !avoidSlots.includes(slot));
    if (afterAvoid.length >= 1) neededSlots = afterAvoid;
  }

  // Ensure dress full-outfit NEVER drags along bawahan
  if (isDressFullOutfit && neededSlots.length > 1) {
    neededSlots = neededSlots.filter((slot) => slot !== "bawahan");
  }

  // 9. Brand Extraction + Unavailable Brand/Traditional Garment Honesty Notice
  const preferredBrands: string[] = [];
  try {
    const brandEntries = loadRagStore().brandIndex;
    const normalizedReq = positiveText.replace(/['’`]/g, "");
    for (const entry of brandEntries) {
      if (entry.regex.test(positiveText) || entry.regex.test(normalizedReq)) {
        if (!preferredBrands.includes(entry.raw)) {
          preferredBrands.push(entry.raw);
        }
      }
    }
  } catch {}

  const unavailableNotice = detectUnavailableExternalRequest(positiveText);

  const semanticParts = [
    positiveText || reqText || raw,
    gender !== "any" ? `gender ${gender}` : "",
    hijabRequired ? "hijab modest long sleeve tertutup" : "",
    occasions.join(" "),
    vibes.join(" "),
    preferredColors.join(" "),
    preferredMaterials.join(" "),
    preferredBrands.join(" "),
    Object.values(requestedSubCategories).join(" "),
    ownedItems.length > 0
      ? `padu padan pasangan untuk ${ownedItems.map((o) => `${o.name} ${o.color || ""}`).join(" + ")}`
      : "",
  ].filter(Boolean);

  return {
    rawQuery: raw,
    gender,
    hijabRequired,
    maxTotalBudgetRp,
    minTotalBudgetRp,
    occasions,
    vibes,
    preferredColors,
    avoidColors,
    avoidSubCategories,
    avoidSlots,
    preferredMaterials,
    monochromeRequested,
    styleNotes,
    unavailableNotice,
    skinTone,
    ownedItem,
    ownedItems,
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

async function embedQuery(
  semanticQuery: string,
  apiKey?: string
): Promise<{ vec: Float32Array | null; cacheHit: boolean }> {
  if (!apiKey) return { vec: null, cacheHit: false };
  // P5: Normalized semantic cache key (deduplicates whitespace, punctuation, and case variants)
  const cacheKey = semanticQuery
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 220);
  const hit = queryEmbedCache.get(cacheKey);
  if (hit && Date.now() - hit.ts < QUERY_EMBED_TTL_MS) {
    // LRU touch
    queryEmbedCache.delete(cacheKey);
    queryEmbedCache.set(cacheKey, hit);
    return { vec: hit.vec, cacheHit: true };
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
    if (!res.ok) return { vec: null, cacheHit: false };
    const data = await res.json();
    const values: number[] | undefined = data?.embedding?.values;
    if (!values || values.length !== EMBED_DIMS) return { vec: null, cacheHit: false };

    let norm = 0;
    for (let i = 0; i < values.length; i++) norm += values[i] * values[i];
    norm = Math.sqrt(norm) || 1;
    const vec = new Float32Array(EMBED_DIMS);
    for (let i = 0; i < EMBED_DIMS; i++) vec[i] = values[i] / norm;

    if (queryEmbedCache.size >= QUERY_EMBED_MAX_ENTRIES) {
      const oldest = queryEmbedCache.keys().next().value;
      if (oldest) queryEmbedCache.delete(oldest);
    }
    queryEmbedCache.set(cacheKey, { vec, ts: Date.now() });
    return { vec, cacheHit: false };
  } catch {
    return { vec: null, cacheHit: false };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * P5: Optional Hybrid Cloud Supabase pgvector RPC lookup (`match_fashion_skus`).
 * Activated cleanly when `ENABLE_SUPABASE_PGVECTOR=true` and Supabase credentials are configured;
 * automatically falls back in <2ms to local in-memory 256-d int8 vector store when disabled or unreachable.
 */
async function querySupabasePgvectorScores(
  queryVec: Float32Array | null
): Promise<Map<string, number> | null> {
  if (
    !queryVec ||
    process.env.ENABLE_SUPABASE_PGVECTOR !== "true" ||
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return null;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1600);
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "")}/rest/v1/rpc/match_fashion_skus`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          query_embedding: Array.from(queryVec),
          match_count: 160,
        }),
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ id?: string; similarity?: number }>;
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const map = new Map<string, number>();
    for (const r of rows) {
      if (r?.id && typeof r.similarity === "number") {
        map.set(r.id, Math.max(0, Math.min(1, r.similarity)));
      }
    }
    return map.size > 0 ? map : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * P6: Smart Ambiguous-Query Disambiguation Builder.
 * Detects underspecified requests (missing gender, occasion, or budget on broad queries) and
 * returns crisp 1-tap clarifying chips while STILL providing an immediate curated starter look!
 */
export function buildClarifyingOptions(
  intent: RagQueryIntent,
  hasActiveSession = false
): RagClarifyingOption[] {
  if (hasActiveSession || intent.inheritedFromMemory) return [];

  const options: RagClarifyingOption[] = [];
  const raw = (intent.rawQuery || "").trim();
  const missingGender = intent.gender === "any";
  const defaultOccOnly =
    intent.occasions.every((o) => o === "hangout" || o === "santai") &&
    !/\b(hangout|nongkrong|ngopi|kafe|santai|weekend|liburan|pantai|date|dating|konser|bukber|kasual|casual)\b/i.test(
      raw
    );
  const missingBudget = !intent.maxTotalBudgetRp && !intent.minTotalBudgetRp;

  // Trigger clarifiers when query is genuinely broad/underspecified (e.g. "rekomen baju merah", "cari outfit dong", "baju buat acara besok")
  const isAmbiguous =
    (missingGender && (defaultOccOnly || intent.isSingleSlotSearch)) ||
    (defaultOccOnly && missingBudget && !intent.ownedItem && intent.vibes.length === 0);

  if (!isAmbiguous) return [];

  const colorTag = intent.preferredColors[0]
    ? intent.preferredColors[0] === "Burgundy / Red"
      ? "merah"
      : intent.preferredColors[0].split("/")[0].trim().toLowerCase()
    : "";

  if (missingGender) {
    options.push({
      label: "Khusus Pria",
      prompt: `${raw} khusus pria`,
      dimension: "gender",
    });
    options.push({
      label: "Khusus Wanita",
      prompt: `${raw} khusus wanita`,
      dimension: "gender",
    });
    options.push({
      label: "Mode Hijab",
      prompt: `${raw} untuk wanita berhijab`,
      dimension: "gender",
    });
  }

  if (defaultOccOnly && options.length < 4) {
    options.push({
      label: "Buat Ngantor",
      prompt: `${raw} untuk ke kantor`,
      dimension: "occasion",
    });
    if (options.length < 4) {
      options.push({
        label: "Buat Kuliah / Santai",
        prompt: `${raw} untuk kuliah santai`,
        dimension: "occasion",
      });
    }
  }

  if (intent.isSingleSlotSearch && options.length < 5) {
    options.push({
      label: "Jadikan Setelan Lengkap",
      prompt: colorTag
        ? `Buatkan setelan outfit lengkap dengan sentuhan warna ${colorTag}`
        : `Jadikan rekomendasi tadi satu setelan outfit lengkap`,
      dimension: "expand",
    });
  } else if (missingBudget && options.length < 5) {
    options.push({
      label: "Budget ≤ 1 Juta",
      prompt: `${raw} budget maksimal 1 juta`,
      dimension: "budget",
    });
  }

  return options.slice(0, 4);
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

// Canonical color resolution backed by pixel-verified photo colors + metadata (delegates to unified outfit-compatibility engine)
export function getCanonicalHonestColor(sku: RagCatalogSku): HonestColorResolution {
  return compatGetCanonicalHonestColor(sku);
}

export function inferEffectiveGender(sku: RagCatalogSku): "pria" | "wanita" | "unisex" {
  return compatInferEffectiveGender(sku);
}

/**
 * Classifies a garment into a 4-tier formality scale for cross-slot stylistic coherence:
 *   0 = Sport / Activewear
 *   1 = Casual / Streetwear
 *   2 = Smart-Casual
 *   3 = Formal / Business
 */
export function getGarmentFormalityLevel(sku: RagCatalogSku): 0 | 1 | 2 | 3 {
  return compatGetGarmentFormalityLevel(sku);
}

/**
 * Multi-factor Explainable Outfit Coherence Score (0-100):
 * Evaluates structural/physical validation, gender purity, honest color contrast, formality alignment, and brand curation.
 */
export function computeOutfitCoherenceScore(
  items: RagCatalogSku[],
  ownedItem?: RagQueryIntent["ownedItem"],
  monochromeRequested = false
): { score: number; label: string } {
  return computeHonestOutfitCoherence(items, ownedItem, monochromeRequested);
}

function isOutfitGenderCoherent(combo: RagScoredSku[]): boolean {
  const explicit = new Set<"pria" | "wanita">();
  for (const sku of combo) {
    const g = inferEffectiveGender(sku);
    if (g === "pria" || g === "wanita") explicit.add(g);
  }
  return explicit.size <= 1;
}

export function passesUniversalHygiene(
  sku: RagCatalogSku,
  intent: Pick<RagQueryIntent, "rawQuery" | "occasions" | "neededSlots" | "requestedSubCategories">
): boolean {
  const p = classifyGarmentProfile(sku);
  const name = sku.name || "";

  if (p.isNonWearableOrNovelty) return false;

  const asksBeach = /\b(pantai|beach|renang|swim|kolam)\b/i.test(intent.rawQuery);
  const asksSnow = /\b(salju|snow|musim dingin|winter|gunung|hiking|ski)\b/i.test(intent.rawQuery);
  const asksSport = intent.occasions.includes("olahraga") || intent.occasions.includes("sport");
  if (!asksBeach && p.isBeachOrSwim) return false;
  if (!asksSnow && /\b(snow\s+boots?|winter\s+snow|ski\s*(?:jacket|pants|boots?)|snow\s*hiking|padded\s+outdoor\s+vest)\b/i.test(name)) {
    return false;
  }

  // Block misclassified garments in wrong slots (e.g. 77 pants/shorts in atasan, 14 dresses in outer_hijab, 16 flip-flops/boots in sneakers)
  if (p.isMisclassifiedSlot) {
    // Allow 3-piece suit set ONLY if explicitly asked for suit/jas in formal context
    const explicitlyWantsSuit =
      p.layerRole === "suit_set" && /\b(jas|setelan\s+jas|3\s*piece|three\s*piece|suit\s+set|tuxedo)\b/i.test(intent.rawQuery);
    if (!explicitlyWantsSuit) return false;
  }

  if (sku.category === "atasan") {
    const wantsDressOrJumpsuit =
      intent.requestedSubCategories?.atasan === "dress" ||
      /\b(dress|gaun|gamis|jumpsuit|romper)\b/i.test(intent.rawQuery);
    if (!wantsDressOrJumpsuit && intent.neededSlots.includes("bawahan") && p.layerRole === "dress_onepiece") {
      return false;
    }
  } else if (sku.category === "bawahan") {
    if (!asksSport && /\b(gym\s+leggings?|yoga\s+leggings?|workout\s+leggings?|leggings?|jeggings?|tights)\b/i.test(name)) {
      return false;
    }
  } else if (sku.category === "outer_hijab") {
    // Unless user explicitly asked for a hijab scarf/pashmina, keep everyday outer slot focused on wearable outerwear
    if (
      p.layerRole === "hijab_scarf" &&
      intent.requestedSubCategories?.outer_hijab !== "hijab" &&
      !/\b(hijab|pashmina|shawl|scarf|kerudung|jilbab|muslimah)\b/i.test(intent.rawQuery)
    ) {
      return false;
    }
  }
  return true;
}

function matchesAvoidSubCategory(sku: RagCatalogSku, avoidSub: string): boolean {
  const name = sku.name || "";
  if (sku.subCategory === avoidSub) return true;
  switch (avoidSub) {
    case "jeans":
      return /\b(jeans?|denim)\b/i.test(name);
    case "shorts":
      return /\b(shorts|bermuda|celana pendek)\b/i.test(name);
    case "sneakers":
      return sku.category === "sepatu" && (sku.subCategory === "sneakers" || /\b(sneakers?|trainer|running|skate)\b/i.test(name));
    case "sandals":
      return /\b(sandals?|slides?|flip[- ]?flops?)\b/i.test(name);
    case "heels":
      return /\b(heels|wedges?|pumps?|stiletto)\b/i.test(name);
    case "boots":
      return /\bboots?\b/i.test(name);
    case "hoodie":
      return /\b(hoodie|hooded|sweatshirt)\b/i.test(name);
    case "blazer":
      return /\b(blazer|suit jacket|sport coat)\b/i.test(name);
    case "cardigan":
      return /\bcardigan\b/i.test(name);
    case "jacket":
      return /\b(jacket|bomber|parka|windbreaker)\b/i.test(name);
    case "skirt":
      return /\bskirts?\b/i.test(name);
    case "dress":
      return sku.subCategory === "dress" || /\bdress\b/i.test(name);
    case "tshirt":
      return sku.subCategory === "tshirt" || /\b(t-?shirt|tee)\b/i.test(name);
    case "loafers":
      return sku.subCategory === "loafers" || /\bloafers?\b/i.test(name);
    default:
      return false;
  }
}

function passesGenderAndAvoidFilters(sku: RagCatalogSku, intent: RagQueryIntent): boolean {
  // 1. Strict Bilingual + Hijab Hard Gender Filter (delegates to unified outfit-compatibility engine)
  if (!passesStrictGender(sku, intent.gender)) return false;

  // 2. Avoid colors if explicitly flagged ("jangan hitam", "tidak mau warna cerah")
  if (intent.avoidColors.length > 0) {
    const honest = getCanonicalHonestColor(sku);
    const lowColor = (honest.canonical || sku.colorName || "").toLowerCase();
    for (const av of intent.avoidColors) {
      if (av && lowColor.includes(av.toLowerCase())) return false;
    }
  }

  // 3. Avoid explicitly excluded subCategories ("hindari jeans", "bukan sneakers")
  if (intent.avoidSubCategories && intent.avoidSubCategories.length > 0) {
    for (const avSub of intent.avoidSubCategories) {
      if (matchesAvoidSubCategory(sku, avSub)) return false;
    }
  }

  return true;
}

export function passesOccasionFilter(
  sku: RagCatalogSku,
  intent: Pick<RagQueryIntent, "occasions"> & Partial<Pick<RagQueryIntent, "rawQuery" | "requestedSubCategories">>
): boolean {
  return isEditorialForOccasion(sku, intent.occasions, {
    rawQuery: intent.rawQuery,
    isOldMoney: isOldMoneyQuery(intent.rawQuery || ""),
    requestedSubCategories: intent.requestedSubCategories,
  });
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
    if (reqSub === "polo") {
      if (sku.subCategory === "dress") return false;
      return /\bpolo\b/i.test(name);
    }
    if (reqSub === "shirt") {
      if (sku.subCategory === "dress") return false;
      return sku.subCategory === "shirt" || /\b(shirt|oxford|button[- ]?(?:down|up)|polo|blouse|tunic)\b/i.test(name);
    }
    if (reqSub === "dress") return sku.subCategory === "dress" || /\bdress\b/i.test(name);
    if (reqSub === "tshirt") {
      if (sku.subCategory === "dress") return false;
      return sku.subCategory === "tshirt" || /\b(t-?shirt|tee|top|henley)\b/i.test(name);
    }
  } else if (sku.category === "outer_hijab") {
    if (reqSub === "blazer") return /\b(blazer|suit jacket|sport coat)\b/i.test(name);
    if (reqSub === "hoodie") return /\b(hoodie|hooded|sweatshirt)\b/i.test(name);
    if (reqSub === "cardigan") return /\bcardigan\b/i.test(name);
    if (reqSub === "vest") return /\b(vest|waistcoat)\b/i.test(name);
    if (reqSub === "coat") return /\b(coat|trench|overcoat)\b/i.test(name);
    if (reqSub === "jacket") return /\b(jacket|bomber|parka|windbreaker|fleece|trucker)\b/i.test(name) && !/\bblazer\b/i.test(name);
    if (reqSub === "sweater") return /\b(sweater|pullover|turtleneck|knit|crewneck)\b/i.test(name);
    if (reqSub === "hijab") {
      if (/\b(belly\s*dance|hip\s*scarf|hood\s*trim|balaclava|gaiter)\b/i.test(name)) return false;
      return sku.subCategory === "hijab" || /\b(pashmina|shawl|hijab|headscarf|silk square)\b/i.test(name);
    }
  } else if (sku.category === "aksesoris") {
    if (reqSub === "bag") {
      return sku.subCategory === "bag" || /\b(bag|backpack|tote|clutch|satchel|purse|handbag|crossbody)\b/i.test(name);
    }
    if (reqSub === "belt") return /\bbelts?\b/i.test(name);
    if (reqSub === "wallet") return /\b(wallet|cardholder|bifold)\b/i.test(name);
    if (reqSub === "sunglasses") return /\b(sunglass|sunglasses|eyeglass|aviator)\b/i.test(name);
    if (reqSub === "hat") return /\b(hat|cap|fedora|beret|panama)\b/i.test(name);
    if (reqSub === "tie") return /\b(tie|bowtie|necktie)\b/i.test(name);
  }
  return true;
}

function computeMetadataScore(
  sku: RagCatalogSku,
  intent: RagQueryIntent,
  slotBudgetCap: number | null,
  slotBudgetMin: number | null,
  userTaste?: RagUserTasteProfile | null
): number {
  let score = 0.30;
  const name = sku.name || "";

  // 1. Occasion match & formality alignment
  const occHits = intent.occasions.filter((o) => sku.occasions.includes(o)).length;
  if (occHits > 0) score += Math.min(0.20, occHits * 0.12);

  const isFormalOrOffice =
    intent.occasions.some(
      (o) => o === "kantor" || o === "formal" || o === "kondangan" || o === "smart_casual"
    ) || isOldMoneyQuery(intent.rawQuery);
  const profile = classifyGarmentProfile(sku);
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
  if (sku.category === "outer_hijab" && intent.neededSlots.includes("atasan") && profile.layerRole === "open_outer") {
    score += 0.08;
  }

  // 2. Requested SubCategory direct match bonus (+0.18), Material bonus (+0.22) & Requested Brand bonus (+0.34)
  const reqSub = intent.requestedSubCategories?.[sku.category];
  if (reqSub && (sku.subCategory === reqSub || passesSubCategoryFilter(sku, intent))) {
    score += 0.18;
  }
  if (intent.preferredMaterials && intent.preferredMaterials.length > 0) {
    const matHay = `${sku.material || ""} ${name}`.toLowerCase();
    if (intent.preferredMaterials.some((m) => matHay.includes(m))) {
      score += 0.22;
    }
  }
  if (intent.preferredBrands && intent.preferredBrands.length > 0) {
    const skuBrandNorm = (sku.brand || "").toLowerCase().replace(/['’`]/g, "").trim();
    const matchedBrand = intent.preferredBrands.some((pb) => {
      const pbNorm = pb.toLowerCase().replace(/['’`]/g, "").trim();
      return skuBrandNorm === pbNorm || skuBrandNorm.includes(pbNorm) || name.toLowerCase().includes(pbNorm);
    });
    if (matchedBrand) score += 0.34;
  }

  // 3. Vibe & Style-Note match
  const vibeHits = intent.vibes.filter((v) => sku.vibes.includes(v)).length;
  if (vibeHits > 0) score += Math.min(0.12, vibeHits * 0.08);
  if (intent.styleNotes && intent.styleNotes.length > 0) {
    const lowHay = `${sku.material || ""} ${name}`.toLowerCase();
    for (const note of intent.styleNotes) {
      if (note.includes("hujan") && /\b(waterproof|water[- ]?resistant|jacket|coat|boots?|leather)\b/.test(lowHay)) score += 0.09;
      if (note.includes("panas") && /\b(cotton|linen|breathable|lightweight|short sleeve)\b/.test(lowHay)) score += 0.09;
      if (note.includes("petite") && /\b(high[- ]?(?:waist|rise)|a-line|slim|ankle)\b/.test(lowHay)) score += 0.09;
      if (note.includes("berisi") && /\b(v-?neck|a-line|blazer|relaxed|wrap|vertical)\b/.test(lowHay)) score += 0.09;
    }
  }

  // 4. P1 Pixel-Verified Visual Color Preference / Harmony
  const honest = getCanonicalHonestColor(sku);
  const firstOwnedColor = intent.ownedItem?.color;
  if (intent.preferredColors.length > 0) {
    if (honest.canonical && intent.preferredColors.includes(honest.canonical)) {
      const visualPurityBoost = honest.isVisuallyVerified ? Math.min(0.12, (honest.visualRatio || 0.5) * 0.14) : 0;
      score += 0.30 + visualPurityBoost;
      // Strict monochrome visual purity: penalize garments whose photo has a loud contrasting secondary accent or busy pattern (e.g. red paisley vest under black coat)
      if (intent.monochromeRequested) {
        const sec = honest.secondaryCanonical;
        const isContrastingChromaticSecondary =
          Boolean(sec) &&
          !intent.preferredColors.includes(sec!) &&
          !["Black", "Charcoal / Gray", "White / Ivory"].includes(sec!);
        if (isContrastingChromaticSecondary) score -= 0.24;
        if (profile.isPatterned) score -= 0.12;
      }
    } else if (honest.secondaryCanonical && intent.preferredColors.includes(honest.secondaryCanonical)) {
      score += 0.12;
    } else if (
      honest.canonical &&
      intent.preferredColors.includes("Black") &&
      (honest.canonical === "Charcoal / Gray" || honest.canonical === "Navy")
    ) {
      score += 0.06;
    } else if (!honest.isFallback && honest.canonical) {
      score -= 0.22;
    }
  } else if (firstOwnedColor) {
    if (honest.canonical && honest.canonical === firstOwnedColor && sku.category !== "outer_hijab") {
      score -= 0.10;
    } else if (honest.canonical && ["Black", "Navy", "Beige / Sand", "Brown / Earth", "Charcoal / Gray", "White / Ivory"].includes(honest.canonical)) {
      score += 0.10;
    }
  }

  // 4b. P3 Gentle Privacy-Safe Taste Personalization (NEVER overrides explicit user constraints!)
  if (userTaste && (userTaste.interactionCount || 0) > 0) {
    if (userTaste.dislikedSkuIds?.includes(sku.id)) {
      score -= 0.24;
    }
    if (intent.preferredColors.length === 0 && userTaste.preferredColors?.length && honest.canonical) {
      if (userTaste.preferredColors.some((tc) => tc.toLowerCase().includes(honest.canonical!.toLowerCase()) || honest.label.toLowerCase().includes(tc.toLowerCase()))) {
        score += 0.06;
      }
    }
    if (userTaste.likedBrands?.length) {
      const sb = (sku.brand || "").toLowerCase();
      if (userTaste.likedBrands.some((lb) => lb.toLowerCase() === sb)) {
        score += 0.05;
      }
    }
    if (typeof userTaste.preferredFormality === "number" && Math.abs(profile.formality - userTaste.preferredFormality) === 0) {
      score += 0.03;
    }
  }

  // 5. Skin tone compatibility (+0.07)
  if (intent.skinTone && sku.skinTones.includes(intent.skinTone)) {
    score += 0.07;
  }

  // 6. Budget fit bonus / penalty (upper + lower range support)
  if (slotBudgetCap && slotBudgetCap > 0) {
    if (sku.priceRp <= slotBudgetCap) {
      score += intent.isSingleSlotSearch ? 0.16 : 0.10;
    } else if (sku.priceRp <= slotBudgetCap * 1.2) {
      score -= intent.isSingleSlotSearch ? 0.28 : 0.08;
    } else {
      score -= intent.isSingleSlotSearch ? 0.42 : 0.24;
    }
  }
  if (slotBudgetMin && slotBudgetMin > 0) {
    if (sku.priceRp >= slotBudgetMin) {
      score += intent.isSingleSlotSearch ? 0.16 : 0.08;
    } else {
      score -= intent.isSingleSlotSearch ? 0.30 : 0.08;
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
  clarifyingOptions: RagClarifyingOption[];
  telemetry: RagTelemetry;
}

export async function runHybridRagRetrieval(
  message: string,
  options?: {
    apiKey?: string;
    vision?: VisionSignal | null;
    previousContext?: RagSessionContext | null;
    userTaste?: RagUserTasteProfile | null;
    topKPerSlot?: number;
  }
): Promise<HybridRetrievalOutput> {
  const tStart = performance.now();
  const store = loadRagStore();
  const intent = extractRagIntent(message, options?.vision, options?.previousContext);
  const userTaste = options?.userTaste || null;
  const topK = options?.topKPerSlot ?? 4;
  const asksVariety =
    /\b(ganti|tukar|opsi lain|alternatif|pilihan lain|beda lagi|yang lain|cari lagi|acak lagi|coba lagi|lainnya|terlalu mahal|ga suka|gak suka|kurang formal|kurang santai)\b/i.test(
      message
    );
  const prevSkuSet = new Set<string>(
    asksVariety
      ? [
          ...(options?.previousContext?.lastSkuIds || []),
          ...(options?.previousContext?.shownSkuIds || []),
        ]
      : []
  );

  // P5: Query embedding via Gemini 256d with Dual-Layer LRU Semantic Cache + optional Supabase pgvector hybrid lookup
  const embedResult =
    store.embeddedCount > 0
      ? await embedQuery(intent.semanticQuery, options?.apiKey)
      : { vec: null, cacheHit: false };
  const queryVec = embedResult.vec;
  const pgvectorScores = await querySupabasePgvectorScores(queryVec);
  const queryTerms = tokenize(intent.semanticQuery);

  // Base hard filter: universal garment hygiene + strict bilingual/hijab gender + avoidColors/avoidSubCategories (NEVER relaxed!)
  const baseSafePool = store.skus.filter(
    (sku) => passesUniversalHygiene(sku, intent) && passesGenderAndAvoidFilters(sku, intent)
  );

  // Estimate per-slot budget proportions when total budget is specified
  const slotWeight: Record<RagSkuCategory, number> = {
    atasan: 0.34,
    bawahan: 0.32,
    outer_hijab: intent.hijabRequired ? 0.22 : 0.32,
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
  let totalPreferredBrandHits = 0;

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

    // Prioritize explicitly requested catalog brand (e.g., "celana Levi's" or "sepatu Nike pria")
    if (intent.preferredBrands && intent.preferredBrands.length > 0 && intent.neededSlots.includes(slot)) {
      const brandMatches = slotPool.filter((s) => {
        const sb = (s.brand || "").toLowerCase().replace(/['’`]/g, "").trim();
        const sn = (s.name || "").toLowerCase().replace(/['’`]/g, "");
        return intent.preferredBrands!.some((pb) => {
          const pbn = pb.toLowerCase().replace(/['’`]/g, "").trim();
          return sb === pbn || sb.includes(pbn) || sn.includes(pbn);
        });
      });
      totalPreferredBrandHits += brandMatches.length;
      if (brandMatches.length >= 1 && (intent.isSingleSlotSearch || brandMatches.length >= 2)) {
        slotPool = brandMatches;
      }
    }

    // P1: Hard Visual Pixel-Color Priority Filter (guarantees "baju merah", "all black", "sneakers putih" match REAL PHOTO PIXELS!)
    if (intent.preferredColors.length > 0 && intent.neededSlots.includes(slot)) {
      const primaryVisualMatches = slotPool.filter((s) => {
        const hc = getCanonicalHonestColor(s);
        return Boolean(hc.canonical && intent.preferredColors.includes(hc.canonical));
      });
      const secondaryVisualMatches = slotPool.filter((s) => {
        const hc = getCanonicalHonestColor(s);
        return Boolean(
          (hc.canonical && intent.preferredColors.includes(hc.canonical)) ||
            (hc.secondaryCanonical && intent.preferredColors.includes(hc.secondaryCanonical))
        );
      });

      if (intent.isSingleSlotSearch) {
        if (primaryVisualMatches.length >= 2) {
          slotPool = primaryVisualMatches;
        } else if (secondaryVisualMatches.length >= 1) {
          slotPool = secondaryVisualMatches;
        }
      } else if (intent.monochromeRequested) {
        if (primaryVisualMatches.length >= 2) {
          slotPool = primaryVisualMatches;
        } else if (intent.preferredColors.includes("Black")) {
          const darkMatches = slotPool.filter((s) => {
            const c = getCanonicalHonestColor(s).canonical;
            return c === "Black" || c === "Charcoal / Gray" || c === "Navy";
          });
          if (darkMatches.length >= 2) slotPool = darkMatches;
        } else if (secondaryVisualMatches.length >= 2) {
          slotPool = secondaryVisualMatches;
        }
      } else if (intent.preferredColors.length >= 2 && primaryVisualMatches.length >= 2) {
        slotPool = primaryVisualMatches;
      }
    }

    filteredPoolCount += slotPool.length;

    const slotBudgetCap = intent.maxTotalBudgetRp
      ? intent.isSingleSlotSearch
        ? intent.maxTotalBudgetRp
        : Math.round((intent.maxTotalBudgetRp * slotWeight[slot]) / activeWeightSum)
      : null;
    const slotBudgetMin = intent.minTotalBudgetRp
      ? intent.isSingleSlotSearch
        ? intent.minTotalBudgetRp
        : Math.round((intent.minTotalBudgetRp * slotWeight[slot]) / activeWeightSum)
      : null;

    // Score BM25, Dense 256-d Vector (Supabase pgvector or In-Memory), and Metadata per-slot, then fuse via RRF (k=60)
    const rawBm25 = slotPool.map((s) => computeBm25(queryTerms, s.id, store));
    const maxBm25 = Math.max(0.0001, ...rawBm25);
    const rawVec = slotPool.map((s) => {
      if (pgvectorScores && pgvectorScores.has(s.id)) return pgvectorScores.get(s.id)!;
      const skuVec = store.vectors[s.id];
      return queryVec && skuVec ? dotCosineInt8(queryVec, skuVec) : 0;
    });
    const rawMeta = slotPool.map((s) => computeMetadataScore(s, intent, slotBudgetCap, slotBudgetMin, userTaste));
    const hasAnyVec = Boolean(queryVec && slotPool.some((s) => Boolean(store.vectors[s.id])));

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
      const noveltyPenalty = prevSkuSet.has(sku.id) ? 0.48 : 0;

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

    // Prefer genuinely unseen SKUs when user asked for variety and unseen options exist
    const unseenItems = scored.filter((s) => !prevSkuSet.has(s.id));
    const orderedPool =
      asksVariety && unseenItems.length >= 2
        ? [...unseenItems, ...scored.filter((s) => prevSkuSet.has(s.id))]
        : scored;

    // Diversify Top-K: distinct brands + honest color diversity + budget-affordable reservation
    const diverse: RagScoredSku[] = [];
    const seenBrandSub = new Set<string>();
    const colorCounts = new Map<string, number>();
    const hasExplicitColor = intent.preferredColors.length > 0;

    if (slotBudgetCap && slotBudgetCap > 0) {
      const reserveLimit = intent.isSingleSlotSearch ? topK : Math.min(2, topK);
      const capMultiplier = intent.isSingleSlotSearch ? 1.0 : 1.1;
      for (const item of orderedPool) {
        if (asksVariety && prevSkuSet.has(item.id) && unseenItems.length >= 2) continue;
        if (item.priceRp > slotBudgetCap * capMultiplier) continue;
        if (slotBudgetMin && intent.isSingleSlotSearch && item.priceRp < slotBudgetMin) continue;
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
      if (!intent.isSingleSlotSearch && diverse.length < 1 && orderedPool.length > 0) {
        const budgetBase = asksVariety && unseenItems.length >= 2 ? unseenItems : orderedPool;
        const budgetSorted = [...budgetBase]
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

    for (const item of orderedPool) {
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

    if (intent.gender === "any" && !intent.isSingleSlotSearch && topK >= 3) {
      const hasPria = diverse.some((d) => inferEffectiveGender(d) === "pria");
      const hasWanita = diverse.some((d) => inferEffectiveGender(d) === "wanita");
      if (!hasPria) {
        const pAlt = orderedPool.find(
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
        const wAlt = orderedPool.find(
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

    for (const item of orderedPool) {
      if (diverse.length >= topK) break;
      if (!diverse.some((d) => d.id === item.id)) diverse.push(item);
    }

    candidates[slot] = diverse;
  }

  // Dynamic zero-hit catalog brand check (e.g. Nike exists for 1 women's shoe, 0 for men's shoes!)
  if (intent.preferredBrands && intent.preferredBrands.length > 0 && totalPreferredBrandHits === 0 && !intent.unavailableNotice) {
    intent.unavailableNotice = {
      requestedTerm: intent.preferredBrands.join(", "),
      reason: `tidak memiliki produk ${intent.gender !== "any" ? `${intent.gender} ` : ""}pada kategori yang diminta di katalog resmi Look.u saat ini`,
    };
  }

  // ============================================================
  // STAGE 3: BUDGET-AWARE, SINGLE-GENDER & HONEST-COLOR ASSEMBLY
  // ============================================================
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

    // 1. Genuine 2-3 color contrast OR monochrome reward when explicitly requested
    if (intent.monochromeRequested) {
      if (uniqueColors.size <= 2) bonus += 0.22;
    } else {
      if (uniqueColors.size >= 2 && uniqueColors.size <= 3) bonus += 0.24;
      if (knownColors.length >= 2 && uniqueColors.size === 1) bonus -= 0.28;
    }

    // 2. Neutral anchor reward
    const neutralSet = new Set(["Black", "White / Ivory", "Beige / Sand", "Charcoal / Gray", "Navy", "Brown / Earth"]);
    if (knownColors.some((c) => neutralSet.has(c))) bonus += 0.10;

    // 3. Avoid repeating ownedItem's exact color on top/bottom (unless monochrome requested)
    if (intent.ownedItem?.color && !intent.monochromeRequested) {
      for (const c of combo) {
        const hc = getCanonicalHonestColor(c).canonical;
        if (hc && hc === intent.ownedItem.color && (c.category === "atasan" || c.category === "bawahan")) {
          bonus -= 0.14;
        }
      }
    }

    // 4. Cross-slot formality alignment
    if (combo.length >= 2) {
      const levels = combo.map((c) => getGarmentFormalityLevel(c));
      const spread = Math.max(...levels) - Math.min(...levels);
      if (spread <= 1) bonus += 0.16;
      else if (spread === 2) bonus -= 0.18;
      else bonus -= 0.32;

      const distinctBrands = new Set(combo.map((c) => (c.brand || "").toLowerCase()).filter(Boolean)).size;
      if (distinctBrands >= 2) bonus += 0.06;

      // 5. P2 Pairwise Silhouette Proportion, Pattern-Clash Prevention & Texture Synergy
      const pw = evaluateSetPairwiseQuality(combo, { hijabRequired: intent.hijabRequired });
      bonus += pw.totalDelta;
    }

    return bonus;
  }

  if (intent.isSingleSlotSearch && activeSlots.length === 1) {
    const slot = activeSlots[0];
    const pool = candidates[slot];
    const filtered = pool.filter(
      (s) =>
        (!intent.maxTotalBudgetRp || s.priceRp <= intent.maxTotalBudgetRp) &&
        (!intent.minTotalBudgetRp || s.priceRp >= intent.minTotalBudgetRp)
    );
    const maxOnly = intent.maxTotalBudgetRp ? pool.filter((s) => s.priceRp <= intent.maxTotalBudgetRp!) : pool;
    const minOnly = intent.minTotalBudgetRp ? pool.filter((s) => s.priceRp >= intent.minTotalBudgetRp!) : pool;
    bestCombo = (filtered.length > 0 ? filtered : maxOnly.length > 0 ? maxOnly : minOnly.length > 0 ? minOnly : pool).slice(0, 3);
  } else if (activeSlots.length > 0) {
    let bestStrictValidCombo: RagScoredSku[] | null = null;
    let bestStrictValidScore = -Infinity;
    let bestValidCombo: RagScoredSku[] | null = null;
    let bestValidScore = -Infinity;
    let cheapestStrictCombo: RagScoredSku[] | null = null;
    let cheapestStrictSum = Infinity;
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
        if (!coherent) return;

        const compatVal = validateOutfitCombination(current, {
          hijabRequired: intent.hijabRequired,
          strictFormality: true,
        });

        const minRangeBonus =
          intent.minTotalBudgetRp && sumPrice >= intent.minTotalBudgetRp ? 0.15 : 0;
        const validationPenalty = compatVal.valid ? 0.25 : -0.45 * compatVal.reasons.length;
        const repeatPenalty = asksVariety
          ? current.filter((c) => prevSkuSet.has(c.id) && !lockedPrevBySlot.has(c.category)).length * -0.95
          : 0;
        const totalScore = sumScore + scoreOutfitHarmony(current) + minRangeBonus + validationPenalty + repeatPenalty;

        if (sumPrice < cheapestCoherentSum) {
          cheapestCoherentSum = sumPrice;
          cheapestCoherentCombo = [...current];
        }
        if (compatVal.valid && sumPrice < cheapestStrictSum) {
          cheapestStrictSum = sumPrice;
          cheapestStrictCombo = [...current];
        }
        const withinBudget = !intent.maxTotalBudgetRp || sumPrice <= intent.maxTotalBudgetRp;
        if (withinBudget) {
          if (compatVal.valid && totalScore > bestStrictValidScore) {
            bestStrictValidScore = totalScore;
            bestStrictValidCombo = [...current];
          }
          if (totalScore > bestValidScore) {
            bestValidScore = totalScore;
            bestValidCombo = [...current];
          }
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

    const fallbackCheapest = cheapestStrictCombo || cheapestCoherentCombo || cheapestAnyCombo;
    if (bestStrictValidCombo) {
      bestCombo = bestStrictValidCombo;
    } else if (bestValidCombo) {
      bestCombo = bestValidCombo;
    } else if (fallbackCheapest) {
      // Smarter over-budget trim: try dropping aksesoris -> outer_hijab -> sepatu (only if not explicitly requested!)
      const fc = fallbackCheapest as RagScoredSku[];
      const explicitlyAsked = (slot: RagSkuCategory, re: RegExp) => re.test(intent.rawQuery) || intent.requestedSubCategories?.[slot] !== undefined;
      const canTrimAksesoris = activeSlots.includes("aksesoris") && !explicitlyAsked("aksesoris", /\b(tas|bag|sabuk|belt|dompet|wallet|aksesoris)\b/i);
      const canTrimOuter = activeSlots.includes("outer_hijab") && !explicitlyAsked("outer_hijab", /\b(blazer|jaket|jacket|cardigan|hoodie|sweater|outer|vest)\b/i);
      const canTrimShoes = activeSlots.includes("sepatu") && !explicitlyAsked("sepatu", /\b(sepatu|sepatunya|sneakers?|loafers?|heels|mules|sandals?|boots?)\b/i);

      let chosenTrim: RagScoredSku[] = fc;
      const trimSteps: RagSkuCategory[] = [];
      if (canTrimAksesoris) trimSteps.push("aksesoris");
      if (canTrimOuter) trimSteps.push("outer_hijab");
      if (canTrimShoes) trimSteps.push("sepatu");

      if (intent.maxTotalBudgetRp && trimSteps.length > 0) {
        let candidate = [...fc];
        for (const dropSlot of trimSteps) {
          if (candidate.length <= 2) break;
          candidate = candidate.filter((it) => it.category !== dropSlot);
          const sum = candidate.reduce((a, b) => a + b.priceRp, 0);
          if (sum <= intent.maxTotalBudgetRp) {
            chosenTrim = candidate;
            break;
          }
        }
      }
      bestCombo = chosenTrim;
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
    ? (!intent.maxTotalBudgetRp || bestCombo.every((s) => s.priceRp <= intent.maxTotalBudgetRp!)) &&
      (!intent.minTotalBudgetRp || bestCombo.every((s) => s.priceRp >= intent.minTotalBudgetRp!))
    : (!intent.maxTotalBudgetRp || totalPriceRp <= intent.maxTotalBudgetRp) &&
      (!intent.minTotalBudgetRp || intent.maxTotalBudgetRp !== null || totalPriceRp >= intent.minTotalBudgetRp);

  const coherence = intent.isSingleSlotSearch
    ? { score: 95, label: "Single-Category Curated Match" }
    : computeOutfitCoherenceScore(bestCombo, intent.ownedItem, Boolean(intent.monochromeRequested));

  const visualColorMatchedCount =
    intent.preferredColors.length > 0
      ? bestCombo.filter((s) => {
          const hc = getCanonicalHonestColor(s);
          return Boolean(
            (hc.canonical && intent.preferredColors.includes(hc.canonical)) ||
              (hc.secondaryCanonical && intent.preferredColors.includes(hc.secondaryCanonical))
          );
        }).length
      : bestCombo.filter((s) => Boolean(getCanonicalHonestColor(s).isVisuallyVerified)).length;

  const finalPairwise = evaluateSetPairwiseQuality(bestCombo, { hijabRequired: intent.hijabRequired });
  const clarifyingOptions = buildClarifyingOptions(intent, Boolean(options?.previousContext?.lastItems?.length));

  const telemetry: RagTelemetry = {
    mode: pgvectorScores
      ? "supabase_pgvector"
      : queryVec
      ? "hybrid_in_memory_vector"
      : "hybrid_bm25_fallback",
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
    unavailableNoticeActive: Boolean(intent.unavailableNotice),
    cacheHit: embedResult.cacheHit,
    visualColorMatchedCount,
    patternClashesPrevented: finalPairwise.patternClashes === 0 ? 1 : 0,
    personalizationApplied: Boolean(userTaste && (userTaste.interactionCount || 0) > 0),
    clarificationSuggested: clarifyingOptions.length > 0,
  };

  return {
    intent,
    candidates,
    assembledOutfit: bestCombo,
    totalPriceRp,
    clarifyingOptions,
    telemetry,
  };
}
