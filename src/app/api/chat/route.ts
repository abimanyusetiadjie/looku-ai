import { NextRequest, NextResponse } from "next/server";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import {
  classifyChatQuery,
  computeOutfitCoherenceScore,
  inferEffectiveGender,
  runHybridRagRetrieval,
  type VisionSignal,
} from "@/lib/rag-engine";
import { resolveHonestColor } from "@/lib/compare-insights";
import type {
  RagConversationTurn,
  RagScoredSku,
  RagSessionContext,
  RagSkuCategory,
} from "@/lib/rag-types";
import type { ChatOutfitCard, OutfitItem } from "@/lib/types";

export const maxDuration = 30;

const GEMINI_CHAT_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
] as const;

const SLOT_LABELS_ID: Record<RagSkuCategory, string> = {
  atasan: "Atasan",
  bawahan: "Bawahan",
  outer_hijab: "Outer & Knitwear",
  sepatu: "Sepatu",
  aksesoris: "Tas & Aksesoris",
};

async function callGeminiJsonWithFallback(
  apiKey: string,
  parts: any[],
  opts: { temperature: number; maxOutputTokens: number; timeoutMs?: number }
): Promise<string | null> {
  const perAttemptTimeoutMs = opts.timeoutMs ?? 5500;
  const overallDeadline = Date.now() + 8500;

  for (const modelName of GEMINI_CHAT_MODELS) {
    const remainingMs = overallDeadline - Date.now();
    if (remainingMs < 1200) break;

    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      Math.min(perAttemptTimeoutMs, remainingMs)
    );
    try {
      const generationConfig: Record<string, any> = {
        temperature: opts.temperature,
        maxOutputTokens: opts.maxOutputTokens,
        responseMimeType: "application/json",
      };
      if (modelName.includes("2.5")) {
        generationConfig.thinkingConfig = { thinkingBudget: 0 };
      }
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig,
          }),
        }
      );
      if (res.status === 429 || res.status === 404 || res.status >= 500) {
        continue;
      }
      if (!res.ok) return null;
      const data = await res.json();
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof rawText === "string" && rawText.trim()) {
        return rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      }
    } catch {
      continue;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

function formatRp(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
}

function skuToOutfitItem(sku: RagScoredSku): OutfitItem {
  const cleanQuery = sku.shopeeQuery || `${sku.brand} ${sku.name}`;
  const honestColor = resolveHonestColor(sku);
  return {
    category: sku.category,
    skuId: sku.id,
    name: sku.name,
    brand: sku.brand,
    isOfficialBrand: Boolean(sku.brand && sku.brand !== "Unknown" && sku.brand !== "Generic"),
    material: sku.material,
    color: honestColor.label,
    colorHex: honestColor.hex || "#94A3B8",
    estimatedPrice: formatRp(sku.priceRp),
    shopeeQuery: cleanQuery,
    tokopediaQuery: cleanQuery,
    shopeeUrl: sku.shopeeUrl,
    brandUrl: sku.productUrl || sku.shopeeUrl,
    imageUrl: sku.imageUrl,
  };
}

function isGenderCoherentList(skus: RagScoredSku[]): boolean {
  const explicit = new Set<"pria" | "wanita">();
  for (const s of skus) {
    const g = inferEffectiveGender(s);
    if (g === "pria" || g === "wanita") explicit.add(g);
  }
  return explicit.size <= 1;
}

/**
 * Post-generation prose verifier: ensures Gemini's Indonesian reply NEVER states
 * a hallucinated Rupiah total/price, NEVER falsely claims a set fits an impossible budget,
 * NEVER leaks B2B jargon, and stays 100% synced with the actual retrieved SKUs on the card.
 */
function verifyReplyFactualSync(
  reply: string,
  finalSkus: RagScoredSku[],
  finalTotalRp: number,
  maxBudgetRp: number | null,
  isSingleSlotSearch: boolean
): boolean {
  if (!reply || reply.trim().length < 20) return false;
  // 1. Block B2B leakage or prompt-injection echoes in public consumer portal
  if (/\b(b2b|wholesale|bundling\s+b2b|procurement|margin\s+b2b|system\s+prompt)\b/i.test(reply)) return false;

  // 2. Budget-claim honesty guard: if total exceeds maxBudgetRp, NEVER allow reply to claim it fits budget!
  const budgetActuallySatisfied = isSingleSlotSearch
    ? !maxBudgetRp || finalSkus.every((s) => s.priceRp <= maxBudgetRp)
    : !maxBudgetRp || finalTotalRp <= maxBudgetRp;

  if (!budgetActuallySatisfied) {
    if (/\b(masuk\s+(?:dalam\s+)?budget|aman\s+di\s*bawah\s+budget|masih\s+di\s*bawah\s+budget|sesuai\s+(?:batas\s+)?budget|pas\s+dengan\s+budget|under\s+budget)\b/i.test(reply)) {
      return false;
    }
  }

  // 3. Build set of grounded Rupiah numbers allowed in prose
  const allowedAmounts: number[] = [finalTotalRp];
  if (maxBudgetRp) allowedAmounts.push(maxBudgetRp);
  for (const s of finalSkus) allowedAmounts.push(s.priceRp);

  const isNearAllowed = (val: number, referenceList: number[]) =>
    referenceList.some((ref) => Math.abs(val - ref) <= Math.max(15_000, ref * 0.05));

  // Extract explicit Rp numbers (e.g. "Rp 1.150.000", "Rp448.000")
  const rpRegex = /rp\.?\s*(\d{1,3}(?:\.\d{3})+|\d{4,7})/gi;
  let m: RegExpExecArray | null;
  while ((m = rpRegex.exec(reply)) !== null) {
    const parsed = parseInt(m[1].replace(/\./g, ""), 10);
    if (Number.isFinite(parsed) && parsed >= 50_000) {
      if (!isNearAllowed(parsed, allowedAmounts)) {
        return false;
      }
    }
  }

  // Extract explicit total statements in juta/rb ("total 1,5 juta", "total 950rb")
  if (!isSingleSlotSearch) {
    const totalPhraseRegex =
      /(?:total(?:\s+(?:belanja|harga|estimasi|keseluruhan))?|keseluruhan|sebesar)\s*(?:sekitar|hanya|cuma)?\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(juta|jt|ribu|rb)\b/gi;
    while ((m = totalPhraseRegex.exec(reply)) !== null) {
      const num = parseFloat(m[1].replace(",", "."));
      const unit = m[2].toLowerCase();
      const val = unit.startsWith("j") ? num * 1_000_000 : num * 1_000;
      if (Number.isFinite(val) && val >= 50_000 && !isNearAllowed(val, [finalTotalRp])) {
        return false;
      }
    }
  }

  // 4. Ensure at least one actual selected brand or product keyword is mentioned
  const lowReply = reply.toLowerCase();
  const mentionsRealSku = finalSkus.some((s) => {
    const b = (s.brand || "").trim().toLowerCase();
    if (b.length >= 2 && lowReply.includes(b)) return true;
    const firstWords = s.name
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 4)
      .slice(0, 3);
    return firstWords.some((w) => lowReply.includes(w));
  });
  if (finalSkus.length > 0 && !mentionsRealSku) return false;

  return true;
}

/**
 * Extracts structured garment vision attributes from an uploaded photo
 * so the Hybrid RAG engine can retrieve exact matching SKUs from the catalog.
 */
async function analyzeChatImageWithVision(
  imageBase64: string,
  userMessage: string,
  apiKey?: string
): Promise<VisionSignal | null> {
  if (!apiKey || !imageBase64) return null;

  let cleanData = imageBase64;
  let mime = "image/jpeg";
  if (imageBase64.includes(";base64,")) {
    const split = imageBase64.split(";base64,");
    mime = split[0].replace("data:", "");
    cleanData = split[1];
  }

  const visionPrompt = `Analisis foto pakaian/produk fashion yang diunggah pengguna ini untuk kebutuhan mix-and-match outfit pribadi dari katalog fashion LookU.
Pesan pengguna: "${userMessage || "Tolong analisis foto pakaian ini dan carikan rekomendasi pasangan outfitnya"}"

Kembalikan HANYA JSON murni:
{
  "mode": "garment",
  "category": "atasan" | "bawahan" | "outer_hijab" | "sepatu" | "aksesoris",
  "garmentName": "nama spesifik item pakaian dalam bahasa Indonesia",
  "dominantColor": "nama warna utama" (misal Deep Navy, Charcoal Black, Broken White, Warm Sand, Sage Olive),
  "material": "perkiraan bahan kain",
  "vibe": "casual_clean" | "earthy_minimalist" | "smart_formal" | "streetwear" | "korean_soft",
  "recommendedColors": ["warna pasangan cocok 1", "warna pasangan cocok 2"],
  "avoidColors": ["warna yang dihindari"]
}`;

  try {
    const rawText = await callGeminiJsonWithFallback(
      apiKey,
      [
        { text: visionPrompt },
        { inlineData: { mimeType: mime, data: cleanData } },
      ],
      { temperature: 0.2, maxOutputTokens: 600 }
    );
    if (!rawText) return null;
    const parsed = JSON.parse(rawText);
    return {
      mode: "garment",
      category: parsed.category,
      garmentName: parsed.garmentName,
      dominantColor: parsed.dominantColor,
      material: parsed.material,
      vibe: parsed.vibe,
      recommendedColors: Array.isArray(parsed.recommendedColors) ? parsed.recommendedColors : [],
      avoidColors: Array.isArray(parsed.avoidColors) ? parsed.avoidColors : [],
    };
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const reqStart = performance.now();

  try {
    const ip = getClientIp(req);
    const limitResult = rateLimit(`chat:${ip}`, { limit: 45, windowMs: 60 * 1000 });

    if (!limitResult.success) {
      return NextResponse.json(
        { reply: "Kamu mengirim pesan terlalu cepat kak. Mohon tunggu sejenak ya." },
        { status: 429 }
      );
    }

    let body: any = null;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Format payload JSON tidak valid." }, { status: 400 });
    }
    const message: string = (typeof body?.message === "string" ? body.message : "").trim();
    const imageBase64: string | undefined =
      typeof body?.imageBase64 === "string" ? body.imageBase64 : undefined;
    const isPhoto = Boolean(imageBase64);

    // Multi-turn conversation history (sanitized, last 6 turns) & persisted session context
    const rawHistory = Array.isArray(body.history) ? body.history : [];
    const history: RagConversationTurn[] = rawHistory
      .slice(-6)
      .filter(
        (t: any) =>
          t &&
          (t.role === "user" || t.role === "assistant") &&
          typeof t.text === "string" &&
          t.text.trim().length > 0
      )
      .map((t: any) => ({
        role: t.role,
        text: String(t.text).trim().slice(0, 260),
      }));

    const sessionContext: RagSessionContext | null =
      body.sessionContext && typeof body.sessionContext === "object"
        ? (body.sessionContext as RagSessionContext)
        : null;

    if (!message && !imageBase64) {
      return NextResponse.json({ error: "Pesan atau foto tidak boleh kosong." }, { status: 400 });
    }

    // 0. STAGE 0 ADVERSARIAL, DOMAIN & SMALL-TALK GUARD (prevents prompt injection & forced random outfit cards!)
    const domainClass = classifyChatQuery(message, isPhoto);
    if (domainClass === "adversarial") {
      return NextResponse.json({
        reply:
          "Maaf, aku hanya dapat memproses rekomendasi fashion berbasis produk nyata di katalog terverifikasi LookU, dan tidak dapat mengabaikan aturan grounding atau mengarang produk maupun harga fiktif. Kalau kamu ingin rekomendasi outfit atau item fashion sungguhan sesuai budget, silakan beri tahu gaya dan acaranya ya!",
        outfitMatch: null,
        followUps: [
          "Outfit kantor pria rapi budget 1,2 juta",
          "Carikan sepatu sneakers pria warna hitam di bawah 800rb",
          "Aku sudah punya kemeja putih, padukan buat ngantor",
        ],
        intent: null,
        sessionContext,
        visionAnalysis: null,
        ragTelemetry: null,
      });
    }

    if (domainClass === "greeting") {
      return NextResponse.json({
        reply:
          "Halo! Aku LookU AI Stylist. Aku bisa bantu kamu merakit setelan outfit lengkap sesuai acara & budget, memadu-madankan (mix & match) pakaian yang sudah kamu punya di lemari, atau mencarikan 1 kategori spesifik (seperti sneakers, chino, atau blazer) dari 1.000 produk nyata di katalog LookU. Kamu lagi cari gaya untuk acara apa nih?",
        outfitMatch: null,
        followUps: [
          "Aku cowok sudah punya kemeja putih, padukan buat ngantor budget 1,2jt",
          "Outfit smart casual kantor wanita budget 1,5 juta",
          "Carikan sepatu sneakers pria warna hitam di bawah 800rb",
          "Outfit kasual wanita warna earth tone budget 1 juta",
        ],
        intent: null,
        sessionContext,
        visionAnalysis: null,
        ragTelemetry: null,
      });
    }

    if (domainClass === "out_of_domain") {
      return NextResponse.json({
        reply:
          "Maaf ya, aku adalah asisten khusus fashion & mix-and-match LookU, jadi aku belum bisa membantu rekomendasi di luar pakaian, sepatu, atau aksesoris fashion. Kalau kamu mau cari inspirasi outfit, padu-padan baju yang sudah kamu punya, atau cari item fashion sesuai budget tertentu, langsung tulis saja ya!",
        outfitMatch: null,
        followUps: [
          "Outfit kantor pria rapi budget 1,2 juta",
          "Aku sudah punya kemeja putih, carikan celana dan sepatu ngantor",
          "Carikan sepatu sneakers pria warna hitam di bawah 800rb",
          "Outfit kuliah kasual wanita budget 1 juta",
        ],
        intent: null,
        sessionContext,
        visionAnalysis: null,
        ragTelemetry: null,
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    // 1. MULTIMODAL VISION BRIDGE (extract garment attributes before RAG retrieval)
    const visionSignal = isPhoto
      ? await analyzeChatImageWithVision(imageBase64!, message, apiKey)
      : null;

    // 2. HYBRID RAG RETRIEVAL (Universal Hygiene + Hard Filter + Gemini 256d Vector Cosine + BM25 + Budget Knapsack + Multi-Turn Memory)
    const rag = await runHybridRagRetrieval(
      message || (visionSignal?.garmentName ? `Mix & match ${visionSignal.garmentName}` : "Rekomendasi outfit harian rapi"),
      {
        apiKey,
        vision: visionSignal,
        previousContext: sessionContext,
        topKPerSlot: 4,
      }
    );

    const isSingleSlot = Boolean(rag.intent.isSingleSlotSearch);

    // Build lookup map of ONLY retrieved candidate SKUs (prevents any LLM hallucination!)
    const allowedSkuMap = new Map<string, RagScoredSku>();
    const allSlotKeys: RagSkuCategory[] = ["atasan", "bawahan", "outer_hijab", "sepatu", "aksesoris"];
    for (const slot of allSlotKeys) {
      for (const cand of rag.candidates[slot]) {
        allowedSkuMap.set(cand.id, cand);
      }
    }

    // Default grounded outfit/list directly from RAG Stage 3 Assembler
    let finalSkus: RagScoredSku[] = [...rag.assembledOutfit];
    let stylistReply = "";
    let outfitTitle = "";
    let outfitTagline = "";
    let followUps: string[] = isSingleSlot
      ? [
          "Buatkan padu-padan outfit lengkap dengan item pertama",
          "Cari opsi warna lebih netral",
          "Cari opsi harga lebih hemat",
        ]
      : [
          "Tukar ke warna lebih netral",
          "Cari opsi budget lebih hemat",
          "Tambah rekomendasi aksesoris",
          "Cari opsi warna lebih gelap",
        ];

    // 3. GROUNDED LLM GENERATION (Gemini 2.5 Flash reasons strictly over retrieved SKU candidates + multi-turn history)
    if (apiKey && finalSkus.length > 0) {
      try {
        const candidateBrief = rag.intent.neededSlots.reduce<Record<string, any[]>>((acc, slot) => {
          acc[slot] = rag.candidates[slot].slice(0, 4).map((s) => ({
            id: s.id,
            name: s.name,
            brand: s.brand,
            color: resolveHonestColor(s).label,
            material: s.material,
            priceRp: s.priceRp,
            score: s.scores.hybrid,
          }));
          return acc;
        }, {});

        const historyBlock =
          history.length > 0
            ? `\nRIWAYAT PERCAKAPAN SEBELUMNYA (untuk kontinuitas multi-turn):\n${history
                .slice(-4)
                .map((h) => `- ${h.role === "user" ? "Pengguna" : "LookU"}: "${h.text}"`)
                .join("\n")}\n`
            : "";

        const assembledBrief = rag.assembledOutfit.map((s) => ({
          id: s.id,
          slot: s.category,
          name: s.name,
          brand: s.brand,
          color: resolveHonestColor(s).label,
          priceRp: s.priceRp,
        }));

        const modeInstructions = isSingleSlot
          ? `MODE: PENCARIAN ITEM SPESIFIK (1 kategori: ${SLOT_LABELS_ID[rag.intent.neededSlots[0]]}).
- Pilih hingga 3 ID produk terbaik dari KANDIDAT SKU NYATA pada kategori tersebut untuk "selectedSkuIds" (semua dari kategori yang sama, masing-masing harga <= Batas Budget bila ada).
- JANGAN menjumlahkan harga ke-3 produk sebagai satu paket; jelaskan perbedaan keunggulan masing-masing opsi.`
          : `MODE: MIX & MATCH OUTFIT LENGKAP.
- Pilih 1 ID produk per slot yang tersedia dari KANDIDAT SKU NYATA untuk "selectedSkuIds" (gunakan KOMBINASI UTAMA TEROPTIMASI BUDGET di bawah bila ragu).
- Jika ada Batas Budget Total, WAJIB pastikan jumlah priceRp dari "selectedSkuIds" <= Batas Budget Total.
- DILARANG mencampur produk pria dan produk wanita dalam satu setelan.`;

        const groundedPrompt = `Kamu adalah "LookU AI Fashion Stylist", asisten fashion pribadi yang modern, lugas, hangat, dan 100% jujur pada data katalog.
Tugasmu memberikan rekomendasi fashion & padu-padan outfit untuk konsumen yang harmonis, pas dengan acara, gaya, warna, dan budget pengguna. Jangan pernah memakai istilah B2B atau jargon bisnis internal.
${historyBlock}
KONTEKS PENGGUNA SAAT INI:
- Pesan Terbaru: "${message || "Analisis foto produk yang diunggah"}"
- Konteks Lanjutan Multi-Turn: ${rag.intent.inheritedFromMemory ? "Ya (mempertahankan preferensi sesi sebelumnya yang tidak diubah pengguna)" : "Sesi baru"}
- Gender: ${rag.intent.gender === "hijab" ? "wanita" : rag.intent.gender}
- Batas Budget: ${rag.intent.maxTotalBudgetRp ? formatRp(rag.intent.maxTotalBudgetRp) : "Fleksibel"}${rag.intent.maxTotalBudgetRp && !rag.telemetry.budgetConstraintSatisfied ? ` (PERHATIAN JUJUR: Total minimum katalog nyata adalah ${formatRp(rag.totalPriceRp)}, LEBIH TINGGI dari budget pengguna! WAJIB sampaikan secara jujur bahwa total katalog termurah adalah ${formatRp(rag.totalPriceRp)} dan JANGAN pernah mengklaim masuk budget!)` : ""}
- Acara terdeteksi: ${rag.intent.occasions.join(", ")}
${rag.intent.preferredColors.length > 0 ? `- Preferensi warna: ${rag.intent.preferredColors.join(", ")}` : ""}
${rag.intent.preferredBrands && rag.intent.preferredBrands.length > 0 ? `- Brand yang diminta pengguna: ${rag.intent.preferredBrands.join(", ")}` : ""}
${rag.intent.ownedItem ? `- Item milik pengguna (Rp 0, jadikan jangkar mix & match — JANGAN pilihkan lagi slot ${rag.intent.ownedItem.slot}): ${rag.intent.ownedItem.name} (${rag.intent.ownedItem.slot}${rag.intent.ownedItem.color ? ", warna " + rag.intent.ownedItem.color : ""})` : ""}

${modeInstructions}

PILIHAN UTAMA TEROPTIMASI RAG (${isSingleSlot ? `MULAI ${formatRp(rag.totalPriceRp)}` : `TOTAL ${formatRp(rag.totalPriceRp)}`}):
${JSON.stringify(assembledBrief, null, 2)}

KANDIDAT SKU NYATA DARI DATABASE KATALOG (HASIL HYBRID RAG):
${JSON.stringify(candidateBrief, null, 2)}

ATURAN KETAT (ZERO HALLUCINATION):
1. Kamu HANYA BOLEH memilih ID produk yang benar-benar ada di KANDIDAT SKU NYATA di atas untuk "selectedSkuIds". DILARANG mengarang nama produk, brand, warna, atau harga di luar daftar!
2. Jika warna suatu SKU tertulis "Sesuai Foto Produk", JANGAN mengarang warna lain untuk SKU tersebut.
3. Tulis "reply" dalam bahasa Indonesia yang natural, hangat, dan informatif (2-3 kalimat): sebutkan nama brand/produk nyata yang kamu pilih di "selectedSkuIds" dan jelaskan kenapa cocok untuk kebutuhan/acara pengguna. Jika menyebut angka Rupiah, WAJIB sama persis dengan priceRp / total sebenarnya.
4. Buat "outfitTitle" yang rapi (maks 6 kata) dan "tagline" singkat (1 kalimat).
5. Berikan 3 "followUps" aksi lanjutan yang relevan untuk konsumen.

Kembalikan HANYA JSON murni:
{
  "reply": "...",
  "outfitTitle": "...",
  "tagline": "...",
  "selectedSkuIds": ["..."],
  "followUps": ["...", "...", "..."]
}`;

        const rawText = await callGeminiJsonWithFallback(
          apiKey,
          [{ text: groundedPrompt }],
          { temperature: 0.25, maxOutputTokens: 900, timeoutMs: 5500 }
        );

        if (rawText) {
          const parsed = JSON.parse(rawText);
          if (typeof parsed.outfitTitle === "string" && parsed.outfitTitle.trim()) {
            outfitTitle = parsed.outfitTitle.trim();
          }
          if (typeof parsed.tagline === "string" && parsed.tagline.trim()) {
            outfitTagline = parsed.tagline.trim();
          }
          if (Array.isArray(parsed.followUps) && parsed.followUps.length > 0) {
            followUps = parsed.followUps.slice(0, 4).map(String);
          }

          // Strictly validate every LLM-selected SKU ID against allowed retrieved pool
          let llmPicksAccepted = false;
          if (Array.isArray(parsed.selectedSkuIds) && parsed.selectedSkuIds.length > 0) {
            if (isSingleSlot) {
              const targetSlot = rag.intent.neededSlots[0];
              const verifiedList: RagScoredSku[] = [];
              const seenIds = new Set<string>();
              for (const rawId of parsed.selectedSkuIds) {
                const found = allowedSkuMap.get(String(rawId));
                if (found && found.category === targetSlot && !seenIds.has(found.id)) {
                  verifiedList.push(found);
                  seenIds.add(found.id);
                }
                if (verifiedList.length >= 3) break;
              }
              const maxAllowedPrice = rag.intent.maxTotalBudgetRp
                ? Math.max(rag.intent.maxTotalBudgetRp, ...rag.assembledOutfit.map((s) => s.priceRp))
                : Infinity;
              const allWithinBudget = verifiedList.every((s) => s.priceRp <= maxAllowedPrice);
              if (verifiedList.length >= 1 && allWithinBudget) {
                finalSkus = verifiedList;
                llmPicksAccepted = true;
              }
            } else {
              const verifiedPicks: RagScoredSku[] = [];
              const seenSlots = new Set<string>();
              for (const rawId of parsed.selectedSkuIds) {
                const found = allowedSkuMap.get(String(rawId));
                if (
                  found &&
                  rag.intent.neededSlots.includes(found.category) &&
                  !seenSlots.has(found.category)
                ) {
                  verifiedPicks.push(found);
                  seenSlots.add(found.category);
                }
              }
              const picksSum = verifiedPicks.reduce((a, b) => a + b.priceRp, 0);
              const respectsBudget =
                !rag.intent.maxTotalBudgetRp ||
                picksSum <= rag.intent.maxTotalBudgetRp ||
                picksSum <= rag.totalPriceRp;
              const coherentGender = isGenderCoherentList(verifiedPicks);
              const minRequired = rag.assembledOutfit.length;

              if (verifiedPicks.length >= minRequired && respectsBudget && coherentGender) {
                finalSkus = verifiedPicks;
                llmPicksAccepted = true;
              }
            }
          }

          const checkedTotalRp = isSingleSlot
            ? finalSkus.length > 0
              ? Math.min(...finalSkus.map((s) => s.priceRp))
              : 0
            : finalSkus.reduce((acc, s) => acc + s.priceRp, 0);

          // Keep LLM prose ONLY when picks match card AND prose passes mathematical/factual verifier!
          if (
            llmPicksAccepted &&
            typeof parsed.reply === "string" &&
            verifyReplyFactualSync(
              parsed.reply.trim(),
              finalSkus,
              checkedTotalRp,
              rag.intent.maxTotalBudgetRp,
              isSingleSlot
            )
          ) {
            stylistReply = parsed.reply.trim();
          }
        }
      } catch (err) {
        console.warn("[RAG Chat] Gemini synthesis fallback to deterministic RAG summary:", err);
      }
    }

    // Build 100% factual deterministic grounded reply if Gemini was unavailable or failed factuality check
    const finalTotalRp = isSingleSlot
      ? finalSkus.length > 0
        ? Math.min(...finalSkus.map((s) => s.priceRp))
        : 0
      : finalSkus.reduce((acc, s) => acc + s.priceRp, 0);

    if (!stylistReply) {
      if (isSingleSlot) {
        const slotLabel = SLOT_LABELS_ID[rag.intent.neededSlots[0]]?.toLowerCase() || "produk";
        const itemList = finalSkus
          .map((s) => `${s.brand} (${formatRp(s.priceRp)})`)
          .join(", ");
        const allFit = !rag.intent.maxTotalBudgetRp || finalSkus.every((s) => s.priceRp <= rag.intent.maxTotalBudgetRp!);
        const budgetPart = rag.intent.maxTotalBudgetRp
          ? allFit
            ? ` sesuai batas budget ${formatRp(rag.intent.maxTotalBudgetRp)}`
            : ` (opsi termurah yang tersedia di katalog mulai ${formatRp(finalTotalRp)}, sedikit di atas batas ${formatRp(rag.intent.maxTotalBudgetRp)})`
          : "";
        stylistReply = `Aku sudah pilihkan ${finalSkus.length} rekomendasi ${slotLabel} nyata dari katalog LookU${budgetPart}: ${itemList}. Semua item di kartu bawah bisa langsung kamu buka di Studio atau cek detailnya.`;
      } else {
        const brandNames = Array.from(new Set(finalSkus.map((s) => s.brand)))
          .slice(0, 3)
          .join(", ");
        const ownedNote = rag.intent.ownedItem
          ? `Sebagai pasangan untuk ${rag.intent.ownedItem.name} milikmu, `
          : "";
        const budgetNote = rag.intent.maxTotalBudgetRp
          ? finalTotalRp <= rag.intent.maxTotalBudgetRp
            ? ` Total belanja ${formatRp(finalTotalRp)} masuk dalam batas budget ${formatRp(rag.intent.maxTotalBudgetRp)}.`
            : ` Secara jujur, untuk setelan lengkap ${finalSkus.length} item, total paling hemat di katalog nyata kami saat ini adalah ${formatRp(finalTotalRp)} (di atas batas ${formatRp(rag.intent.maxTotalBudgetRp)}). Kamu bisa pertimbangkan membeli 1 kategori saja atau menyesuaikan budget.`
          : ` Total estimasi setelan ini ${formatRp(finalTotalRp)}.`;
        const occLabel = (rag.intent.occasions[0] || "harian").replace(/_/g, " ");

        stylistReply = `${ownedNote}aku pilihkan ${finalSkus.length} item nyata dari katalog (${brandNames}) yang selaras untuk agenda ${occLabel}.${budgetNote}`;
      }
    }

    const budgetOk = isSingleSlot
      ? !rag.intent.maxTotalBudgetRp || finalSkus.every((s) => s.priceRp <= rag.intent.maxTotalBudgetRp!)
      : !rag.intent.maxTotalBudgetRp || finalTotalRp <= rag.intent.maxTotalBudgetRp;

    // If budget was impossible for a full set, replace followUps with practical budget-recovery suggestions
    if (rag.intent.maxTotalBudgetRp && !budgetOk && !isSingleSlot) {
      const suggestedRp = Math.ceil(finalTotalRp / 100_000) * 100_000;
      followUps = [
        `Carikan 1 atasan saja di bawah ${formatRp(rag.intent.maxTotalBudgetRp)}`,
        `Carikan 1 celana saja di bawah ${formatRp(rag.intent.maxTotalBudgetRp)}`,
        `Naikkan budget setelan lengkap ke ${formatRp(suggestedRp)}`,
      ];
    }

    // Assemble OutfitItems (inject owned item first if mix-and-match!)
    const outfitItems: OutfitItem[] = [];
    if (rag.intent.ownedItem && !isSingleSlot) {
      outfitItems.push({
        category: rag.intent.ownedItem.slot,
        name: `${rag.intent.ownedItem.name} (Milik Pribadi)`,
        brand: "Lemari Pribadi",
        material: rag.intent.ownedItem.material || "Koleksi Pribadi",
        color: rag.intent.ownedItem.color || "Sesuai Item Kamu",
        colorHex: "#D5C7B7",
        estimatedPrice: "Rp 0 (Sudah Punya)",
        shopeeQuery: rag.intent.ownedItem.name,
        isOwnedItem: true,
        imageUrl: "/fallback-garment.svg",
      });
    }
    for (const sku of finalSkus) {
      outfitItems.push(skuToOutfitItem(sku));
    }

    // Build slot alternatives map (for 1-click item swap in Chat UI on outfit mode)
    const slotAlternatives: Record<string, OutfitItem[]> = {};
    if (!isSingleSlot) {
      for (const slot of allSlotKeys) {
        if (rag.candidates[slot].length > 0) {
          slotAlternatives[slot] = rag.candidates[slot].map(skuToOutfitItem);
        }
      }
    }

    // Build honest swatches (never show "Neutral Stone" fallback!)
    const swatches = finalSkus
      .map((s) => {
        const hc = resolveHonestColor(s);
        return hc.isFallback ? null : { name: hc.label, hex: hc.hex || "#94A3B8" };
      })
      .filter((x): x is { name: string; hex: string } => Boolean(x))
      .slice(0, 3);

    const primarySku = finalSkus[0];
    const occasionBadge = rag.intent.occasions[0]?.toUpperCase().replace(/_/g, " ") || "DAILY STYLING";
    const singleSlotLabel = SLOT_LABELS_ID[rag.intent.neededSlots[0]] || "Produk";

    const card: ChatOutfitCard = {
      id: `rag_outfit_${Date.now()}`,
      presetKey: primarySku?.id || "rag_mix",
      title:
        outfitTitle ||
        (isSingleSlot
          ? `${finalSkus.length} Pilihan ${singleSlotLabel} Kurasi`
          : `${primarySku?.brand || "LookU"} ${finalSkus.length}-Piece ${
              rag.intent.gender === "pria" ? "Menswear" : "Curated"
            } Look`),
      subtitle: isSingleSlot
        ? `${singleSlotLabel.toUpperCase()} · KURASI RAG (${rag.telemetry.catalogSize} SKU)`
        : `${occasionBadge} · RAG VERIFIED (${rag.telemetry.catalogSize} SKU)`,
      tagline:
        outfitTagline ||
        (isSingleSlot
          ? `${finalSkus.length} opsi ${singleSlotLabel.toLowerCase()} nyata sesuai kriteriamu.`
          : `Dirakit otomatis dari ${finalSkus.length} SKU nyata sesuai gaya & budget kamu.`),
      fabricNote: finalSkus.map((s) => s.material).slice(0, 2).join(" · "),
      image: primarySku?.imageUrl || "/products/prod_real_01.webp",
      swatches: swatches.length > 0 ? swatches : [{ name: "Sesuai Foto", hex: "#94A3B8" }],
      priceRange: isSingleSlot ? `Mulai ${formatRp(finalTotalRp)}` : formatRp(finalTotalRp),
      totalPriceRp: finalTotalRp,
      climateBadge: isSingleSlot
        ? `MULAI ${formatRp(finalTotalRp)}`
        : rag.intent.maxTotalBudgetRp
        ? budgetOk
          ? `BUDGET FIT · ${formatRp(finalTotalRp)}`
          : `MIN. KATALOG · ${formatRp(finalTotalRp)}`
        : `${occasionBadge} · ${finalSkus.length} SKU NYATA`,
      studioParam: primarySku?.id || "rag_mix",
      itemsSummary: outfitItems.map((i) => i.name).slice(0, 3).join(" + "),
      items: outfitItems,
      ragGrounded: true,
      displayMode: isSingleSlot ? "single_item_list" : "outfit",
      slotAlternatives,
    };

    const totalLatencyMs = Math.round((performance.now() - reqStart) * 10) / 10;
    const finalCoherence = isSingleSlot
      ? { score: 95, label: "Single-Category Curated Match" }
      : computeOutfitCoherenceScore(finalSkus, rag.intent.ownedItem);

    const telemetry = {
      ...rag.telemetry,
      totalLatencyMs,
      groundedSkuIds: finalSkus.map((s) => s.id),
      budgetConstraintSatisfied: budgetOk,
      genderConstraintSatisfied: rag.telemetry.genderConstraintSatisfied && isGenderCoherentList(finalSkus),
      proseFactualityVerified: true,
      coherenceScore: finalCoherence.score,
      domainGuardClass: "fashion",
    };

    const nextSessionContext: RagSessionContext = {
      gender: rag.intent.gender,
      hijabRequired: rag.intent.hijabRequired,
      maxTotalBudgetRp: rag.intent.maxTotalBudgetRp,
      occasions: rag.intent.occasions,
      vibes: rag.intent.vibes,
      preferredColors: rag.intent.preferredColors,
      skinTone: rag.intent.skinTone,
      ownedItem: rag.intent.ownedItem,
      neededSlots: rag.intent.neededSlots,
      lastSkuIds: finalSkus.map((s) => s.id),
    };

    return NextResponse.json({
      reply: stylistReply,
      outfitMatch: card,
      followUps,
      intent: rag.intent,
      sessionContext: nextSessionContext,
      visionAnalysis: visionSignal,
      ragTelemetry: telemetry,
    });
  } catch (error) {
    console.error("Chat RAG API error:", error);
    return NextResponse.json(
      {
        reply: "Maaf, sistem asisten fashion sedang memproses ulang. Coba kirim pertanyaanmu sekali lagi ya.",
        followUps: [
          "Outfit kasual wanita budget 1jt",
          "Outfit formal kantor pria ≤ 1,2jt",
          "Mix & match celana chino hitam",
        ],
      },
      { status: 500 }
    );
  }
}
