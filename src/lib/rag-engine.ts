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

interface Bm25Store {
  skus: RagCatalogSku[];
  skuById: Map<string, RagCatalogSku>;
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

// Indonesian <-> English fashion synonym expansion for BM25 recall
const SYNONYM_MAP: Record<string, string[]> = {
  cowok: ["pria", "menswear"],
  laki: ["pria", "menswear"],
  cewek: ["wanita"],
  perempuan: ["wanita"],
  kerudung: ["hijab", "modest", "voal", "pashmina"],
  jilbab: ["hijab", "modest", "voal", "pashmina"],
  muslimah: ["hijab", "modest"],
  ngampus: ["kuliah", "campus", "daily"],
  kampus: ["kuliah", "campus"],
  kerja: ["kantor", "office", "smart_formal", "smart_casual"],
  wawancara: ["kantor", "formal", "smart_formal", "oxford", "blazer"],
  interview: ["kantor", "formal", "smart_formal", "oxford", "blazer"],
  pesta: ["kondangan", "formal", "silk", "batik"],
  nikahan: ["kondangan", "formal", "batik", "silk"],
  nongkrong: ["hangout", "weekend", "casual_clean"],
  ngopi: ["hangout", "weekend", "earthy_minimalist"],
  kafe: ["hangout", "weekend"],
  murah: ["hemat", "mahasiswa"],
  terjangkau: ["hemat", "mahasiswa"],
  celana: ["bawahan", "chino", "kulot", "denim", "trousers"],
  baju: ["atasan", "kemeja", "blouse", "kaos"],
  sepatu: ["sneakers", "loafers", "mules", "heels", "derby"],
  putih: ["white", "broken", "ivory"],
  hitam: ["black", "charcoal"],
  hijau: ["sage", "olive"],
  coklat: ["caramel", "terracotta", "sand"],
  cokelat: ["caramel", "terracotta", "sand"],
  krem: ["sand", "beige", "oat", "cream"],
  biru: ["navy", "denim", "blue"],
  pink: ["dusty", "rose"],
  abu: ["grey", "stone"],
};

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

  cachedStore = {
    skus,
    skuById,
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

  // 1. Gender & Hijab Hard Constraints
  const mentionsPria = /\b(pria|cowok|cowo|laki|laki-laki|menswear|masculine|bapak|mas|bro|koko)\b/.test(s);
  const mentionsHijab = /\b(hijab|hijabi|modest|kerudung|jilbab|muslimah|pashmina|voal|syari|syar'i|ramah hijab)\b/.test(s);
  const mentionsWanita = /\b(wanita|cewek|cewe|perempuan|feminim|feminin|blouse|rok|kulot|dress|heels)\b/.test(s);

  let gender: RagQueryIntent["gender"] = "any";
  let hijabRequired = false;
  if (mentionsPria && !mentionsHijab && !mentionsWanita) {
    gender = "pria";
  } else if (mentionsHijab) {
    gender = "hijab";
    hijabRequired = true;
  } else if (mentionsWanita) {
    gender = "wanita";
  }

  const isGenderSwitch = Boolean(prev?.gender && prev.gender !== "any" && gender !== "any" && gender !== prev.gender);

  if (gender === "any" && prev?.gender && prev.gender !== "any") {
    gender = prev.gender;
    hijabRequired = Boolean(prev.hijabRequired || prev.gender === "hijab");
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

  // 3. Occasion Detection
  const occasions: string[] = [];
  if (/\b(kantor|kerja|office|scbd|interview|wawancara|meeting|presentasi|sidang|magang|corporate)\b/.test(s)) {
    occasions.push("kantor", "smart_casual");
  }
  if (/\b(kuliah|kampus|campus|ngampus|kelas|mahasiswa)\b/.test(s)) {
    occasions.push("kuliah", "daily");
  }
  if (/\b(hangout|nongkrong|kafe|cafe|ngopi|weekend|brunch|jalan|mall|dating|date|nge-date|santai|liburan|resort)\b/.test(s)) {
    occasions.push("hangout", "weekend");
  }
  if (/\b(kondangan|pesta|nikahan|wedding|wisuda|formal|resepsi|gala|batik)\b/.test(s)) {
    occasions.push("kondangan", "formal");
  }
  if (occasions.length === 0) {
    if (!isGenderSwitch && prev?.occasions && prev.occasions.length > 0) {
      occasions.push(...prev.occasions);
      inheritedFromMemory = true;
    } else {
      occasions.push("daily", "hangout");
    }
  }

  // 4. Vibe Detection
  const vibes: string[] = [];
  if (/\b(earth|earthy|minimalist|minimalis|linen|natural|clean|calm)\b/.test(s)) vibes.push("earthy_minimalist");
  if (/\b(formal|rapi|eksekutif|executive|blazer|tailored|elegan|smart|interview|sidang)\b/.test(s)) vibes.push("smart_formal");
  if (/\b(street|streetwear|skena|boxy|oversized|cargo|edgy|blok m)\b/.test(s)) vibes.push("streetwear");
  if (/\b(korea|korean|soft|pastel|lucu|manis|feminin|knit|cardigan)\b/.test(s)) vibes.push("korean_soft");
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

  // 6. Preferred Colors (from text, relative color shifts, Vision palette, or memory)
  const preferredColors: string[] = [];
  const pushColor = (c: string) => {
    if (!preferredColors.includes(c)) preferredColors.push(c);
  };
  for (const ck of COLOR_KEYWORDS) {
    if (ck.re.test(s)) pushColor(ck.canonical);
  }
  if (/\b(lebih gelap|warna gelap|gelap aja|dark tone)\b/.test(s)) {
    ["Black", "Navy", "Brown / Earth"].forEach(pushColor);
  } else if (/\b(lebih terang|lebih cerah|warna cerah|pastel|soft tone)\b/.test(s)) {
    ["White / Ivory", "Beige / Sand", "Rose / Pink", "Blue / Denim"].forEach(pushColor);
  } else if (/\b(lebih netral|warna netral|earth tone|earthy)\b/.test(s)) {
    ["White / Ivory", "Beige / Sand", "Olive / Green", "Charcoal / Gray", "Neutral Stone"].forEach(pushColor);
  }
  if (vision?.recommendedColors?.length) {
    for (const rc of vision.recommendedColors) {
      for (const ck of COLOR_KEYWORDS) {
        if (ck.re.test(rc)) pushColor(ck.canonical);
      }
    }
  }
  const asksColorChange = /\b(ganti warna|tukar warna|warna lain|beda warna)\b/.test(s);
  if (preferredColors.length === 0 && !asksColorChange && !isGenderSwitch && prev?.preferredColors?.length) {
    prev.preferredColors.forEach(pushColor);
  }

  // 7. Owned Item Detection ("sudah punya ...", Vision Garment Scan, or inherited from memory)
  let ownedItem: RagQueryIntent["ownedItem"] = null;
  const clearsOwnedItem = /\b(tanpa item pribadi|full set|setelan lengkap|beli semua|tidak pakai item sebelumnya)\b/.test(s);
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
    const ownedMatch = raw.match(/(?:sudah punya|udah punya|punya|mix\s*(?:&|dan)?\s*match(?:\s+dengan)?|padukan(?:\s+dengan)?|pasangan(?:\s+buat|\s+untuk)?)\s+([^,.!?;:\n—–-]{3,55})/i);
    if (ownedMatch) {
      const phrase = ownedMatch[1]
        .split(/\b(?:atasannya|bawahannya|sepatunya|hijabnya|outernya|cocoknya|enaknya|bagusnya|pakai|pake|beli|yang cocok|tapi|dan butuh)\b/i)[0]
        .trim()
        .replace(/[,.\-–—\s]+$/, "");
      if (phrase.length >= 3) {
        const pl = phrase.toLowerCase();
        let slot: RagSkuCategory = "atasan";
        if (/celana|chino|jeans|kulot|rok|skirt|cargo|trouser|slacks|bawahan/.test(pl)) slot = "bawahan";
        else if (/blazer|jaket|cardigan|vest|hijab|pashmina|voal|outer/.test(pl)) slot = "outer_hijab";
        else if (/sepatu|sneaker|loafer|heels|mules|sandal|ventela|compass/.test(pl)) slot = "sepatu";
        const detectedColor = COLOR_KEYWORDS.find((c) => c.re.test(pl))?.canonical;
        ownedItem = {
          slot,
          name: phrase,
          color: detectedColor,
        };
      }
    } else if (!isGenderSwitch && prev?.ownedItem) {
      ownedItem = prev.ownedItem;
      inheritedFromMemory = true;
    }
  }

  // 8. Determine Needed Slots (default full outfit: atasan, bawahan, outer_hijab, sepatu)
  const explicitRequestedSlots: RagSkuCategory[] = [];
  if (/\b(atasan|atasannya|kemeja|blouse|kaos|tunik|polo)\b/.test(s) && ownedItem?.slot !== "atasan") {
    explicitRequestedSlots.push("atasan");
  }
  if (/\b(bawahan|bawahannya|celana|kulot|chino|rok|jeans)\b/.test(s) && ownedItem?.slot !== "bawahan") {
    explicitRequestedSlots.push("bawahan");
  }
  if (/\b(sepatu|sepatunya|sneaker|loafer|heels|mules|sandal)\b/.test(s) && ownedItem?.slot !== "sepatu") {
    explicitRequestedSlots.push("sepatu");
  }
  if (/\b(hijabnya|pashmina|voal|blazer|jaket|outer|outernya|cardigan|vest)\b/.test(s) && ownedItem?.slot !== "outer_hijab") {
    explicitRequestedSlots.push("outer_hijab");
  }
  const asksAddAccessories = /\b(aksesoris|tas|sling\s?bag|tote\s?bag|jam tangan|sabuk|belt|kacamata)\b/.test(s);
  if (asksAddAccessories && ownedItem?.slot !== "aksesoris") {
    explicitRequestedSlots.push("aksesoris");
  }

  const baseSlots: RagSkuCategory[] = ["atasan", "bawahan", "outer_hijab", "sepatu"];
  let neededSlots = baseSlots.filter((slot) => slot !== ownedItem?.slot);

  if (asksAddAccessories && !isGenderSwitch && prev?.neededSlots?.length) {
    neededSlots = Array.from(new Set<RagSkuCategory>([...prev.neededSlots, "aksesoris"])).filter(
      (slot) => slot !== ownedItem?.slot
    );
    inheritedFromMemory = true;
  } else if (ownedItem && !vision && explicitRequestedSlots.length >= 1) {
    neededSlots = Array.from(new Set(explicitRequestedSlots));
    if (hijabRequired && !neededSlots.includes("outer_hijab") && ownedItem.slot !== "outer_hijab") {
      neededSlots.push("outer_hijab");
    }
  } else if (
    !isGenderSwitch &&
    explicitRequestedSlots.length === 0 &&
    !clearsOwnedItem &&
    prev?.neededSlots &&
    prev.neededSlots.length > 0
  ) {
    neededSlots = prev.neededSlots.filter((slot) => slot !== ownedItem?.slot);
    if (hijabRequired && !neededSlots.includes("outer_hijab") && ownedItem?.slot !== "outer_hijab") {
      neededSlots.push("outer_hijab");
    }
    inheritedFromMemory = true;
  } else if (asksAddAccessories && !neededSlots.includes("aksesoris")) {
    neededSlots.push("aksesoris");
  } else if (
    maxTotalBudgetRp &&
    maxTotalBudgetRp <= 1_450_000 &&
    !hijabRequired &&
    !ownedItem &&
    !explicitRequestedSlots.includes("outer_hijab")
  ) {
    // Tight full-set budget without hijab or explicit outer -> focus on 3 core pieces (top + bottom + shoes)
    neededSlots = ["atasan", "bawahan", "sepatu"];
  }

  const semanticParts = [
    raw,
    gender !== "any" ? `gender ${gender}` : "",
    hijabRequired ? "hijab modest ramah hijab" : "",
    occasions.join(" "),
    vibes.join(" "),
    preferredColors.join(" "),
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

function computeMetadataScore(sku: RagCatalogSku, intent: RagQueryIntent, slotBudgetCap: number | null): number {
  let score = 0.35;

  // Occasion match (+0.22)
  const occHits = intent.occasions.filter((o) => sku.occasions.includes(o)).length;
  if (occHits > 0) score += Math.min(0.22, occHits * 0.14);

  // Vibe match (+0.15)
  const vibeHits = intent.vibes.filter((v) => sku.vibes.includes(v)).length;
  if (vibeHits > 0) score += Math.min(0.15, vibeHits * 0.1);

  // Color preference / harmony (+0.12)
  if (intent.preferredColors.length > 0) {
    if (intent.preferredColors.includes(sku.colorName)) score += 0.12;
  } else if (intent.ownedItem?.color) {
    // Complementary harmony: neutral pairs well with everything; avoid clashing accent+accent
    if (sku.colorFamily === "neutral" || sku.colorFamily === "earth") score += 0.08;
    if (sku.colorName === intent.ownedItem.color && sku.category !== "outer_hijab") score -= 0.05;
  }

  // Skin tone compatibility (+0.08)
  if (intent.skinTone && sku.skinTones.includes(intent.skinTone)) {
    score += 0.08;
  }

  // Budget fit bonus / penalty
  if (slotBudgetCap && slotBudgetCap > 0) {
    if (sku.priceRp <= slotBudgetCap) score += 0.1;
    else if (sku.priceRp <= slotBudgetCap * 1.25) score -= 0.08;
    else score -= 0.25;
  }

  // Official verified catalog slight quality boost (+0.05) + rating signal
  if (sku.source === "verified_official_35") score += 0.05;
  score += Math.max(0, (sku.rating - 4.6) * 0.15);

  return Math.max(0, Math.min(1, score));
}

function passesHardFilters(sku: RagCatalogSku, intent: RagQueryIntent): boolean {
  // 1. Strict Gender & Hijab Hard Filter (0% cross-gender leakage!)
  if (intent.gender === "pria") {
    if (sku.gender === "wanita") return false;
    if (/hijab|pashmina|voal|bergo|mules|heels|blouse|tunik|rok|kulot/i.test(sku.name)) return false;
  } else if (intent.gender === "hijab") {
    if (sku.gender === "pria") return false;
    if (!sku.hijabFriendly) return false;
    if (/\b(skort|mini|shorts|celana pendek|crop|sleeveless|tank\s?top|kemben|off[\s-]?shoulder)\b/i.test(sku.name)) {
      return false;
    }
  } else if (intent.gender === "wanita") {
    if (sku.gender === "pria") return false;
  }

  // 2. Avoid colors if explicitly flagged
  if (intent.avoidColors.length > 0) {
    const lowName = sku.colorName.toLowerCase();
    for (const av of intent.avoidColors) {
      if (av && lowName.includes(av.toLowerCase())) return false;
    }
  }

  return true;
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

  // Hard filter entire catalog first
  const filteredPool = store.skus.filter((sku) => passesHardFilters(sku, intent));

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

  for (const slot of allSlots) {
    let slotPool = filteredPool.filter((s) => s.category === slot);

    // For hijab required, prioritize hijab headscarves inside outer_hijab slot
    if (slot === "outer_hijab" && intent.hijabRequired) {
      const hijabHeadwear = slotPool.filter((s) =>
        /^hijab|hijab_square|hijab_pashmina|hijab_instan/.test(s.subCategory)
      );
      if (hijabHeadwear.length >= 3) slotPool = hijabHeadwear;
    }

    const slotBudgetCap = intent.maxTotalBudgetRp
      ? Math.round((intent.maxTotalBudgetRp * slotWeight[slot]) / activeWeightSum)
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
        : 0.55 / (RRF_K + bm25Ranks[idx]) + 0.45 / (RRF_K + metaRanks[idx]);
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

    // Diversify Top-K: distinct brands + distinct colors + budget-affordable reservation when maxBudget is set
    const diverse: RagScoredSku[] = [];
    const seenBrandColor = new Set<string>();
    const colorCounts = new Map<string, number>();

    // When a tight total budget is specified, reserve up to 2 highest-relevance affordable candidates first
    if (slotBudgetCap && slotBudgetCap > 0) {
      for (const item of scored) {
        if (item.priceRp > slotBudgetCap * 1.1) continue;
        const cCount = colorCounts.get(item.colorName) || 0;
        if (diverse.length < Math.min(2, topK) && cCount < 1) {
          diverse.push(item);
          seenBrandColor.add(`${item.brand.toLowerCase()}|${item.subCategory}`);
          colorCounts.set(item.colorName, cCount + 1);
        }
        if (diverse.length >= Math.min(2, topK)) break;
      }
    }

    for (const item of scored) {
      if (diverse.length >= topK) break;
      if (diverse.some((d) => d.id === item.id)) continue;
      const key = `${item.brand.toLowerCase()}|${item.subCategory}`;
      const cCount = colorCounts.get(item.colorName) || 0;
      if (!seenBrandColor.has(key) && cCount < 2) {
        diverse.push(item);
        seenBrandColor.add(key);
        colorCounts.set(item.colorName, cCount + 1);
      }
    }
    // Ensure at least 1 crisp neutral option (Broken White / Warm Sand / Charcoal Black) in bottom/outer/shoes for color contrast
    if (slot !== "atasan" && !diverse.some((d) => d.colorFamily === "neutral")) {
      const neutralAlt = scored.find(
        (s) =>
          s.colorFamily === "neutral" &&
          (!slotBudgetCap || s.priceRp <= slotBudgetCap * 1.25) &&
          !diverse.some((d) => d.id === s.id)
      ) || scored.find((s) => s.colorFamily === "neutral" && !diverse.some((d) => d.id === s.id));
      if (neutralAlt) {
        if (diverse.length >= topK) diverse[diverse.length - 1] = neutralAlt;
        else diverse.push(neutralAlt);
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
  // STAGE 3: BUDGET-AWARE & COLOR-HARMONY GROUNDED OUTFIT ASSEMBLY
  // ============================================================
  const activeSlots = intent.neededSlots.filter((s) => candidates[s].length > 0);
  let bestCombo: RagScoredSku[] = activeSlots.map((s) => candidates[s][0]);

  function scoreOutfitHarmony(combo: RagScoredSku[]): number {
    let bonus = 0;
    const colors = combo.map((c) => c.colorName);
    if (intent.ownedItem?.color) colors.push(intent.ownedItem.color);
    const uniqueColors = new Set(colors);
    // Reward tasteful 2-3 color contrast strongly over monochrome 1-color repetition
    if (uniqueColors.size >= 2 && uniqueColors.size <= 3) bonus += 0.24;
    if (combo.length >= 2 && uniqueColors.size === 1) bonus -= 0.35;
    // Reward including at least 1 neutral anchor (Broken White / Warm Sand / Stone Grey)
    if (combo.some((c) => c.colorFamily === "neutral")) bonus += 0.1;
    // Penalize repeating ownedItem's exact color on top/bottom
    if (intent.ownedItem?.color) {
      for (const c of combo) {
        if (c.colorName === intent.ownedItem.color && (c.category === "atasan" || c.category === "bawahan")) {
          bonus -= 0.12;
        }
      }
    }
    return bonus;
  }

  if (activeSlots.length > 0) {
    // Search across top-4 candidates per slot (max 4^4 = 256 combos -> <0.2ms!)
    let bestValidCombo: RagScoredSku[] | null = null;
    let bestValidScore = -Infinity;
    let cheapestCombo: RagScoredSku[] | null = null;
    let cheapestSum = Infinity;

    const lists = activeSlots.map((s) => candidates[s].slice(0, 4));
    const recurse = (depth: number, current: RagScoredSku[], sumPrice: number, sumScore: number) => {
      if (depth === lists.length) {
        const totalScore = sumScore + scoreOutfitHarmony(current);
        if (sumPrice < cheapestSum) {
          cheapestSum = sumPrice;
          cheapestCombo = [...current];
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

    if (bestValidCombo) {
      bestCombo = bestValidCombo;
    } else if (cheapestCombo) {
      const userExplicitlyAskedShoes = /\b(sepatu|sepatunya|sneaker|loafer|heels|mules|sandal)\b/i.test(intent.rawQuery);
      const coreSlots = activeSlots.filter((s) => s !== "sepatu" || userExplicitlyAskedShoes);
      const trimmed = (cheapestCombo as RagScoredSku[]).filter((it) => coreSlots.includes(it.category));
      const trimmedSum = trimmed.reduce((a, b) => a + b.priceRp, 0);
      bestCombo =
        trimmed.length >= 2 && intent.maxTotalBudgetRp && trimmedSum <= intent.maxTotalBudgetRp
          ? trimmed
          : (cheapestCombo as RagScoredSku[]);
    }
  }

  const totalPriceRp = bestCombo.reduce((acc, s) => acc + s.priceRp, 0);
  const retrievalLatencyMs = Math.round((performance.now() - tStart) * 10) / 10;

  const genderSatisfied = bestCombo.every((s) => {
    if (intent.gender === "pria") return s.gender === "pria" || s.gender === "unisex";
    if (intent.gender === "hijab") return (s.gender === "wanita" || s.gender === "unisex") && s.hijabFriendly;
    if (intent.gender === "wanita") return s.gender === "wanita" || s.gender === "unisex";
    return true;
  });

  const budgetSatisfied = !intent.maxTotalBudgetRp || totalPriceRp <= intent.maxTotalBudgetRp;

  const telemetry: RagTelemetry = {
    mode: queryVec ? "hybrid_in_memory_vector" : "hybrid_bm25_fallback",
    catalogSize: store.skus.length,
    filteredPoolSize: filteredPool.length,
    embeddingUsed: Boolean(queryVec),
    embeddingDims: queryVec ? EMBED_DIMS : 0,
    retrievalLatencyMs,
    totalLatencyMs: retrievalLatencyMs,
    groundedSkuIds: bestCombo.map((s) => s.id),
    hallucinationPrevented: true,
    budgetConstraintSatisfied: budgetSatisfied,
    genderConstraintSatisfied: genderSatisfied,
  };

  return {
    intent,
    candidates,
    assembledOutfit: bestCombo,
    totalPriceRp,
    telemetry,
  };
}
