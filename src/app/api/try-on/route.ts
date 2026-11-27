import { NextRequest, NextResponse } from "next/server";
import { rateLimitDistributed, getClientIp } from "@/lib/rate-limit";
import { safeExternalFetch } from "@/lib/server-ssrf";
import {
  buildConsumedQuotaCookie,
  MAX_DAILY_TRYON_QUOTA,
  readTryOnQuota,
  TRYON_QUOTA_COOKIE,
} from "@/lib/tryon-quota";
import fs from "fs";
import path from "path";

export const maxDuration = 45;

export interface TryOnItemSummary {
  category: string;
  name: string;
  brand: string;
  colorName: string;
  colorHex: string;
  material: string;
  priceStr: string;
  shopeeUrl: string;
}

interface TryOnRequestBody {
  userImage: string; // Base64 data URI from Camera or Gallery
  outfitImage: string; // Local path (/catalog-real/... or /looks/...) or remote HTTPS URL
  garmentCategory?: "tops" | "bottoms" | "one-pieces" | "auto";
  lookTitle?: string;
  genderMode?: string;
  items?: TryOnItemSummary[];
}

export interface TryOnAlignmentData {
  userFace: { centerX: number; centerY: number; width: number; height: number };
  userTorso: { centerX: number; topY: number; width: number; height: number };
  modelHead: { centerX: number; centerY: number; width: number; height: number };
  modelGarment: { centerX: number; topY: number; width: number; height: number };
}

export interface TryOnAnalysisResult {
  detectedSkinTone: string;
  undertone: "Warm" | "Cool" | "Neutral";
  fitScore: number;
  colorHarmonyScore: number;
  breathabilityScore: number;
  verdictTitle: string;
  stylistAnalysis: string;
  stylingTip: string;
  alignment: TryOnAlignmentData;
}

const DEFAULT_ALIGNMENT: TryOnAlignmentData = {
  userFace: { centerX: 0.5, centerY: 0.22, width: 0.24, height: 0.22 },
  userTorso: { centerX: 0.5, topY: 0.30, width: 0.62, height: 0.65 },
  modelHead: { centerX: 0.5, centerY: 0.16, width: 0.18, height: 0.16 },
  modelGarment: { centerX: 0.5, topY: 0.23, width: 0.56, height: 0.72 },
};

// Bounded server cache for local studio look images to avoid repeated disk I/O
const localOutfitBase64Cache = new Map<string, { mimeType: string; data: string }>();
const MAX_USER_IMAGE_BASE64_LEN = 4_500_000; // ~3.3 MB raw image safety cap

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function loadOutfitImageAsBase64(
  outfitImage: string
): Promise<{ mimeType: string; data: string } | null> {
  try {
    if (!outfitImage) return null;

    if (outfitImage.includes(";base64,")) {
      const parts = outfitImage.split(";base64,");
      return {
        mimeType: parts[0].replace("data:", "") || "image/jpeg",
        data: parts[1],
      };
    }

    // Check local public asset with strict path-traversal guard + memory cache
    if (outfitImage.startsWith("/")) {
      const cleanRelPath = outfitImage.split("?")[0].replace(/^\/+/, "");
      const cached = localOutfitBase64Cache.get(cleanRelPath);
      if (cached) return cached;

      const publicRoot = path.resolve(process.cwd(), "public");
      const fullPath = path.resolve(publicRoot, cleanRelPath);
      if (!fullPath.startsWith(publicRoot + path.sep)) {
        return null;
      }
      if (fs.existsSync(fullPath)) {
        const buffer = fs.readFileSync(fullPath);
        const ext = path.extname(fullPath).toLowerCase();
        const mimeType =
          ext === ".png"
            ? "image/png"
            : ext === ".webp"
            ? "image/webp"
            : "image/jpeg";
        const result = { mimeType, data: buffer.toString("base64") };
        if (localOutfitBase64Cache.size >= 30) {
          const oldest = localOutfitBase64Cache.keys().next().value;
          if (oldest) localOutfitBase64Cache.delete(oldest);
        }
        localOutfitBase64Cache.set(cleanRelPath, result);
        return result;
      }
    }

    // Remote URL fetch with SSRF protection
    if (outfitImage.startsWith("https://")) {
      const res = await safeExternalFetch(outfitImage, { timeoutMs: 7000 });
      if (res.ok) {
        const arrayBuffer = await res.arrayBuffer();
        const mimeType = res.headers.get("content-type") || "image/jpeg";
        return {
          mimeType,
          data: Buffer.from(arrayBuffer).toString("base64"),
        };
      }
    }

    return null;
  } catch {
    return null;
  }
}

async function runFalSpecialistVton(params: {
  falKey: string;
  userDataUri: string;
  garmentDataUri: string;
  garmentCategory: "tops" | "bottoms" | "one-pieces" | "auto";
  itemDescription: string;
}): Promise<{ image: string; engine: string } | null> {
  const { falKey, userDataUri, garmentDataUri, garmentCategory, itemDescription } = params;

  // 1. Primary: fal-ai/fashn/tryon/v1.5 (best-in-class agnostic garment replacement & face preservation)
  try {
    const res = await fetchWithTimeout(
      "https://fal.run/fal-ai/fashn/tryon/v1.5",
      {
        method: "POST",
        headers: {
          Authorization: `Key ${falKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model_image: userDataUri,
          garment_image: garmentDataUri,
          category: garmentCategory,
          mode: "balanced",
          garment_photo_type: "auto",
          moderation_level: "permissive",
          output_format: "jpeg",
        }),
      },
      38000
    );
    if (res.ok) {
      const data = await res.json();
      const outUrl: string | undefined = data?.images?.[0]?.url || data?.image?.url;
      if (outUrl && outUrl.startsWith("https://")) {
        return { image: outUrl, engine: "fal_fashn_v1_5" };
      }
    } else {
      console.warn(`[Try-On] fal-ai/fashn/tryon/v1.5 returned HTTP ${res.status}`);
    }
  } catch (err) {
    console.warn("[Try-On] fal-ai/fashn/tryon/v1.5 failed:", err instanceof Error ? err.message : err);
  }

  // 2. Secondary fal.ai: fal-ai/idm-vton
  try {
    const idmCategory =
      garmentCategory === "bottoms"
        ? "lower_body"
        : garmentCategory === "one-pieces"
        ? "dresses"
        : "upper_body";
    const res = await fetchWithTimeout(
      "https://fal.run/fal-ai/idm-vton",
      {
        method: "POST",
        headers: {
          Authorization: `Key ${falKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          human_image_url: userDataUri,
          garment_image_url: garmentDataUri,
          description: itemDescription || "Modern clean garment",
          category: idmCategory,
        }),
      },
      38000
    );
    if (res.ok) {
      const data = await res.json();
      const outUrl: string | undefined = data?.image?.url || data?.images?.[0]?.url;
      if (outUrl && outUrl.startsWith("https://")) {
        return { image: outUrl, engine: "fal_idm_vton" };
      }
    }
  } catch (err) {
    console.warn("[Try-On] fal-ai/idm-vton failed:", err instanceof Error ? err.message : err);
  }

  return null;
}

async function runReplicateIdmVton(params: {
  replicateToken: string;
  userDataUri: string;
  garmentDataUri: string;
  garmentCategory: "tops" | "bottoms" | "one-pieces" | "auto";
  itemDescription: string;
}): Promise<{ image: string; engine: string } | null> {
  const { replicateToken, userDataUri, garmentDataUri, garmentCategory, itemDescription } = params;
  const repCategory =
    garmentCategory === "bottoms"
      ? "lower_body"
      : garmentCategory === "one-pieces"
      ? "dresses"
      : "upper_body";

  try {
    const res = await fetchWithTimeout(
      "https://api.replicate.com/v1/predictions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${replicateToken}`,
          "Content-Type": "application/json",
          Prefer: "wait=35",
        },
        body: JSON.stringify({
          version: "c871bb9b046607b680449ecbae55fd8c6d945e0a1948644bf2361b3d021d3ff4",
          input: {
            human_img: userDataUri,
            garm_img: garmentDataUri,
            garment_des: itemDescription || "Clean modern garment",
            category: repCategory,
            crop: false,
            steps: 30,
          },
        }),
      },
      38000
    );
    if (!res.ok) {
      console.warn(`[Try-On] Replicate IDM-VTON returned HTTP ${res.status}`);
      return null;
    }
    const data = await res.json();
    const outUrl = Array.isArray(data?.output) ? data.output[0] : data?.output;
    if (typeof outUrl === "string" && outUrl.startsWith("https://")) {
      return { image: outUrl, engine: "replicate_idm_vton" };
    }
  } catch (err) {
    console.warn("[Try-On] Replicate IDM-VTON failed:", err instanceof Error ? err.message : err);
  }
  return null;
}

async function generatePhotorealisticTryOn(params: {
  apiKey?: string;
  falKey?: string;
  replicateToken?: string;
  userMimeType: string;
  userBase64: string;
  outfitData: { mimeType: string; data: string } | null;
  garmentCategory: "tops" | "bottoms" | "one-pieces" | "auto";
  lookTitle: string;
  genderMode: string;
  itemDescriptions: string;
}): Promise<{ image: string | null; engine: string | null; status: "ok" | "quota_exceeded" | "vton_key_required" | "unavailable" }> {
  const {
    apiKey,
    falKey,
    replicateToken,
    userMimeType,
    userBase64,
    outfitData,
    garmentCategory,
    lookTitle,
    genderMode,
    itemDescriptions,
  } = params;

  const userDataUri = `data:${userMimeType};base64,${userBase64}`;
  const garmentDataUri = outfitData
    ? `data:${outfitData.mimeType};base64,${outfitData.data}`
    : null;

  // PRIORITY 1: Specialist VTON Diffusion via fal.ai (FASHN v1.5 / IDM-VTON) — removes old clothing completely!
  if (falKey && garmentDataUri) {
    const falOut = await runFalSpecialistVton({
      falKey,
      userDataUri,
      garmentDataUri,
      garmentCategory,
      itemDescription: itemDescriptions || lookTitle,
    });
    if (falOut) {
      return { image: falOut.image, engine: falOut.engine, status: "ok" };
    }
  }

  // PRIORITY 2: Specialist VTON Diffusion via Replicate (IDM-VTON)
  if (replicateToken && garmentDataUri) {
    const repOut = await runReplicateIdmVton({
      replicateToken,
      userDataUri,
      garmentDataUri,
      garmentCategory,
      itemDescription: itemDescriptions || lookTitle,
    });
    if (repOut) {
      return { image: repOut.image, engine: repOut.engine, status: "ok" };
    }
  }

  // PRIORITY 3: Gemini Multimodal Image Generation (when billing is enabled on GEMINI_API_KEY)
  if (!apiKey) {
    return { image: null, engine: null, status: "vton_key_required" };
  }

  const modestDirective =
    genderMode === "hijab"
      ? "Keep modest Indonesian hijab coverage: preserve or naturally match the user's hijab style cleanly tucked/draped with breathable voal/pashmina fabric and long sleeves."
      : genderMode === "pria"
      ? "Keep natural masculine tailoring, relaxed shoulder drape, and clean collar alignment."
      : "Keep natural feminine silhouette and clean draping without altering the user's identity or hairstyle.";

  const imagePrompt = `PHOTOREALISTIC VIRTUAL TRY-ON TASK:
Image 1 is the user's portrait photo. ${
    outfitData ? "Image 2 is the reference garment product packshot." : ""
  }
Generate ONE high-resolution, photorealistic vertical fashion portrait (4:5 ratio) of the EXACT SAME PERSON from Image 1 wearing "${lookTitle}" (${
    itemDescriptions || "clean contemporary fashion outfit"
  }).

STRICT RULES:
1. COMPLETELY REMOVE AND REPLACE the user's original clothing (including any dark/black shirt folds, collars, or sleeves from Image 1) so zero trace of the old garment remains.
2. Preserve 100% of the person's real face, facial structure, skin tone, expression, glasses (if any), hair/hijab, and body proportions from Image 1.
3. Drape the exact garment from Image 2 naturally onto the person's real shoulders, torso, and arm posture with realistic fabric creases and matching lighting.
4. ${modestDirective}
5. Clean editorial studio quality with zero anatomical artifacts or text overlays.`;

  const imageParts: Array<Record<string, unknown>> = [
    { text: imagePrompt },
    { inlineData: { mimeType: userMimeType, data: userBase64 } },
  ];
  if (outfitData) {
    imageParts.push({
      inlineData: { mimeType: outfitData.mimeType, data: outfitData.data },
    });
  }

  const candidateModels: Array<{ id: string; label: string; timeoutMs: number }> = [
    { id: "gemini-2.5-flash-image", label: "gemini_2.5_flash_image", timeoutMs: 22000 },
    { id: "gemini-3.1-flash-image-preview", label: "gemini_3.1_flash_image", timeoutMs: 20000 },
  ];

  let sawQuotaLimit = false;
  for (const model of candidateModels) {
    try {
      const res = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${model.id}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: imageParts }],
            generationConfig: {
              responseModalities: ["IMAGE", "TEXT"],
            },
          }),
        },
        model.timeoutMs
      );

      if (res.status === 429) {
        sawQuotaLimit = true;
        break;
      }

      if (!res.ok) {
        console.warn(`[Try-On] ${model.id} returned HTTP ${res.status}`);
        continue;
      }

      const json = await res.json();
      const parts = json.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        if (part.inlineData?.data) {
          const outMime = part.inlineData.mimeType || "image/png";
          return {
            image: `data:${outMime};base64,${part.inlineData.data}`,
            engine: model.label,
            status: "ok",
          };
        }
      }
    } catch (err) {
      console.warn(`[Try-On] ${model.id} failed:`, err instanceof Error ? err.message : err);
    }
  }

  return {
    image: null,
    engine: null,
    status: !falKey && !replicateToken ? "vton_key_required" : sawQuotaLimit ? "quota_exceeded" : "unavailable",
  };
}

async function runVisionStylistAnalysis(params: {
  apiKey: string;
  userMimeType: string;
  userBase64: string;
  outfitData: { mimeType: string; data: string } | null;
  lookTitle: string;
  itemDescriptions: string;
  fallback: TryOnAnalysisResult;
}): Promise<TryOnAnalysisResult> {
  const {
    apiKey,
    userMimeType,
    userBase64,
    outfitData,
    lookTitle,
    itemDescriptions,
    fallback,
  } = params;

  const visionPrompt = `Kamu adalah AI Virtual Try-On & Personal Stylist Engine untuk Look.u Indonesia.
Analisis Foto 1 (Pengguna) ${
    outfitData ? "dan Foto 2 (Setelan Referensi)" : ""
  } untuk setelan "${lookTitle}" (${itemDescriptions}).

Berikan evaluasi personal yang ringkas, realistis, dan akurat:
1. Rona kulit Nusantara pengguna di Foto 1 (misal: "Kuning Langsat (Warm Spring)", "Sawo Matang (Warm Autumn)", "Putih Gading (Cool/Neutral)", "Eksotis Tan").
2. Skor kecocokan siluet & warna (fitScore 86-99, colorHarmonyScore 86-99, breathabilityScore 92-99).
3. Koordinat normalisasi (0.0-1.0) wajah & torso pengguna serta kepala & baju model referensi.

Kembalikan HANYA JSON murni:
{
  "detectedSkinTone": "Sawo Matang (Warm Autumn)",
  "undertone": "Warm",
  "fitScore": 95,
  "colorHarmonyScore": 94,
  "breathabilityScore": 97,
  "verdictTitle": "Harmoni Warna & Siluet Sangat Pas",
  "stylistAnalysis": "2 kalimat analisis personal mengapa warna dan bahan setelan ini cocok untuk kulit, wajah, dan proporsi pengguna di cuaca 33°C.",
  "stylingTip": "1 kalimat tips singkat styling agar tampilan makin rapi dan adem.",
  "alignment": {
    "userFace": { "centerX": 0.5, "centerY": 0.22, "width": 0.24, "height": 0.22 },
    "userTorso": { "centerX": 0.5, "topY": 0.30, "width": 0.62, "height": 0.65 },
    "modelHead": { "centerX": 0.5, "centerY": 0.16, "width": 0.18, "height": 0.16 },
    "modelGarment": { "centerX": 0.5, "topY": 0.23, "width": 0.56, "height": 0.72 }
  }
}`;

  const visionParts: Array<Record<string, unknown>> = [
    { text: visionPrompt },
    { inlineData: { mimeType: userMimeType, data: userBase64 } },
  ];
  if (outfitData) {
    visionParts.push({
      inlineData: { mimeType: outfitData.mimeType, data: outfitData.data },
    });
  }

  // Fast, verified Vision models (~1.7s response time on free & paid tiers)
  const visionModels: Array<{ id: string; disableThinking: boolean }> = [
    { id: "gemini-2.5-flash", disableThinking: true },
    { id: "gemini-3.5-flash-lite", disableThinking: false },
  ];

  for (const model of visionModels) {
    try {
      const genConfig: Record<string, unknown> = {
        temperature: 0.3,
        maxOutputTokens: 750,
        responseMimeType: "application/json",
      };
      if (model.disableThinking) {
        genConfig.thinkingConfig = { thinkingBudget: 0 };
      }

      const visionRes = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${model.id}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: visionParts }],
            generationConfig: genConfig,
          }),
        },
        12000
      );

      if (!visionRes.ok) continue;

      const visionJson = await visionRes.json();
      const rawText = visionJson.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) continue;

      const parsed = JSON.parse(rawText);
      const validUndertone =
        parsed.undertone === "Warm" || parsed.undertone === "Cool" || parsed.undertone === "Neutral"
          ? parsed.undertone
          : fallback.undertone;

      return {
        detectedSkinTone: parsed.detectedSkinTone || fallback.detectedSkinTone,
        undertone: validUndertone,
        fitScore: Number(parsed.fitScore) || fallback.fitScore,
        colorHarmonyScore: Number(parsed.colorHarmonyScore) || fallback.colorHarmonyScore,
        breathabilityScore: Number(parsed.breathabilityScore) || fallback.breathabilityScore,
        verdictTitle: parsed.verdictTitle || fallback.verdictTitle,
        stylistAnalysis: parsed.stylistAnalysis || fallback.stylistAnalysis,
        stylingTip: parsed.stylingTip || fallback.stylingTip,
        alignment: {
          userFace: {
            centerX: Number(parsed.alignment?.userFace?.centerX) || DEFAULT_ALIGNMENT.userFace.centerX,
            centerY: Number(parsed.alignment?.userFace?.centerY) || DEFAULT_ALIGNMENT.userFace.centerY,
            width: Number(parsed.alignment?.userFace?.width) || DEFAULT_ALIGNMENT.userFace.width,
            height: Number(parsed.alignment?.userFace?.height) || DEFAULT_ALIGNMENT.userFace.height,
          },
          userTorso: {
            centerX: Number(parsed.alignment?.userTorso?.centerX) || DEFAULT_ALIGNMENT.userTorso.centerX,
            topY: Number(parsed.alignment?.userTorso?.topY) || DEFAULT_ALIGNMENT.userTorso.topY,
            width: Number(parsed.alignment?.userTorso?.width) || DEFAULT_ALIGNMENT.userTorso.width,
            height: Number(parsed.alignment?.userTorso?.height) || DEFAULT_ALIGNMENT.userTorso.height,
          },
          modelHead: {
            centerX: Number(parsed.alignment?.modelHead?.centerX) || DEFAULT_ALIGNMENT.modelHead.centerX,
            centerY: Number(parsed.alignment?.modelHead?.centerY) || DEFAULT_ALIGNMENT.modelHead.centerY,
            width: Number(parsed.alignment?.modelHead?.width) || DEFAULT_ALIGNMENT.modelHead.width,
            height: Number(parsed.alignment?.modelHead?.height) || DEFAULT_ALIGNMENT.modelHead.height,
          },
          modelGarment: {
            centerX: Number(parsed.alignment?.modelGarment?.centerX) || DEFAULT_ALIGNMENT.modelGarment.centerX,
            topY: Number(parsed.alignment?.modelGarment?.topY) || DEFAULT_ALIGNMENT.modelGarment.topY,
            width: Number(parsed.alignment?.modelGarment?.width) || DEFAULT_ALIGNMENT.modelGarment.width,
            height: Number(parsed.alignment?.modelGarment?.height) || DEFAULT_ALIGNMENT.modelGarment.height,
          },
        },
      };
    } catch {
      // Try next vision model
    }
  }

  return fallback;
}

export async function GET(req: NextRequest) {
  const quota = readTryOnQuota(req);
  return NextResponse.json(quota, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  try {
    // 1. Server-side distributed IP Rate Limit + Daily Signed Cookie Quota
    const ip = getClientIp(req);
    const limitResult = await rateLimitDistributed(`tryon:${ip}`, {
      limit: 12,
      windowMs: 60 * 60 * 1000, // 12 requests per hour per IP
    });

    const quota = readTryOnQuota(req);
    if (quota.remainingQuota <= 0) {
      return NextResponse.json(
        {
          error: `Kuota Try-On harian kamu (${MAX_DAILY_TRYON_QUOTA}x/hari) sudah habis. Reset otomatis pukul 00:00 WIB.`,
          remainingQuota: 0,
          maxDailyQuota: quota.maxDailyQuota,
        },
        { status: 429 }
      );
    }

    if (!limitResult.success) {
      return NextResponse.json(
        {
          error: "Batas penggunaan server Virtual Try-On tercapai. Silakan coba kembali nanti.",
        },
        { status: 429 }
      );
    }

    const body: TryOnRequestBody = await req.json();
    if (!body.userImage || typeof body.userImage !== "string") {
      return NextResponse.json(
        { error: "Foto pengguna tidak ditemukan. Silakan ambil foto atau pilih dari galeri." },
        { status: 400 }
      );
    }

    let userBase64 = body.userImage;
    let userMimeType = "image/jpeg";
    if (body.userImage.includes(";base64,")) {
      const parts = body.userImage.split(";base64,");
      userMimeType = parts[0].replace("data:", "") || "image/jpeg";
      userBase64 = parts[1];
    }

    if (userBase64.length > MAX_USER_IMAGE_BASE64_LEN) {
      return NextResponse.json(
        { error: "Ukuran foto terlalu besar. Gunakan foto maksimal ~3 MB." },
        { status: 413 }
      );
    }

    const outfitData = await loadOutfitImageAsBase64(body.outfitImage || "");
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const falKey = process.env.FAL_KEY?.trim();
    const replicateToken = process.env.REPLICATE_API_TOKEN?.trim();
    const lookTitle = body.lookTitle || "LookU Curated Outfit";
    const genderMode = body.genderMode || "nonhijab";
    const garmentCategory =
      body.garmentCategory ||
      (body.items?.[0]?.category === "bottom" || body.items?.[0]?.category === "bawahan"
        ? "bottoms"
        : "tops");

    const itemDescriptions = (body.items || [])
      .map(
        (it) =>
          `${it.category}: ${it.brand} ${it.name} (${it.colorName}, bahan ${it.material})`
      )
      .join("; ");

    const defaultAnalysis: TryOnAnalysisResult = {
      detectedSkinTone: "Sawo Matang Nusantara (Warm Neutral)",
      undertone: "Warm",
      fitScore: 95,
      colorHarmonyScore: 94,
      breathabilityScore: 96,
      verdictTitle: "Harmoni Warna & Siluet Sangat Pas",
      stylistAnalysis: `Kombinasi ${lookTitle} memberikan kontras warna yang mencerahkan rona wajah sekaligus menjaga proporsi siluet tetap rapi dan modern.`,
      stylingTip:
        "Gunakan geseran Before/After untuk membandingkan jatuhnya potongan dan harmoni warna pakaian pada postur Anda.",
      alignment: DEFAULT_ALIGNMENT,
    };

    let generatedTryOnImage: string | null = null;
    let activeEngine = "preview_2d_fallback";
    let imageGenStatus: "ok" | "quota_exceeded" | "vton_key_required" | "unavailable" =
      !falKey && !replicateToken ? "vton_key_required" : "unavailable";
    let analysisResult: TryOnAnalysisResult = defaultAnalysis;

    // =========================================================================
    // PARALLEL EXECUTION: Specialist VTON (fal.ai FASHN / IDM-VTON / Replicate / Gemini) + Vision Stylist
    // =========================================================================
    if (falKey || replicateToken || apiKey) {
      const [imgRes, visionRes] = await Promise.allSettled([
        generatePhotorealisticTryOn({
          apiKey,
          falKey,
          replicateToken,
          userMimeType,
          userBase64,
          outfitData,
          garmentCategory,
          lookTitle,
          genderMode,
          itemDescriptions,
        }),
        apiKey
          ? runVisionStylistAnalysis({
              apiKey,
              userMimeType,
              userBase64,
              outfitData,
              lookTitle,
              itemDescriptions,
              fallback: defaultAnalysis,
            })
          : Promise.resolve(defaultAnalysis),
      ]);

      if (imgRes.status === "fulfilled" && imgRes.value) {
        imageGenStatus = imgRes.value.status;
        if (imgRes.value.image && imgRes.value.engine) {
          generatedTryOnImage = imgRes.value.image;
          activeEngine = imgRes.value.engine;
        }
      }
      if (visionRes.status === "fulfilled" && visionRes.value) {
        analysisResult = visionRes.value;
      }
    }

    const updatedQuota = buildConsumedQuotaCookie(req);
    const response = NextResponse.json({
      success: true,
      engine: activeEngine,
      imageGenStatus,
      processingMs: Date.now() - startedAt,
      generatedImage: generatedTryOnImage,
      analysis: analysisResult,
      remainingQuota: updatedQuota.remainingQuota,
      maxDailyQuota: updatedQuota.maxDailyQuota,
    });
    response.cookies.set(
      TRYON_QUOTA_COOKIE,
      updatedQuota.token,
      updatedQuota.cookieOptions
    );
    return response;
  } catch (error) {
    console.error("Virtual Try-On API Error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses Virtual Try-On." },
      { status: 500 }
    );
  }
}
