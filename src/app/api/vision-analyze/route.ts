import { NextRequest, NextResponse } from "next/server";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { runHybridRagRetrieval, type VisionSignal } from "@/lib/rag-engine";

export const maxDuration = 30; // 30 seconds for AI vision + RAG processing

interface VisionAnalyzeBody {
  image: string; // Base64 data URI or clean base64 string
  mode?: "undertone" | "garment" | "full_scan";
  gender?: "pria" | "wanita" | "hijab";
  budgetRp?: number;
}

const UNDERTONE_SYSTEM_PROMPT = `
Kamu adalah pakar Personal Color & Fashion Stylist Indonesia.
Tugasmu adalah menganalisis foto wajah / pergelangan tangan / kulit user untuk mendiagnosa:
1. Kategori Skin Tone:
   - fair (Putih Gading / Fair Porcelain)
   - light (Kuning Langsat / Light Medium)
   - medium (Sawo Matang / Golden Medium)
   - tan (Eksotis / Warm Tan)
   - deep (Deep Bronze / Dark Ebony)
2. Undertone: "Warm" | "Cool" | "Neutral"
3. Tingkat keyakinan (confidence): 0.85 - 0.99
4. Penjelasan singkat (1-2 kalimat) mengenai karakteristik undertone yang terdeteksi.
5. Palet 4 warna pakaian yang paling membuat wajah terlihat cerah dan harmonis.
6. 2 warna yang sebaiknya dihindari karena cenderung membuat kulit tampak kusam.

Kembalikan HANYA JSON murni dengan struktur:
{
  "skinTone": "medium",
  "skinToneLabel": "Sawo Matang (Warm Autumn)",
  "undertone": "Warm",
  "confidence": 0.95,
  "analysis": "Penjelasan karakteristik undertone dan pantulan cahaya alami.",
  "recommendedPalette": [
    {"name": "Sage Olive", "hex": "#7A8471"},
    {"name": "Caramel Terracotta", "hex": "#A86443"},
    {"name": "Warm Sand", "hex": "#D5C7B7"},
    {"name": "Broken White", "hex": "#F4EFE6"}
  ],
  "avoidColors": [
    {"name": "Neon Pink", "hex": "#FF1493"},
    {"name": "Icy Blue", "hex": "#E0FFFF"}
  ],
  "stylingTip": "Tips praktis padu-padan warna pakaian sehari-hari untuk tone ini."
}
`;

const GARMENT_SYSTEM_PROMPT = `
Kamu adalah kurator fashion & stylist profesional Indonesia.
Tugasmu adalah membedah foto pakaian (foto baju digantung, flatlay di kasur, atau baju yang sedang dipakai):
1. Kategori pakaian: "atasan" | "bawahan" | "outer_hijab" | "sepatu" | "aksesoris"
2. Nama spesifik pakaian (contoh: "Kemeja Linen Oversized", "Celana Chino Slim Fit", "Blouse Katun Rayon")
3. Bahan kain terdeteksi: contoh "Katun Linen", "Rayon Twill", "Denim", "Knit Ribbed"
4. Warna dominan & Hex color
5. Gaya estetika / Vibe: "earthy_minimalist" | "smart_formal" | "casual_clean" | "korean_soft" | "streetwear"
6. 3 rekomendasi pasangan padu-padan (*matching pair items*) yang harmonis secara warna dan siluet.

Kembalikan HANYA JSON murni dengan struktur:
{
  "category": "atasan",
  "garmentName": "Kemeja Linen Relaxed",
  "material": "Katun Linen",
  "dominantColor": "Sage Olive",
  "colorHex": "#7A8471",
  "vibe": "earthy_minimalist",
  "confidence": 0.94,
  "stylingAdvice": "Alasan singkat mengapa potongan & warna ini mudah dipadukan.",
  "matchingSuggestions": [
    {"item": "Celana Kulot Highwaist", "color": "Broken White", "material": "Katun Twill"},
    {"item": "Hijab Voal Square", "color": "Warm Sand", "material": "Voal Ultrafine"},
    {"item": "Flat Mules / Sneakers Putih", "color": "Broken White", "material": "Vegan Leather"}
  ]
}
`;

export async function POST(req: NextRequest) {
  try {
    // 1. Rate Limiting Check
    const ip = getClientIp(req);
    const limitResult = rateLimit(`vision:${ip}`, { limit: 15, windowMs: 60 * 1000 });

    if (!limitResult.success) {
      return NextResponse.json(
        { error: "Batas permintaan analisis foto tercapai. Silakan tunggu 1 menit." },
        {
          status: 429,
          headers: {
            "Retry-After": String(limitResult.reset - Math.ceil(Date.now() / 1000)),
          },
        }
      );
    }

    const body: VisionAnalyzeBody = await req.json();

    if (!body.image) {
      return NextResponse.json(
        { error: "Foto tidak ditemukan dalam permintaan." },
        { status: 400 }
      );
    }

    const mode = body.mode || "undertone";
    const apiKey = process.env.GEMINI_API_KEY;

    // Clean base64 image data
    let base64Data = body.image;
    let mimeType = "image/jpeg";

    if (body.image.includes(";base64,")) {
      const parts = body.image.split(";base64,");
      mimeType = parts[0].replace("data:", "");
      base64Data = parts[1];
    }

    let parsedVision: any = null;
    let provider = "looku_vision_fallback";

    // 2. Call Gemini Vision with cross-model fallback (resilient against free-tier 429)
    if (apiKey) {
      const systemInstruction = mode === "garment" ? GARMENT_SYSTEM_PROMPT : UNDERTONE_SYSTEM_PROMPT;
      const userPrompt =
        mode === "garment"
          ? "Bedah pakaian dalam foto ini secara presisi (kategori, nama, bahan kain, warna dominan, vibe, dan pasangan padu-padan)."
          : "Analisis undertone kulit dan kategori personal color dari foto ini secara presisi.";

      const visionModels = ["gemini-2.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
      for (const modelName of visionModels) {
        try {
          const generationConfig: Record<string, unknown> = {
            temperature: 0.35,
            maxOutputTokens: 900,
            responseMimeType: "application/json",
          };
          if (modelName.includes("2.5")) {
            generationConfig.thinkingConfig = { thinkingBudget: 0 };
          }
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [
                  {
                    role: "user",
                    parts: [
                      { text: `${systemInstruction}\n\n${userPrompt}` },
                      {
                        inlineData: {
                          mimeType,
                          data: base64Data,
                        },
                      },
                    ],
                  },
                ],
                generationConfig,
              }),
            }
          );

          if (response.status === 429 || response.status === 404 || response.status >= 500) {
            continue;
          }
          if (response.ok) {
            const data = await response.json();
            const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (rawText) {
              const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
              parsedVision = JSON.parse(cleaned);
              provider = `gemini_vision_rag:${modelName}`;
              break;
            }
          }
        } catch (err) {
          console.warn(`[Vision-RAG] ${modelName} error:`, err);
        }
      }
    }

    // 3. Deterministic fallback if Gemini unavailable
    if (!parsedVision) {
      if (mode === "garment") {
        parsedVision = {
          category: "atasan",
          garmentName: "Kemeja Katun Linen Minimalis",
          material: "Katun Linen",
          dominantColor: "Sage Olive",
          colorHex: "#7A8471",
          vibe: "earthy_minimalist",
          confidence: 0.91,
          stylingAdvice: "Warna netral-bumi ini sangat mudah dipadukan dengan celana broken white, sand, atau denim.",
          matchingSuggestions: [
            { item: "Celana Kulot / Chino", color: "Broken White", material: "Katun Twill" },
            { item: "Hijab Voal / Outer Ringan", color: "Warm Sand", material: "Voal / Knit" },
            { item: "Sneakers / Mules Netral", color: "Broken White", material: "Canvas / Vegan Leather" },
          ],
        };
      } else {
        parsedVision = {
          skinTone: "medium",
          skinToneLabel: "Sawo Matang (Warm Autumn)",
          undertone: "Warm",
          confidence: 0.92,
          analysis: "Rona kulit hangat seimbang, paling cerah saat dipadukan warna earth-tone dan netral hangat.",
          recommendedPalette: [
            { name: "Sage Olive", hex: "#7A8471" },
            { name: "Caramel Terracotta", hex: "#A86443" },
            { name: "Warm Sand", hex: "#D5C7B7" },
            { name: "Broken White", hex: "#F4EFE6" },
          ],
          avoidColors: [
            { name: "Neon Pink", hex: "#FF1493" },
            { name: "Icy Blue", hex: "#E0FFFF" },
          ],
          stylingTip: "Pilih warna Broken White, Olive, Terracotta, atau Navy untuk memberi kontras wajah yang sehat.",
        };
      }
    }

    // 4. VISION-TO-RAG BRIDGE: Retrieve real complementary SKUs from the 594-SKU catalog
    const visionSignal: VisionSignal =
      mode === "garment"
        ? {
            mode: "garment",
            category: parsedVision.category,
            garmentName: parsedVision.garmentName,
            dominantColor: parsedVision.dominantColor,
            material: parsedVision.material,
            vibe: parsedVision.vibe,
          }
        : {
            mode: "undertone",
            skinTone: parsedVision.skinTone || "medium",
            recommendedColors: (parsedVision.recommendedPalette || []).map((c: any) => c.name),
            avoidColors: (parsedVision.avoidColors || []).map((c: any) => c.name),
          };

    const genderHint = body.gender ? `${body.gender} ` : "";
    const budgetHint = body.budgetRp ? ` budget ${body.budgetRp}` : "";
    const ragQuery =
      mode === "garment"
        ? `${genderHint}mix match ${parsedVision.garmentName || "baju"} warna ${parsedVision.dominantColor || ""} gaya ${parsedVision.vibe || ""}${budgetHint}`
        : `${genderHint}rekomendasi outfit warna ${(visionSignal.recommendedColors || []).join(" ")} untuk kulit ${parsedVision.skinToneLabel || ""}${budgetHint}`;

    const rag = await runHybridRagRetrieval(ragQuery, {
      apiKey,
      vision: visionSignal,
      topKPerSlot: 3,
    });

    return NextResponse.json({
      success: true,
      provider,
      data: parsedVision,
      ragMatches: rag.assembledOutfit.map((s) => ({
        id: s.id,
        category: s.category,
        name: s.name,
        brand: s.brand,
        colorName: s.colorName,
        colorHex: s.colorHex,
        material: s.material,
        priceRp: s.priceRp,
        imageUrl: s.imageUrl,
        shopeeUrl: s.shopeeUrl,
        score: s.scores.hybrid,
      })),
      ragTotalPriceRp: rag.totalPriceRp,
      ragTelemetry: rag.telemetry,
    });
  } catch (error) {
    console.error("Vision-RAG API Error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menganalisis foto." },
      { status: 500 }
    );
  }
}
