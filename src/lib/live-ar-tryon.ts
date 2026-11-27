import type { PoseLandmarker, NormalizedLandmark } from "@mediapipe/tasks-vision";

export type LiveArMode = "plain" | "ar_garment";
export type GarmentCropMode = "auto" | "top_only" | "full_set";

export interface NormalizedPoint {
  x: number;
  y: number;
  visibility: number;
}

export interface ExtractedGarmentAsset {
  heroUrl: string;
  fullCanvas: HTMLCanvasElement;
  topCanvas: HTMLCanvasElement;
  width: number;
  height: number;
  leftShoulder: { x: number; y: number };
  rightShoulder: { x: number; y: number };
  shoulderWidth: number;
  torsoHeight: number;
}

export interface LiveRenderStats {
  poseDetected: boolean;
  confidence: number;
  bodyVisibility: "full" | "upper" | "none";
}

export interface LiveRenderOptions {
  garmentOpacity: number;
  manualScale: number;
  manualOffsetX: number;
  manualOffsetY: number;
  showTrackingGuide: boolean;
  timeMs: number;
}

// Landmark indices from MediaPipe BlazePose (33 keypoints)
const LM = {
  NOSE: 0,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
} as const;

// Strictly SINGLE PoseLandmarker instance (prevents 2x 14.3MB WASM + 2x WebGL freeze!)
let videoLandmarkerPromise: Promise<PoseLandmarker | null> | null = null;
const garmentCache = new Map<string, ExtractedGarmentAsset>();

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Lazy-load a SINGLE MediaPipe PoseLandmarker in VIDEO mode only when user opts into Live AR.
 * Never loaded in default Studio Photo / Gemini Try-On mode.
 */
export async function getVideoPoseLandmarker(): Promise<PoseLandmarker | null> {
  if (typeof window === "undefined") return null;
  if (videoLandmarkerPromise) return videoLandmarkerPromise;

  videoLandmarkerPromise = (async () => {
    try {
      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await vision.FilesetResolver.forVisionTasks("/mediapipe/wasm");

      try {
        return await vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: "/mediapipe/pose_landmarker_lite.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
          outputSegmentationMasks: false,
        });
      } catch {
        return await vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: "/mediapipe/pose_landmarker_lite.task",
            delegate: "CPU",
          },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
          outputSegmentationMasks: false,
        });
      }
    } catch (err) {
      console.warn("PoseLandmarker VIDEO init failed:", err);
      videoLandmarkerPromise = null;
      return null;
    }
  })();

  return videoLandmarkerPromise;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src) && typeof window !== "undefined") {
      try {
        const parsed = new URL(src, window.location.origin);
        if (parsed.origin !== window.location.origin) {
          img.crossOrigin = "anonymous";
        }
      } catch {
        // Ignore URL parsing issue
      }
    }
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

/**
 * Ultra-fast ZERO-WASM studio garment sprite extractor (< 10ms on CPU).
 * Uses studio corner background sampling + soft color-distance matting + anatomical collar U-scoop
 * instead of spawning a second 14.3MB MediaPipe WASM/WebGL runtime.
 */
export async function extractGarmentSprites(
  heroImageUrl: string
): Promise<ExtractedGarmentAsset | null> {
  if (typeof window === "undefined" || !heroImageUrl) return null;

  const cached = garmentCache.get(heroImageUrl);
  if (cached) return cached;

  try {
    const img = await loadImageElement(heroImageUrl);
    // Compact sprite width (340px) keeps extraction <10ms & live drawImage fast on mobile GPUs
    const maxW = 340;
    const scale = Math.min(1, maxW / Math.max(1, img.width));
    const w = Math.max(120, Math.round(img.width * scale));
    const h = Math.max(150, Math.round(img.height * scale));

    const baseCanvas = document.createElement("canvas");
    baseCanvas.width = w;
    baseCanvas.height = h;
    const bCtx = baseCanvas.getContext("2d", { willReadFrequently: true });
    if (!bCtx) return null;
    bCtx.drawImage(img, 0, 0, w, h);

    const srcImageData = bCtx.getImageData(0, 0, w, h);
    const src = srcImageData.data;

    // Sample average studio backdrop color from top-left, top-right, mid-left, mid-right margins
    const sampleCoords = [
      [6, 6],
      [w - 7, 6],
      [6, Math.round(h * 0.25)],
      [w - 7, Math.round(h * 0.25)],
      [6, Math.round(h * 0.5)],
      [w - 7, Math.round(h * 0.5)],
    ];
    let bgR = 0;
    let bgG = 0;
    let bgB = 0;
    for (const [sx, sy] of sampleCoords) {
      const i = (sy * w + sx) * 4;
      bgR += src[i];
      bgG += src[i + 1];
      bgB += src[i + 2];
    }
    bgR /= sampleCoords.length;
    bgG /= sampleCoords.length;
    bgB /= sampleCoords.length;

    // Calibrated studio lookbook anatomical anchors
    const leftShoulder = { x: w * 0.36, y: h * 0.275 };
    const rightShoulder = { x: w * 0.64, y: h * 0.275 };
    const shoulderMidX = w * 0.5;
    const shoulderMidY = h * 0.275;
    const shoulderWidth = rightShoulder.x - leftShoulder.x;
    const hipMidY = h * 0.56;
    const torsoHeight = hipMidY - shoulderMidY;
    const bottomHemY = h * 0.91;
    const topHemY = clamp(hipMidY + torsoHeight * 0.34, shoulderMidY + 50, h * 0.88);

    const fullCanvas = document.createElement("canvas");
    fullCanvas.width = w;
    fullCanvas.height = h;
    const fCtx = fullCanvas.getContext("2d");

    const topCanvas = document.createElement("canvas");
    topCanvas.width = w;
    topCanvas.height = h;
    const tCtx = topCanvas.getContext("2d");
    if (!fCtx || !tCtx) return null;

    const fullData = new ImageData(new Uint8ClampedArray(src), w, h);
    const topData = new ImageData(new Uint8ClampedArray(src), w, h);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;

        // 1. Soft studio background matting (protects light-colored clothing inside center torso core)
        const dr = src[idx] - bgR;
        const dg = src[idx + 1] - bgG;
        const db = src[idx + 2] - bgB;
        const colorDist = Math.sqrt(dr * dr + dg * dg + db * db);

        const dxCenter = Math.abs(x - shoulderMidX);
        const coreWeight = 1 - smoothstep(shoulderWidth * 0.42, shoulderWidth * 0.95, dxCenter);
        const bgAlpha = smoothstep(14, 42, colorDist);
        const personAlpha = clamp(Math.max(bgAlpha, coreWeight * 0.95), 0, 1);

        // 2. Collar & Neck U-Scoop cutout (removes model head/neck cleanly)
        const dxNorm = dxCenter / (shoulderWidth * 0.5);
        const neckDepth =
          dxNorm < 0.42
            ? shoulderWidth * 0.06 * Math.cos((dxNorm / 0.42) * (Math.PI / 2))
            : -shoulderWidth * 0.16 * smoothstep(0.42, 0.85, dxNorm);
        const collarCutoffY = shoulderMidY + neckDepth;
        const topNeckAlpha = smoothstep(collarCutoffY - 6, collarCutoffY + 12, y);

        // 3. Soft horizontal sleeve edge trim
        const sleeveLimit = shoulderWidth * 1.12;
        const sleeveAlpha = 1 - smoothstep(sleeveLimit * 0.85, sleeveLimit * 1.18, dxCenter);

        // 4. Hem trims
        const fullBottomAlpha = 1 - smoothstep(bottomHemY - 22, bottomHemY + 10, y);
        const topBottomAlpha = 1 - smoothstep(topHemY - 28, topHemY + 8, y);

        const alphaFull = clamp(personAlpha * topNeckAlpha * sleeveAlpha * fullBottomAlpha, 0, 1);
        const alphaTop = clamp(personAlpha * topNeckAlpha * sleeveAlpha * topBottomAlpha, 0, 1);

        fullData.data[idx + 3] = Math.round(fullData.data[idx + 3] * alphaFull);
        topData.data[idx + 3] = Math.round(topData.data[idx + 3] * alphaTop);
      }
    }

    fCtx.putImageData(fullData, 0, 0);
    tCtx.putImageData(topData, 0, 0);

    const asset: ExtractedGarmentAsset = {
      heroUrl: heroImageUrl,
      fullCanvas,
      topCanvas,
      width: w,
      height: h,
      leftShoulder,
      rightShoulder,
      shoulderWidth,
      torsoHeight,
    };

    if (garmentCache.size > 6) {
      const oldestKey = garmentCache.keys().next().value;
      if (oldestKey) garmentCache.delete(oldestKey);
    }
    garmentCache.set(heroImageUrl, asset);

    return asset;
  } catch (err) {
    console.warn("extractGarmentSprites failed:", err);
    return null;
  }
}

/**
 * Compute object-cover crop mapping from raw video dimensions into target WxH canvas.
 */
export function getVideoCoverCrop(
  vw: number,
  vh: number,
  targetW: number,
  targetH: number
): { sx: number; sy: number; sw: number; sh: number } {
  const targetRatio = targetW / targetH;
  const videoRatio = vw / Math.max(1, vh);
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;

  if (videoRatio > targetRatio) {
    sw = vh * targetRatio;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / targetRatio;
    sy = (vh - sh) / 2;
  }
  return { sx, sy, sw, sh };
}

function mapRawLandmarkToCanvas(
  lm: NormalizedLandmark,
  crop: { sx: number; sy: number; sw: number; sh: number },
  vw: number,
  vh: number,
  canvasW: number,
  canvasH: number,
  mirrored: boolean
): NormalizedPoint {
  const vx = lm.x * vw;
  const vy = lm.y * vh;
  const cxNorm = (vx - crop.sx) / Math.max(1, crop.sw);
  const cyNorm = (vy - crop.sy) / Math.max(1, crop.sh);
  return {
    x: (mirrored ? 1 - cxNorm : cxNorm) * canvasW,
    y: cyNorm * canvasH,
    visibility: lm.visibility ?? 0.9,
  };
}

function getSmoothedPoint(
  index: number,
  raw: NormalizedPoint,
  buffer: Record<number, NormalizedPoint>,
  alpha = 0.36
): NormalizedPoint {
  const prev = buffer[index];
  if (!prev) {
    buffer[index] = raw;
    return raw;
  }
  const dist = Math.hypot(raw.x - prev.x, raw.y - prev.y);
  const effAlpha = dist > 90 ? 0.65 : alpha;
  const next: NormalizedPoint = {
    x: prev.x + (raw.x - prev.x) * effAlpha,
    y: prev.y + (raw.y - prev.y) * effAlpha,
    visibility: prev.visibility + (raw.visibility - prev.visibility) * 0.4,
  };
  buffer[index] = next;
  return next;
}

/**
 * Lightweight Live AR overlay renderer (NO ctx.shadowBlur software stall!).
 * Renders ONLY the garment overlay + optional skeleton on a transparent canvas layered
 * over hardware-accelerated native <video>, eliminating 100% of video-to-canvas redraw overhead.
 */
export function renderLiveArOverlayFrame(params: {
  ctx: CanvasRenderingContext2D;
  canvasW: number;
  canvasH: number;
  videoWidth: number;
  videoHeight: number;
  mirrored: boolean;
  cropMode: GarmentCropMode;
  garmentAsset: ExtractedGarmentAsset | null;
  rawLandmarks: NormalizedLandmark[] | null;
  smoothBuffer: Record<number, NormalizedPoint>;
  options: LiveRenderOptions;
}): LiveRenderStats {
  const {
    ctx,
    canvasW,
    canvasH,
    videoWidth,
    videoHeight,
    mirrored,
    cropMode,
    garmentAsset,
    rawLandmarks,
    smoothBuffer,
    options,
  } = params;

  const vw = videoWidth || 480;
  const vh = videoHeight || 600;
  const crop = getVideoCoverCrop(vw, vh, canvasW, canvasH);

  ctx.clearRect(0, 0, canvasW, canvasH);

  const keyIndices = [
    LM.NOSE,
    LM.LEFT_SHOULDER,
    LM.RIGHT_SHOULDER,
    LM.LEFT_ELBOW,
    LM.RIGHT_ELBOW,
    LM.LEFT_HIP,
    LM.RIGHT_HIP,
  ];

  const tracked: Partial<Record<number, NormalizedPoint>> = {};
  let hasConfidentUpperPose = false;
  let avgConfidence = 0;

  if (rawLandmarks && rawLandmarks.length >= 25) {
    for (const idx of keyIndices) {
      const lm = rawLandmarks[idx];
      if (!lm) continue;
      const mapped = mapRawLandmarkToCanvas(lm, crop, vw, vh, canvasW, canvasH, mirrored);
      tracked[idx] = getSmoothedPoint(idx, mapped, smoothBuffer, 0.36);
    }

    const s11 = tracked[LM.LEFT_SHOULDER];
    const s12 = tracked[LM.RIGHT_SHOULDER];
    if (s11 && s12) {
      avgConfidence = (s11.visibility + s12.visibility) / 2;
      const shoulderDist = Math.hypot(s12.x - s11.x, s12.y - s11.y);
      hasConfidentUpperPose = avgConfidence >= 0.42 && shoulderDist >= canvasW * 0.08;
    }
  } else {
    for (const k of Object.keys(smoothBuffer)) {
      delete smoothBuffer[Number(k)];
    }
  }

  const h23 = tracked[LM.LEFT_HIP];
  const h24 = tracked[LM.RIGHT_HIP];
  const hipsInFrame = Boolean(
    hasConfidentUpperPose &&
      h23 &&
      h24 &&
      h23.visibility >= 0.42 &&
      h24.visibility >= 0.42 &&
      h23.y < canvasH * 0.92 &&
      h24.y < canvasH * 0.92
  );

  const bodyVisibility: "full" | "upper" | "none" = !hasConfidentUpperPose
    ? "none"
    : hipsInFrame
    ? "full"
    : "upper";

  if (garmentAsset) {
    const useFullSprite =
      cropMode === "full_set" || (cropMode === "auto" && hipsInFrame);
    const activeSprite = useFullSprite ? garmentAsset.fullCanvas : garmentAsset.topCanvas;

    const spriteMidX = (garmentAsset.leftShoulder.x + garmentAsset.rightShoulder.x) / 2;
    const spriteMidY = (garmentAsset.leftShoulder.y + garmentAsset.rightShoulder.y) / 2;
    const spriteAngle = Math.atan2(
      garmentAsset.rightShoulder.y - garmentAsset.leftShoulder.y,
      garmentAsset.rightShoulder.x - garmentAsset.leftShoulder.x
    );

    if (hasConfidentUpperPose && tracked[LM.LEFT_SHOULDER] && tracked[LM.RIGHT_SHOULDER]) {
      const sA = tracked[LM.LEFT_SHOULDER]!;
      const sB = tracked[LM.RIGHT_SHOULDER]!;
      const userLeft = sA.x <= sB.x ? sA : sB;
      const userRight = sA.x <= sB.x ? sB : sA;

      const userMidX = (userLeft.x + userRight.x) / 2;
      const userMidY = (userLeft.y + userRight.y) / 2;
      const userAngle = Math.atan2(userRight.y - userLeft.y, userRight.x - userLeft.x);
      const userShoulderW = Math.hypot(userRight.x - userLeft.x, userRight.y - userLeft.y);

      const scaleX = (userShoulderW / garmentAsset.shoulderWidth) * 1.18 * options.manualScale;

      let scaleY = scaleX;
      if (hipsInFrame && h23 && h24) {
        const userHipMidY = (h23.y + h24.y) / 2;
        const userTorsoH = Math.max(40, userHipMidY - userMidY);
        const rawScaleY = (userTorsoH / garmentAsset.torsoHeight) * 1.06 * options.manualScale;
        scaleY = clamp(rawScaleY, scaleX * 0.85, scaleX * 1.18);
      }

      ctx.save();
      ctx.translate(
        userMidX + options.manualOffsetX,
        userMidY - userShoulderW * 0.03 + options.manualOffsetY
      );
      ctx.rotate(userAngle - spriteAngle);
      ctx.scale(scaleX, scaleY);
      ctx.globalAlpha = clamp(options.garmentOpacity, 0.25, 1);
      // ZERO ctx.shadowBlur here — saves ~20-40ms software Gaussian blur per frame!
      ctx.drawImage(activeSprite, -spriteMidX, -spriteMidY);
      ctx.restore();

      if (options.showTrackingGuide) {
        drawLiveSkeletonOverlay(ctx, userLeft, userRight, tracked);
      }
    } else {
      const fallbackWidth = canvasW * 0.56 * options.manualScale;
      const scaleF = fallbackWidth / garmentAsset.shoulderWidth;
      ctx.save();
      ctx.translate(canvasW * 0.5 + options.manualOffsetX, canvasH * 0.42 + options.manualOffsetY);
      ctx.scale(scaleF, scaleF);
      ctx.globalAlpha = 0.55;
      ctx.drawImage(activeSprite, -spriteMidX, -spriteMidY);
      ctx.restore();
    }
  }

  return {
    poseDetected: hasConfidentUpperPose,
    confidence: Math.round(avgConfidence * 100),
    bodyVisibility,
  };
}

function drawLiveSkeletonOverlay(
  ctx: CanvasRenderingContext2D,
  leftShoulder: NormalizedPoint,
  rightShoulder: NormalizedPoint,
  tracked: Partial<Record<number, NormalizedPoint>>
) {
  ctx.save();
  ctx.strokeStyle = "rgba(16, 185, 129, 0.85)";
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(leftShoulder.x, leftShoulder.y);
  ctx.lineTo(rightShoulder.x, rightShoulder.y);
  ctx.stroke();

  const pts = [
    leftShoulder,
    rightShoulder,
    tracked[LM.LEFT_HIP],
    tracked[LM.RIGHT_HIP],
  ].filter(Boolean) as NormalizedPoint[];

  ctx.setLineDash([]);
  for (const pt of pts) {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#10B981";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#FFFFFF";
    ctx.stroke();
  }
  ctx.restore();
}
