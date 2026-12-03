import { NextRequest, NextResponse } from "next/server";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { runHybridRagRetrieval, type VisionSignal } from "@/lib/rag-engine";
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
  return {
    category: sku.category,
    skuId: sku.id,
    name: sku.name,
    brand: sku.brand,
    isOfficialBrand:
      sku.source === "official_indonesian_brand" ||
      sku.source === "verified_official_35" ||
      sku.source === "shopee_brand_matrix",
    material: sku.material,
    color: sku.colorName,
    colorHex: sku.colorHex,
    estimatedPrice: formatRp(sku.priceRp),
    shopeeQuery: cleanQuery,
    tokopediaQuery: cleanQuery,
    shopeeUrl: sku.shopeeUrl,
    brandUrl: sku.productUrl || sku.shopeeUrl,
    imageUrl: sku.imageUrl,
  };
}

/**
 * Extracts structured garment / undertone vision attributes from an uploaded photo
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

  const visionPrompt = `Analisis foto yang diunggah pengguna ini untuk kebutuhan mix-and-match fashion.
Tentukan apakah foto ini:
- "garment" (foto pakaian / sepatu / tas / outfit yang ingin dicarikan pasangannya)
- "undertone" (foto selfie wajah / kulit untuk rekomendasi warna baju)

Pesan pengguna: "${userMessage || "Tolong analisis foto ini dan carikan rekomendasi padu padannya"}"

Kembalikan HANYA JSON murni:
{
  "mode": "garment" atau "undertone",
  "category": "atasan" | "bawahan" | "outer_hijab" | "sepatu" | "aksesoris" (jika mode=garment),
  "garmentName": "nama spesifik item pakaian dalam bahasa Indonesia" (jika mode=garment),
  "dominantColor": "nama warna utama" (misal Deep Navy, Charcoal Black, Broken White, Warm Sand, Sage Olive),
  "material": "perkiraan bahan kain",
  "vibe": "casual_clean" | "earthy_minimalist" | "smart_formal" | "streetwear" | "korean_soft",
  "skinTone": "fair" | "light" | "medium" | "tan" | "deep" (jika wajah/kulit terlihat, else null),
  "recommendedColors": ["warna cocok 1", "warna cocok 2"],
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
      mode: parsed.mode === "undertone" ? "undertone" : "garment",
      category: parsed.category,
      garmentName: parsed.garmentName,
      dominantColor: parsed.dominantColor,
      material: parsed.material,
      vibe: parsed.vibe,
      skinTone: parsed.skinTone || undefined,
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

    const apiKey = process.env.GEMINI_API_KEY;

    // 1. MULTIMODAL VISION BRIDGE (extract garment or skin tone before RAG retrieval)
    const visionSignal = isPhoto
      ? await analyzeChatImageWithVision(imageBase64!, message, apiKey)
      : null;

    // 2. HYBRID RAG RETRIEVAL (Hard Filter + Gemini 256d Vector Cosine + BM25 + Budget Knapsack + Multi-Turn Memory)
    const rag = await runHybridRagRetrieval(
      message || (visionSignal?.garmentName ? `Mix & match ${visionSignal.garmentName}` : "Rekomendasi outfit harian rapi"),
      {
        apiKey,
        vision: visionSignal,
        previousContext: sessionContext,
        topKPerSlot: 4,
      }
    );

    // Build lookup map of ONLY retrieved candidate SKUs (prevents any LLM hallucination!)
    const allowedSkuMap = new Map<string, RagScoredSku>();
    const allSlotKeys: RagSkuCategory[] = ["atasan", "bawahan", "outer_hijab", "sepatu", "aksesoris"];
    for (const slot of allSlotKeys) {
      for (const cand of rag.candidates[slot]) {
        allowedSkuMap.set(cand.id, cand);
      }
    }

    // Default grounded outfit directly from RAG Stage 3 Budget-Aware Assembler
    let finalSkus: RagScoredSku[] = [...rag.assembledOutfit];
    let stylistReply = "";
    let outfitTitle = "";
    let outfitTagline = "";
    let followUps: string[] = [
      "Tukar ke warna lebih netral",
      "Cari opsi budget lebih hemat",
      "Tambah rekomendasi aksesoris",
      "Cari opsi warna lebih gelap",
    ];

    // 3. GROUNDED LLM GENERATION (Gemini 2.5 Flash reasons strictly over retrieved SKU candidates + multi-turn history)
    if (apiKey && finalSkus.length > 0) {
      try {
        const candidateBrief = rag.intent.neededSlots.reduce<Record<string, any[]>>((acc, slot) => {
          acc[slot] = rag.candidates[slot].slice(0, 3).map((s) => ({
            id: s.id,
            name: s.name,
            brand: s.brand,
            color: s.colorName,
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
          color: s.colorName,
          priceRp: s.priceRp,
        }));

        const groundedPrompt = `Kamu adalah "LookU AI Fashion Assistant", asisten styling fashion pribadi yang modern, lugas, dan jujur di Indonesia.
Tugasmu merakit rekomendasi setelan yang harmonis, pas dengan acara, warna kulit, gaya, dan budget pengguna — TANPA memaksakan jargon berlebihan.
${historyBlock}
KONTEKS PENGGUNA SAAT INI:
- Pesan Terbaru: "${message || "Analisis foto yang diunggah"}"
- Konteks Lanjutan Multi-Turn: ${rag.intent.inheritedFromMemory ? "Ya (mempertahankan preferensi sesi sebelumnya yang tidak diubah pengguna)" : "Sesi baru"}
- Gender/Mode: ${rag.intent.gender} (Wajib Hijab: ${rag.intent.hijabRequired ? "Ya" : "Tidak"})
- Batas Budget Total: ${rag.intent.maxTotalBudgetRp ? formatRp(rag.intent.maxTotalBudgetRp) : "Fleksibel"}
- Acara terdeteksi: ${rag.intent.occasions.join(", ")}
${rag.intent.preferredColors.length > 0 ? `- Preferensi warna: ${rag.intent.preferredColors.join(", ")}` : ""}
${rag.intent.ownedItem ? `- Item milik pengguna (Rp 0, jadikan jangkar mix & match): ${rag.intent.ownedItem.name} (${rag.intent.ownedItem.slot}${rag.intent.ownedItem.color ? ", warna " + rag.intent.ownedItem.color : ""})` : ""}
${visionSignal?.mode === "undertone" ? `- Hasil Vision Skin Tone: ${visionSignal.skinTone || "medium"} (warna cocok: ${(visionSignal.recommendedColors || []).join(", ")})` : ""}

KOMBINASI UTAMA TEROPTIMASI BUDGET (TOTAL ${formatRp(rag.totalPriceRp)}):
${JSON.stringify(assembledBrief, null, 2)}

KANDIDAT SKU NYATA DARI DATABASE KATALOG (HASIL HYBRID RAG):
${JSON.stringify(candidateBrief, null, 2)}

ATURAN KETAT (ZERO HALLUCINATION):
1. Kamu HANYA BOLEH memilih ID produk yang ada di daftar KANDIDAT SKU NYATA di atas untuk "selectedSkuIds" (1 ID per slot yang tersedia). DILARANG mengarang produk atau harga di luar daftar!
2. Jika ada Batas Budget Total, WAJIB pastikan jumlah priceRp dari "selectedSkuIds" <= Batas Budget Total (gunakan KOMBINASI UTAMA TEROPTIMASI BUDGET di atas bila ragu).
3. Tulis "reply" dalam bahasa Indonesia yang natural, hangat, dan informatif (2-3 kalimat): jelaskan kenapa kombinasi warna/siluet dari brand yang kamu pilih cocok untuk acara & kebutuhan user (HANYA sebut nama brand/item/total harga yang benar-benar ada di "selectedSkuIds").
4. Buat "outfitTitle" yang rapi (maks 6 kata) dan "tagline" singkat (1 kalimat).
5. Berikan 3 "followUps" aksi lanjutan yang relevan.

Kembalikan HANYA JSON murni:
{
  "reply": "...",
  "outfitTitle": "...",
  "tagline": "...",
  "selectedSkuIds": ["sku_..."],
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
            const verifiedPicks: RagScoredSku[] = [];
            const seenSlots = new Set<string>();
            for (const rawId of parsed.selectedSkuIds) {
              const found = allowedSkuMap.get(String(rawId));
              if (found && !seenSlots.has(found.category)) {
                verifiedPicks.push(found);
                seenSlots.add(found.category);
              }
            }
            const picksSum = verifiedPicks.reduce((a, b) => a + b.priceRp, 0);
            const respectsBudget =
              !rag.intent.maxTotalBudgetRp ||
              picksSum <= rag.intent.maxTotalBudgetRp ||
              picksSum <= rag.totalPriceRp;

            const minRequired = Math.min(2, rag.assembledOutfit.length);
            if (verifiedPicks.length >= minRequired && respectsBudget) {
              finalSkus = verifiedPicks;
              llmPicksAccepted = true;
            }
          }

          // Keep LLM prose ONLY when its selected SKUs match the displayed card (prevents prose-vs-card mismatch!)
          if (llmPicksAccepted && typeof parsed.reply === "string" && parsed.reply.trim()) {
            stylistReply = parsed.reply.trim();
          }
        }
      } catch (err) {
        console.warn("[RAG Chat] Gemini synthesis fallback to deterministic RAG summary:", err);
      }
    }

    // Build deterministic grounded reply if Gemini was unavailable
    const finalTotalRp = finalSkus.reduce((acc, s) => acc + s.priceRp, 0);
    if (!stylistReply) {
      const brandNames = Array.from(new Set(finalSkus.map((s) => s.brand))).slice(0, 3).join(", ");
      const ownedNote = rag.intent.ownedItem
        ? `Sebagai pasangan untuk ${rag.intent.ownedItem.name} milikmu, `
        : "";
      const budgetNote = rag.intent.maxTotalBudgetRp
        ? finalTotalRp <= rag.intent.maxTotalBudgetRp
          ? ` Total belanja ${formatRp(finalTotalRp)} masuk dalam batas budget ${formatRp(rag.intent.maxTotalBudgetRp)}.`
          : ` Total terdekat dari katalog adalah ${formatRp(finalTotalRp)} (bisa ditukar ke item lebih hemat per slot).`
        : ` Total estimasi setelan ini ${formatRp(finalTotalRp)}.`;

      stylistReply = `${ownedNote}aku sudah pilihkan ${finalSkus.length} item nyata dari katalog ${brandNames} yang harmonis untuk agenda ${rag.intent.occasions[0]}.${budgetNote}`;
    }

    // Assemble OutfitItems (inject owned item first if mix-and-match!)
    const outfitItems: OutfitItem[] = [];
    if (rag.intent.ownedItem) {
      outfitItems.push({
        category: rag.intent.ownedItem.slot,
        name: `${rag.intent.ownedItem.name} (Milik Pribadi)`,
        brand: "Lemari Pribadi",
        material: rag.intent.ownedItem.material || "Koleksi Pribadi",
        color: rag.intent.ownedItem.color || "Sesuai Foto",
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

    // Build slot alternatives map (for 1-click item swap in Chat UI)
    const slotAlternatives: Record<string, OutfitItem[]> = {};
    for (const slot of allSlotKeys) {
      if (rag.candidates[slot].length > 0) {
        slotAlternatives[slot] = rag.candidates[slot].map(skuToOutfitItem);
      }
    }

    // Build swatches & card image
    const swatches = finalSkus.slice(0, 3).map((s) => ({
      name: s.colorName,
      hex: s.colorHex,
    }));

    const primarySku = finalSkus[0];
    const occasionBadge = rag.intent.occasions[0]?.toUpperCase().replace(/_/g, " ") || "DAILY STYLING";

    const card: ChatOutfitCard = {
      id: `rag_outfit_${Date.now()}`,
      presetKey: primarySku?.id || "rag_mix",
      title:
        outfitTitle ||
        `${primarySku?.brand || "LookU"} ${finalSkus.length}-Piece ${
          rag.intent.hijabRequired ? "Modest" : rag.intent.gender === "pria" ? "Menswear" : "Curated"
        } Set`,
      subtitle: `${occasionBadge} · RAG VERIFIED (${rag.telemetry.catalogSize} SKU)`,
      tagline:
        outfitTagline ||
        `Dirakit otomatis dari ${finalSkus.length} SKU nyata sesuai gaya & budget kamu.`,
      fabricNote: finalSkus.map((s) => s.material).slice(0, 2).join(" · "),
      image: primarySku?.imageUrl || "/products/prod_real_01.webp",
      swatches: swatches.length > 0 ? swatches : [{ name: "Warm Sand", hex: "#D5C7B7" }],
      priceRange: formatRp(finalTotalRp),
      totalPriceRp: finalTotalRp,
      climateBadge: rag.intent.maxTotalBudgetRp
        ? `BUDGET FIT · ${formatRp(finalTotalRp)}`
        : `${occasionBadge} · ${finalSkus.length} SKU NYATA`,
      studioParam: "look_real_h04",
      itemsSummary: outfitItems.map((i) => i.name).slice(0, 3).join(" + "),
      items: outfitItems,
      ragGrounded: true,
      slotAlternatives,
    };

    const totalLatencyMs = Math.round((performance.now() - reqStart) * 10) / 10;
    const telemetry = {
      ...rag.telemetry,
      totalLatencyMs,
      groundedSkuIds: finalSkus.map((s) => s.id),
      budgetConstraintSatisfied: !rag.intent.maxTotalBudgetRp || finalTotalRp <= rag.intent.maxTotalBudgetRp,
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
        followUps: ["Outfit kuliah hijab budget 300rb", "Outfit kerja pria smart casual", "Mix & match celana chino hitam"],
      },
      { status: 500 }
    );
  }
}
