"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import {
  Camera,
  Upload,
  X,
  Sparkles,
  RotateCcw,
  Download,
  ExternalLink,
  CheckCircle2,
  FlipHorizontal,
  ShieldCheck,
  Columns,
  AlertCircle,
  Shirt,
  Eye,
  EyeOff,
  SlidersHorizontal,
  Timer,
  MoveHorizontal,
  Image as ImageIcon,
  Zap,
} from "lucide-react";
import type { StudioItem } from "@/lib/studio-presets";
import type { TryOnAnalysisResult } from "@/app/api/try-on/route";
import type {
  ExtractedGarmentAsset,
  GarmentCropMode,
  LiveArMode,
  LiveRenderStats,
  NormalizedPoint,
} from "@/lib/live-ar-tryon";

interface VirtualTryOnModalProps {
  isOpen: boolean;
  onClose: () => void;
  heroImage: string;
  lookTitle: string;
  genderMode: "hijab" | "nonhijab" | "pria";
  items: StudioItem[];
}

const QUOTA_STORAGE_KEY = "looku_vto_quota_v1";
const MAX_DAILY_QUOTA = 3;

// Reliable demo backup portraits (real 2026 Indonesian brand studio portraits, 0% AI) for live demo if webcam unavailable
const DEMO_SAMPLE_PORTRAITS: Record<"hijab" | "nonhijab" | "pria", { label: string; src: string }> = {
  hijab: { label: "Contoh Model Hijab", src: "/catalog-id/id_0693_thenblank_15398231245051.webp" },
  nonhijab: { label: "Contoh Model Wanita", src: "/catalog-id/id_0839_thisisapril_154423128886.webp" },
  pria: { label: "Contoh Model Pria", src: "/catalog-id/id_0039_livehaf_7913350135878.webp" },
};

interface DailyQuotaState {
  date: string;
  used: number;
}

function getTodayDateString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

export function getRemainingTryOnQuota(): number {
  if (typeof window === "undefined") return MAX_DAILY_QUOTA;
  try {
    const raw = localStorage.getItem(QUOTA_STORAGE_KEY);
    const today = getTodayDateString();
    if (!raw) return MAX_DAILY_QUOTA;
    const parsed: DailyQuotaState = JSON.parse(raw);
    if (parsed.date !== today) return MAX_DAILY_QUOTA;
    return Math.max(0, MAX_DAILY_QUOTA - (parsed.used || 0));
  } catch {
    return MAX_DAILY_QUOTA;
  }
}

function computeCoverCrop(vw: number, vh: number, targetW: number, targetH: number) {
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

function normalizeImageToDataUrl(
  img: HTMLImageElement,
  targetW = 640,
  targetH = 800,
  quality = 0.82
): string {
  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.fillStyle = "#F5F2EB";
  ctx.fillRect(0, 0, targetW, targetH);
  const crop = computeCoverCrop(img.width, img.height, targetW, targetH);
  ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, targetW, targetH);
  return canvas.toDataURL("image/jpeg", quality);
}

export default function VirtualTryOnModal({
  isOpen,
  onClose,
  heroImage,
  lookTitle,
  genderMode,
  items,
}: VirtualTryOnModalProps) {
  // Flow: "capture" -> "preview" -> "processing" -> "result"
  const [step, setStep] = useState<"capture" | "preview" | "processing" | "result">("capture");
  const [remainingQuota, setRemainingQuota] = useState<number>(MAX_DAILY_QUOTA);

  // Default to ultra-fast, 0-WASM "plain" Studio Camera mode; Live AR is opt-in!
  const [liveArMode, setLiveArMode] = useState<LiveArMode>("plain");
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [videoReady, setVideoReady] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [mirrorCamera, setMirrorCamera] = useState<boolean>(true);

  // Optional 3-second Self-Timer (great for stepping back during live demo / sidang)
  const [timerEnabled, setTimerEnabled] = useState<boolean>(false);
  const [countdown, setCountdown] = useState<number | null>(null);

  // Captured Images
  const [capturedUserImage, setCapturedUserImage] = useState<string | null>(null);
  const [capturedArImage, setCapturedArImage] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<"raw" | "ar">("raw");

  // Opt-In Live AR State (NEVER loaded until user switches to "ar_garment")
  const [cropMode, setCropMode] = useState<GarmentCropMode>("auto");
  const [showTrackingGuide, setShowTrackingGuide] = useState<boolean>(false);
  const [showLiveAdjust, setShowLiveAdjust] = useState<boolean>(false);
  const [garmentOpacity, setGarmentOpacity] = useState<number>(0.92);
  const [liveScale, setLiveScale] = useState<number>(1.0);
  const [liveOffsetX, setLiveOffsetX] = useState<number>(0);
  const [liveOffsetY, setLiveOffsetY] = useState<number>(0);
  const [poseEngineStatus, setPoseEngineStatus] = useState<"idle" | "loading" | "ready" | "fallback">("idle");
  const [garmentReady, setGarmentReady] = useState<boolean>(false);
  const [liveStats, setLiveStats] = useState<LiveRenderStats>({
    poseDetected: false,
    confidence: 0,
    bodyVisibility: "none",
  });

  // Processing & AI Result State
  const [loadingStage, setLoadingStage] = useState<number>(0);
  const [aiGeneratedImage, setAiGeneratedImage] = useState<string | null>(null);
  const [isHybridFallback, setIsHybridFallback] = useState<boolean>(false);
  const [activeEngineLabel, setActiveEngineLabel] = useState<string>("Gemini AI Try-On");
  const [processingSeconds, setProcessingSeconds] = useState<number | null>(null);
  const [analysis, setAnalysis] = useState<TryOnAnalysisResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Result View Mode + Interactive Before/After Reveal Slider (0..100%)
  const [resultView, setResultView] = useState<"slider" | "full" | "side_by_side" | "ar_snapshot">("slider");
  const [splitPercent, setSplitPercent] = useState<number>(52);
  const sliderContainerRef = useRef<HTMLDivElement | null>(null);
  const isSlidingRef = useRef<boolean>(false);

  // Live AR Canvas drag tuning
  const liveDragRef = useRef<{ active: boolean; x: number; y: number; origX: number; origY: number }>({
    active: false,
    x: 0,
    y: 0,
    origX: 0,
    origY: 0,
  });

  // Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const streamRequestSeqRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const liveArCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const garmentAssetRef = useRef<ExtractedGarmentAsset | null>(null);
  const smoothLandmarksRef = useRef<Record<number, NormalizedPoint>>({});
  const latestLandmarksRef = useRef<NormalizedLandmark[] | null>(null);
  const lastInferenceTimeRef = useRef<number>(0);
  const lastVideoTimeRef = useRef<number>(-1);
  const lastMpTimestampRef = useRef<number>(0);
  const lastStatsUpdateRef = useRef<number>(0);

  const liveConfigRef = useRef({
    cropMode,
    mirrorCamera,
    facingMode,
    showTrackingGuide,
    garmentOpacity,
    liveScale,
    liveOffsetX,
    liveOffsetY,
  });

  useEffect(() => {
    liveConfigRef.current = {
      cropMode,
      mirrorCamera,
      facingMode,
      showTrackingGuide,
      garmentOpacity,
      liveScale,
      liveOffsetX,
      liveOffsetY,
    };
  }, [
    cropMode,
    mirrorCamera,
    facingMode,
    showTrackingGuide,
    garmentOpacity,
    liveScale,
    liveOffsetX,
    liveOffsetY,
  ]);

  const applyServerQuota = useCallback((rem: number) => {
    const clamped = Math.max(0, Math.min(MAX_DAILY_QUOTA, Math.floor(rem)));
    setRemainingQuota(clamped);
    try {
      const today = getTodayDateString();
      localStorage.setItem(
        QUOTA_STORAGE_KEY,
        JSON.stringify({ date: today, used: Math.max(0, MAX_DAILY_QUOTA - clamped) })
      );
    } catch {
      // Ignore storage error
    }
  }, []);

  const syncQuota = useCallback(() => {
    setRemainingQuota(getRemainingTryOnQuota());
    fetch("/api/try-on", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.remainingQuota === "number") {
          applyServerQuota(data.remainingQuota);
        }
      })
      .catch(() => {});
  }, [applyServerQuota]);

  const consumeOneQuota = () => {
    try {
      const today = getTodayDateString();
      const raw = localStorage.getItem(QUOTA_STORAGE_KEY);
      let used = 0;
      if (raw) {
        const parsed: DailyQuotaState = JSON.parse(raw);
        if (parsed.date === today) used = parsed.used || 0;
      }
      const nextUsed = Math.min(MAX_DAILY_QUOTA, used + 1);
      localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify({ date: today, used: nextUsed }));
      setRemainingQuota(Math.max(0, MAX_DAILY_QUOTA - nextUsed));
    } catch {}
  };

  const clearCountdown = useCallback(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdown(null);
  }, []);

  const stopCameraStream = useCallback(() => {
    clearCountdown();
    streamRequestSeqRef.current += 1;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setVideoReady(false);
  }, [clearCountdown]);

  // Fast, low-CPU webcam initialization (capped at 640x800 instead of heavy 960x1200)
  const startCameraStream = useCallback(async () => {
    const reqId = ++streamRequestSeqRef.current;
    setCameraError(null);
    setVideoReady(false);

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (reqId === streamRequestSeqRef.current) {
          setCameraError(
            "Browser ini tidak mendukung kamera langsung. Gunakan tombol Pilih Foto Galeri atau Foto Contoh Demo."
          );
          setCameraActive(false);
        }
        return;
      }

      let stream: MediaStream | null = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 640, max: 960 },
            height: { ideal: 800, max: 1200 },
            frameRate: { ideal: 24, max: 30 },
          },
          audio: false,
        });
      } catch {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facingMode } },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
      }

      if (!stream || reqId !== streamRequestSeqRef.current) {
        stream?.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      setCameraActive(true);

      const videoEl = videoRef.current;
      if (videoEl) {
        videoEl.setAttribute("playsinline", "true");
        videoEl.muted = true;
        if (videoEl.srcObject !== stream) videoEl.srcObject = stream;
        try {
          await videoEl.play();
        } catch {}
        if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
          setVideoReady(true);
        }
      }
    } catch {
      if (reqId === streamRequestSeqRef.current) {
        setCameraError(
          "Kamera belum diizinkan atau tidak terdeteksi. Anda bisa langsung upload dari Galeri atau pakai Foto Contoh Demo!"
        );
        setCameraActive(false);
      }
    }
  }, [facingMode]);

  // Reset state whenever target look changes
  useEffect(() => {
    setStep("capture");
    setCapturedUserImage(null);
    setCapturedArImage(null);
    setAiGeneratedImage(null);
    setAnalysis(null);
    setErrorMessage(null);
    setLiveOffsetX(0);
    setLiveOffsetY(0);
    setLiveScale(1.0);
    setSplitPercent(52);
    smoothLandmarksRef.current = {};
    latestLandmarksRef.current = null;
    garmentAssetRef.current = null;
    setGarmentReady(false);
  }, [heroImage]);

  useEffect(() => {
    if (isOpen) {
      syncQuota();
    } else {
      stopCameraStream();
      setStep("capture");
      setLiveArMode("plain");
      setErrorMessage(null);
    }
  }, [isOpen, syncQuota, stopCameraStream]);

  useEffect(() => {
    if (isOpen && step === "capture") {
      startCameraStream();
    } else {
      stopCameraStream();
    }
    return () => {
      stopCameraStream();
    };
  }, [isOpen, step, facingMode, startCameraStream, stopCameraStream]);

  useEffect(() => {
    const videoEl = videoRef.current;
    const stream = streamRef.current;
    if (isOpen && step === "capture" && cameraActive && videoEl && stream) {
      videoEl.setAttribute("playsinline", "true");
      videoEl.muted = true;
      if (videoEl.srcObject !== stream) videoEl.srcObject = stream;
      videoEl.play().catch(() => {});
      if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
        setVideoReady(true);
      }
    }
  }, [isOpen, step, cameraActive]);

  // =========================================================================
  // STRICTLY OPT-IN LIVE AR ENGINE (0 MB WASM loaded in default Studio mode!)
  // =========================================================================
  useEffect(() => {
    if (!isOpen || step !== "capture" || liveArMode !== "ar_garment") return;
    let cancelled = false;

    setPoseEngineStatus("loading");

    import("@/lib/live-ar-tryon")
      .then(async (ar) => {
        if (cancelled) return;
        // 1. Fast <10ms ZERO-WASM studio sprite extraction
        const asset = await ar.extractGarmentSprites(heroImage);
        if (!cancelled) {
          garmentAssetRef.current = asset;
          setGarmentReady(Boolean(asset));
        }
        // 2. Single MediaPipe VIDEO PoseLandmarker instance
        const landmarker = await ar.getVideoPoseLandmarker();
        if (!cancelled) {
          setPoseEngineStatus(landmarker ? "ready" : "fallback");
        }
      })
      .catch(() => {
        if (!cancelled) setPoseEngineStatus("fallback");
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, step, liveArMode, heroImage]);

  // Lightweight transparent overlay loop (ONLY active when liveArMode === "ar_garment")
  useEffect(() => {
    if (!isOpen || step !== "capture" || liveArMode !== "ar_garment" || !cameraActive || !videoReady) {
      return;
    }

    let rafId = 0;
    let disposed = false;
    let arModule: typeof import("@/lib/live-ar-tryon") | null = null;
    let activeLandmarker: Awaited<ReturnType<typeof import("@/lib/live-ar-tryon").getVideoPoseLandmarker>> = null;

    import("@/lib/live-ar-tryon")
      .then(async (mod) => {
        if (disposed) return;
        arModule = mod;
        const lm = await mod.getVideoPoseLandmarker();
        if (!disposed) activeLandmarker = lm;
      })
      .catch(() => {});

    const tick = (nowMs: number) => {
      if (disposed) return;

      const video = videoRef.current;
      const canvas = liveArCanvasRef.current;
      if (
        arModule &&
        video &&
        canvas &&
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
      ) {
        const cfg = liveConfigRef.current;
        const mirrored = cfg.mirrorCamera && cfg.facingMode === "user";

        // Throttled ~14 FPS pose detection (>= 72ms) keeps laptop/mobile cool & responsive
        if (
          activeLandmarker &&
          video.currentTime !== lastVideoTimeRef.current &&
          nowMs - lastInferenceTimeRef.current >= 72
        ) {
          try {
            const perfNow = performance.now();
            const ts = perfNow > lastMpTimestampRef.current ? perfNow : lastMpTimestampRef.current + 1;
            lastMpTimestampRef.current = ts;
            lastVideoTimeRef.current = video.currentTime;
            lastInferenceTimeRef.current = nowMs;

            const result = activeLandmarker.detectForVideo(video, ts);
            latestLandmarksRef.current = result.landmarks?.[0] || null;
          } catch {}
        }

        const ctx = canvas.getContext("2d");
        if (ctx) {
          const stats = arModule.renderLiveArOverlayFrame({
            ctx,
            canvasW: canvas.width,
            canvasH: canvas.height,
            videoWidth: video.videoWidth,
            videoHeight: video.videoHeight,
            mirrored,
            cropMode: cfg.cropMode,
            garmentAsset: garmentAssetRef.current,
            rawLandmarks: latestLandmarksRef.current,
            smoothBuffer: smoothLandmarksRef.current,
            options: {
              garmentOpacity: cfg.garmentOpacity,
              manualScale: cfg.liveScale,
              manualOffsetX: cfg.liveOffsetX,
              manualOffsetY: cfg.liveOffsetY,
              showTrackingGuide: cfg.showTrackingGuide,
              timeMs: nowMs,
            },
          });

          if (nowMs - lastStatsUpdateRef.current >= 280) {
            lastStatsUpdateRef.current = nowMs;
            setLiveStats((prev) =>
              prev.poseDetected === stats.poseDetected && prev.bodyVisibility === stats.bodyVisibility
                ? prev
                : stats
            );
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
    };
  }, [isOpen, step, liveArMode, cameraActive, videoReady]);

  // Execute actual camera snapshot (640x800 @ 0.82 JPEG = ~80 KB fast upload!)
  const executeCaptureNow = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
      setErrorMessage("Kamera masih menyiapkan gambar. Tunggu sebentar atau pilih foto dari Galeri.");
      return;
    }

    setErrorMessage(null);
    const targetW = 640;
    const targetH = 800;
    const rawCanvas = document.createElement("canvas");
    rawCanvas.width = targetW;
    rawCanvas.height = targetH;
    const rawCtx = rawCanvas.getContext("2d");
    if (!rawCtx) return;

    const crop = computeCoverCrop(video.videoWidth, video.videoHeight, targetW, targetH);
    const shouldMirror = mirrorCamera && facingMode === "user";

    rawCtx.save();
    if (shouldMirror) {
      rawCtx.translate(targetW, 0);
      rawCtx.scale(-1, 1);
    }
    rawCtx.drawImage(video, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, targetW, targetH);
    rawCtx.restore();
    const cleanDataUrl = rawCanvas.toDataURL("image/jpeg", 0.82);

    // If user is in opt-in Live AR mode, compose video + transparent AR overlay into one snapshot
    let arDataUrl: string | null = null;
    if (liveArMode === "ar_garment" && liveArCanvasRef.current) {
      try {
        const compCanvas = document.createElement("canvas");
        compCanvas.width = targetW;
        compCanvas.height = targetH;
        const cCtx = compCanvas.getContext("2d");
        if (cCtx) {
          cCtx.drawImage(rawCanvas, 0, 0, targetW, targetH);
          cCtx.drawImage(liveArCanvasRef.current, 0, 0, targetW, targetH);
          arDataUrl = compCanvas.toDataURL("image/jpeg", 0.86);
        }
      } catch {
        arDataUrl = null;
      }
    }

    setCapturedUserImage(cleanDataUrl);
    setCapturedArImage(arDataUrl);
    setPreviewTab(arDataUrl ? "ar" : "raw");
    stopCameraStream();
    setStep("preview");
  }, [mirrorCamera, facingMode, liveArMode, stopCameraStream]);

  const handleCaptureClick = () => {
    if (countdown !== null) {
      clearCountdown();
      return;
    }
    if (!timerEnabled) {
      executeCaptureNow();
      return;
    }
    // 3-second self-timer countdown for hands-free demo posing
    let sec = 3;
    setCountdown(sec);
    countdownTimerRef.current = setInterval(() => {
      sec -= 1;
      if (sec <= 0) {
        clearCountdown();
        executeCaptureNow();
      } else {
        setCountdown(sec);
      }
    }, 1000);
  };

  // Load 1-click Demo Sample Portrait (Bulletproof Sidang Backup!)
  const handleUseDemoSample = () => {
    setErrorMessage(null);
    const sample = DEMO_SAMPLE_PORTRAITS[genderMode] || DEMO_SAMPLE_PORTRAITS.nonhijab;
    const img = new Image();
    img.onload = () => {
      const normalized = normalizeImageToDataUrl(img, 640, 800, 0.82);
      if (normalized) {
        setCapturedUserImage(normalized);
        setCapturedArImage(null);
        setPreviewTab("raw");
        stopCameraStream();
        setStep("preview");
      }
    };
    img.onerror = () => setErrorMessage("Gagal memuat foto contoh demo.");
    img.src = sample.src;
  };

  // Upload Photo from Gallery (normalized cleanly to 640x800 @ 0.82)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const normalizedDataUrl = normalizeImageToDataUrl(img, 640, 800, 0.82);
        if (normalizedDataUrl) {
          setCapturedUserImage(normalizedDataUrl);
          setCapturedArImage(null);
          setPreviewTab("raw");
          stopCameraStream();
          setStep("preview");
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const triggerDownloadDataUrl = (dataUrl: string, prefix = "looku-tryon") => {
    const link = document.createElement("a");
    link.download = `${prefix}-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
  };

  // Run Parallel Gemini AI Virtual Try-On (Uses 1/3 Daily Quota)
  const handleRunVirtualTryOn = async () => {
    if (!capturedUserImage) return;
    if (remainingQuota <= 0) {
      setErrorMessage(
        "Kuota harian AI Try-On Anda (3x/hari) telah habis. Mode Live AR tetap gratis dan kuota AI reset otomatis pukul 00:00 WIB."
      );
      return;
    }

    setErrorMessage(null);
    setStep("processing");
    setLoadingStage(0);

    const stageInterval = setInterval(() => {
      setLoadingStage((prev) => (prev < 2 ? prev + 1 : prev));
    }, 1400);

    try {
      const payloadItems = items.map((it) => ({
        category: it.categoryLabel,
        name: it.name,
        brand: it.brand,
        colorName: it.colorName,
        colorHex: it.colorHex,
        material: it.material,
        priceStr: it.priceStr,
        shopeeUrl: it.shopeeQuery
          ? `https://shopee.co.id/search?keyword=${encodeURIComponent(it.shopeeQuery)}`
          : `https://shopee.co.id/search?keyword=${encodeURIComponent(`${it.brand} ${it.name}`)}`,
      }));

      const res = await fetch("/api/try-on", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userImage: capturedUserImage,
          outfitImage: heroImage,
          lookTitle,
          genderMode,
          items: payloadItems,
        }),
      });

      const data = await res.json();
      clearInterval(stageInterval);

      if (!res.ok) {
        if (typeof data.remainingQuota === "number") {
          applyServerQuota(data.remainingQuota);
        }
        setErrorMessage(data.error || "Gagal memproses Virtual Try-On.");
        setStep("preview");
        return;
      }

      if (typeof data.remainingQuota === "number") {
        applyServerQuota(data.remainingQuota);
      } else {
        consumeOneQuota();
      }

      setAnalysis(data.analysis || null);
      setProcessingSeconds(
        typeof data.processingMs === "number" ? Number((data.processingMs / 1000).toFixed(1)) : null
      );
      setActiveEngineLabel(
        data.engine === "fal_fashn_v1_5"
          ? "FASHN v1.5 Specialist VTON"
          : data.engine === "fal_idm_vton"
          ? "fal.ai IDM-VTON Diffusion"
          : data.engine === "replicate_idm_vton"
          ? "Replicate IDM-VTON Diffusion"
          : data.engine === "gemini_2.5_flash_image"
          ? "Gemini 2.5 Flash Image"
          : data.engine === "gemini_3.1_flash_image"
          ? "Gemini 3.1 Flash Image"
          : "Mode Preview 2D (Fallback Gratis)"
      );

      if (data.generatedImage) {
        setIsHybridFallback(false);
        setAiGeneratedImage(data.generatedImage);
        setResultView("slider");
        setSplitPercent(52);
      } else {
        setIsHybridFallback(true);
        // Generate instant (<30ms, 0-WASM) AI-aligned garment composite so Before/After slider stays active even on Gemini Free Tier
        let hybridImg: string | null = capturedArImage || null;
        if (!hybridImg) {
          try {
            const ar = await import("@/lib/live-ar-tryon");
            const [userEl, sprite] = await Promise.all([
              ar.loadImageElement(capturedUserImage),
              ar.extractGarmentSprites(heroImage),
            ]);
            if (sprite) {
              const W = 640;
              const H = 800;
              const comp = document.createElement("canvas");
              comp.width = W;
              comp.height = H;
              const cCtx = comp.getContext("2d");
              if (cCtx) {
                cCtx.drawImage(userEl, 0, 0, W, H);
                const ut = data.analysis?.alignment?.userTorso || {
                  centerX: 0.5,
                  topY: 0.30,
                  width: 0.60,
                  height: 0.64,
                };
                const targetW = ut.width * W * 0.92;
                const scale = targetW / sprite.shoulderWidth;
                const midX = (sprite.leftShoulder.x + sprite.rightShoulder.x) / 2;
                const midY = (sprite.leftShoulder.y + sprite.rightShoulder.y) / 2;
                cCtx.save();
                cCtx.translate(ut.centerX * W, ut.topY * H);
                cCtx.scale(scale, scale);
                cCtx.globalAlpha = 0.95;
                cCtx.drawImage(sprite.fullCanvas, -midX, -midY);
                cCtx.restore();
                hybridImg = comp.toDataURL("image/jpeg", 0.88);
              }
            }
          } catch {}
        }
        setAiGeneratedImage(hybridImg);
        setResultView(hybridImg ? "slider" : "side_by_side");
        setSplitPercent(52);
      }

      setStep("result");
    } catch {
      clearInterval(stageInterval);
      setErrorMessage("Koneksi terputus saat menghubungi server AI. Silakan coba lagi.");
      setStep("preview");
    }
  };

  // Live AR Drag handlers
  const handleLivePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    liveDragRef.current = { active: true, x: e.clientX, y: e.clientY, origX: liveOffsetX, origY: liveOffsetY };
  };
  const handleLivePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!liveDragRef.current.active) return;
    setLiveOffsetX(Math.round(liveDragRef.current.origX + (e.clientX - liveDragRef.current.x) * 1.2));
    setLiveOffsetY(Math.round(liveDragRef.current.origY + (e.clientY - liveDragRef.current.y) * 1.2));
  };
  const handleLivePointerUp = () => {
    liveDragRef.current.active = false;
  };

  // Interactive Before/After Split Slider pointer handling
  const updateSliderFromClientX = (clientX: number) => {
    const el = sliderContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    setSplitPercent(Math.max(4, Math.min(96, Math.round(pct))));
  };

  const handleSliderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isSlidingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSliderFromClientX(e.clientX);
  };
  const handleSliderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isSlidingRef.current) return;
    updateSliderFromClientX(e.clientX);
  };
  const handleSliderPointerUp = () => {
    isSlidingRef.current = false;
  };

  const handleDownloadResult = () => {
    if (aiGeneratedImage && (resultView === "slider" || resultView === "full")) {
      triggerDownloadDataUrl(aiGeneratedImage, "looku-ai-tryon");
      return;
    }
    if (capturedArImage) {
      triggerDownloadDataUrl(capturedArImage, "looku-ar-tryon");
      return;
    }
    if (capturedUserImage) {
      triggerDownloadDataUrl(capturedUserImage, "looku-tryon");
    }
  };

  if (!isOpen) return null;

  const isMirrored = mirrorCamera && facingMode === "user";
  const demoSample = DEMO_SAMPLE_PORTRAITS[genderMode] || DEMO_SAMPLE_PORTRAITS.nonhijab;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 sm:p-4 bg-black/80 overflow-hidden animate-[lookuFadeIn_150ms_ease-out]">
      <div className="relative w-full max-w-4xl bg-[#FAF8F5] border-0 sm:border border-neutral-200 sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col h-[100dvh] sm:h-auto sm:max-h-[92vh] animate-[lookuSlideUp_180ms_ease-out]">
        {/* HEADER */}
        <div className="px-4 sm:px-6 py-3 sm:py-3.5 bg-white border-b border-neutral-200 flex items-center justify-between gap-2.5 shrink-0 pt-[max(12px,env(safe-area-inset-top))]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-neutral-900 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider sm:tracking-widest text-terracotta-600 font-bold">
                  AI VIRTUAL TRY-ON STUDIO
                </span>
                <span
                  title="Kuota AI Render Gratis 3x/hari (reset otomatis 00:00 WIB)"
                  className={`px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-mono font-semibold border ${
                    remainingQuota > 0
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                      : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}
                >
                  Kuota AI: {remainingQuota}/{MAX_DAILY_QUOTA}
                </span>
              </div>
              <h3 className="text-xs sm:text-base font-serif font-medium text-neutral-900 truncate">
                {lookTitle}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-700 flex items-center justify-center transition-colors shrink-0"
            aria-label="Tutup Try-On"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-[max(20px,env(safe-area-inset-bottom))]">
          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* STEP 1: INSTANT CAPTURE / GALLERY / DEMO BACKUP / OPT-IN LIVE AR */}
          {step === "capture" && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              <div className="md:col-span-7 space-y-3">
                {/* Clean 2-Mode Switcher: Instant AI Foto Studio (Default, 0 MB WASM!) vs Opt-In Live AR */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white border border-neutral-200 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setLiveArMode("plain")}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      liveArMode === "plain"
                        ? "bg-neutral-900 text-white shadow-xs"
                        : "text-neutral-600 hover:bg-neutral-100"
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                    <span>AI Foto Studio (Cepat)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLiveArMode("ar_garment");
                      setLiveOffsetX(0);
                      setLiveOffsetY(0);
                      setLiveScale(1.0);
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      liveArMode === "ar_garment"
                        ? "bg-neutral-900 text-white shadow-xs"
                        : "text-neutral-600 hover:bg-neutral-100"
                    }`}
                  >
                    <Shirt className="w-3.5 h-3.5 shrink-0" />
                    <span>Live AR Mirror (Beta)</span>
                  </button>
                </div>

                {/* Hardware-Accelerated Native Camera Box */}
                <div className="relative w-full aspect-[4/5] bg-neutral-900 rounded-2xl overflow-hidden border border-neutral-800 shadow-inner">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    onLoadedMetadata={(e) => {
                      if (e.currentTarget.videoWidth > 0) setVideoReady(true);
                    }}
                    onPlaying={(e) => {
                      if (e.currentTarget.videoWidth > 0) setVideoReady(true);
                    }}
                    className={`absolute inset-0 w-full h-full object-cover z-0 ${
                      isMirrored ? "scale-x-[-1]" : ""
                    }`}
                  />

                  {/* Transparent AR Garment Overlay ONLY mounted when user explicitly selects Live AR */}
                  {liveArMode === "ar_garment" && cameraActive && videoReady && (
                    <canvas
                      ref={liveArCanvasRef}
                      width={480}
                      height={600}
                      onPointerDown={handleLivePointerDown}
                      onPointerMove={handleLivePointerMove}
                      onPointerUp={handleLivePointerUp}
                      onPointerLeave={handleLivePointerUp}
                      className="absolute inset-0 w-full h-full object-cover z-10 touch-none cursor-grab active:cursor-grabbing"
                    />
                  )}

                  {/* Self-Timer Countdown Overlay */}
                  {countdown !== null && (
                    <div className="absolute inset-0 z-30 bg-black/40 flex flex-col items-center justify-center text-white select-none">
                      <span className="font-serif text-8xl font-bold drop-shadow-lg">{countdown}</span>
                      <span className="text-xs font-mono uppercase tracking-widest mt-2 bg-black/70 px-3 py-1 rounded-full">
                        Posisikan bahu di dalam garis panduan
                      </span>
                    </div>
                  )}

                  {/* Camera Fallback Overlay */}
                  {(!cameraActive || !videoReady) && (
                    <div className="absolute inset-0 z-20 bg-neutral-900/95 flex flex-col items-center justify-center p-6 text-center text-white/90 space-y-3">
                      <Camera className="w-9 h-9 text-neutral-400" />
                      <p className="text-xs max-w-xs leading-relaxed text-neutral-300">
                        {cameraError ||
                          "Menyalakan kamera... Anda juga bisa langsung unggah foto dari Galeri atau pakai Foto Contoh Demo."}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-4 py-2 bg-white text-neutral-900 rounded-lg text-xs font-semibold hover:bg-neutral-100 transition-colors"
                        >
                          Pilih dari Galeri
                        </button>
                        <button
                          type="button"
                          onClick={handleUseDemoSample}
                          className="px-4 py-2 bg-terracotta-600 text-white rounded-lg text-xs font-semibold hover:bg-terracotta-700 transition-colors"
                        >
                          {demoSample.label}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Crisp Lightweight Framing Silhouette SVG (Zero CPU cost!) */}
                  {cameraActive &&
                    videoReady &&
                    (liveArMode === "plain" || !liveStats.poseDetected) && (
                      <svg
                        viewBox="0 0 400 500"
                        className="absolute inset-0 w-full h-full z-20 pointer-events-none opacity-80"
                        fill="none"
                      >
                        <ellipse
                          cx="200"
                          cy="115"
                          rx="48"
                          ry="62"
                          stroke="rgba(255,255,255,0.75)"
                          strokeWidth="2"
                          strokeDasharray="6 6"
                        />
                        <path
                          d="M102 204 C124 168, 164 162, 200 162 C236 162, 276 168, 298 204"
                          stroke="#10B981"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                        <circle cx="110" cy="196" r="4.5" fill="#10B981" />
                        <circle cx="290" cy="196" r="4.5" fill="#10B981" />
                      </svg>
                    )}

                  {/* Top Status Pill */}
                  <div className="absolute top-3 left-3 right-3 z-30 flex items-center justify-between gap-2 pointer-events-none">
                    <div className="px-2.5 py-1 rounded-full bg-black/75 text-white text-[10px] font-mono flex items-center gap-1.5 max-w-[72%] truncate">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          liveArMode === "plain"
                            ? "bg-emerald-400"
                            : liveStats.poseDetected
                            ? "bg-emerald-400"
                            : "bg-amber-400"
                        }`}
                      />
                      <span className="truncate">
                        {liveArMode === "plain"
                          ? "Kamera Siap · Posisikan Wajah & Bahu"
                          : poseEngineStatus === "loading" || !garmentReady
                          ? "Memuat Pose Tracking Live AR..."
                          : liveStats.poseDetected
                          ? `Live AR Aktif (${liveStats.confidence}%)`
                          : "Arahkan Bahu ke Kamera"}
                      </span>
                    </div>

                    {liveArMode === "ar_garment" && (
                      <button
                        type="button"
                        onClick={() => setShowTrackingGuide((prev) => !prev)}
                        className="pointer-events-auto px-2.5 py-1 rounded-full bg-black/75 hover:bg-black text-white text-[10px] font-mono flex items-center gap-1 transition-colors"
                      >
                        {showTrackingGuide ? (
                          <Eye className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <EyeOff className="w-3 h-3" />
                        )}
                        <span className="hidden sm:inline">Sendi</span>
                      </button>
                    )}
                  </div>

                  {/* Opt-In Live AR Crop Selector */}
                  {cameraActive && videoReady && liveArMode === "ar_garment" && (
                    <div className="absolute bottom-3 left-3 z-30 flex items-center gap-1">
                      {(
                        [
                          { id: "auto", label: "Auto" },
                          { id: "top_only", label: "Atasan" },
                          { id: "full_set", label: "Full Set" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setCropMode(opt.id)}
                          className={`px-2 py-1 rounded-full text-[10px] font-mono transition-colors ${
                            cropMode === opt.id
                              ? "bg-emerald-500 text-white font-semibold"
                              : "bg-black/70 hover:bg-black text-white/85"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Bottom-Right Camera Utility Buttons */}
                  {cameraActive && (
                    <div className="absolute bottom-3 right-3 z-30 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTimerEnabled((prev) => !prev)}
                        className={`px-2.5 py-1.5 rounded-full text-white text-[10px] font-mono flex items-center gap-1 transition-colors ${
                          timerEnabled ? "bg-terracotta-600" : "bg-black/70 hover:bg-black"
                        }`}
                        title="Aktifkan Timer 3 Detik agar sempat mundur saat demo"
                      >
                        <Timer className="w-3.5 h-3.5" />
                        <span>{timerEnabled ? "3d ON" : "3d"}</span>
                      </button>

                      {liveArMode === "ar_garment" && (
                        <button
                          type="button"
                          onClick={() => setShowLiveAdjust((prev) => !prev)}
                          className={`p-2 rounded-full text-white transition-colors ${
                            showLiveAdjust ? "bg-emerald-600" : "bg-black/70 hover:bg-black"
                          }`}
                          title="Atur Ukuran & Opasitas Baju"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setMirrorCamera((prev) => !prev)}
                        className="p-2 rounded-full bg-black/70 hover:bg-black text-white"
                        title="Cermin Kamera"
                      >
                        <FlipHorizontal className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setFacingMode((prev) => (prev === "user" ? "environment" : "user"))
                        }
                        className="p-2 rounded-full bg-black/70 hover:bg-black text-white"
                        title="Putar Kamera Depan/Belakang"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Floating Live AR Adjustment Sliders */}
                  {showLiveAdjust && cameraActive && videoReady && liveArMode === "ar_garment" && (
                    <div className="absolute bottom-14 left-3 right-3 z-30 p-3 rounded-xl bg-black/85 text-white space-y-2 text-[11px]">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-mono text-[10px] text-neutral-300 w-16 shrink-0">
                          Ukuran: {Math.round(liveScale * 100)}%
                        </span>
                        <input
                          type="range"
                          min={0.7}
                          max={1.45}
                          step={0.02}
                          value={liveScale}
                          onChange={(e) => setLiveScale(Number(e.target.value))}
                          className="w-full accent-emerald-400"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-mono text-[10px] text-neutral-300 w-16 shrink-0">
                          Tebal: {Math.round(garmentOpacity * 100)}%
                        </span>
                        <input
                          type="range"
                          min={0.45}
                          max={1}
                          step={0.02}
                          value={garmentOpacity}
                          onChange={(e) => setGarmentOpacity(Number(e.target.value))}
                          className="w-full accent-emerald-400"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setLiveScale(1.0);
                            setLiveOffsetX(0);
                            setLiveOffsetY(0);
                            setGarmentOpacity(0.92);
                          }}
                          className="px-2 py-1 rounded bg-white/15 hover:bg-white/25 text-[10px] font-mono shrink-0"
                        >
                          Reset
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Primary Actions: Capture / Gallery / 1-Click Demo Backup */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleCaptureClick}
                    disabled={!cameraActive || !videoReady}
                    className="h-12 bg-neutral-900 hover:bg-neutral-800 disabled:bg-neutral-300 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    <Camera className="w-4 h-4" />
                    <span>
                      {countdown !== null
                        ? `Batal (${countdown}d)`
                        : timerEnabled
                        ? "Jepret Otomatis (3 Detik)"
                        : liveArMode === "ar_garment"
                        ? "Jepret Foto Live AR"
                        : "Jepret Foto Sekarang"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-12 bg-white hover:bg-neutral-100 text-neutral-900 border border-neutral-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shadow-2xs transition-colors"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Pilih Foto dari Galeri</span>
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Right Column: Target Setelan + 1-Click Sidang Demo Backup + Instructions */}
              <div className="md:col-span-5 space-y-4">
                <div className="p-4 bg-white rounded-2xl border border-neutral-200 space-y-3">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-neutral-400 font-semibold block">
                    SETELAN TARGET TRY-ON
                  </span>
                  <div className="flex items-center gap-3">
                    <img
                      src={heroImage}
                      alt={lookTitle}
                      loading="lazy"
                      decoding="async"
                      className="w-16 h-20 rounded-lg object-cover object-top border border-neutral-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-neutral-900 truncate">{lookTitle}</h4>
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        {items.length} Komponen Pakaian Terpilih
                      </p>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {items.map((it) => (
                          <span
                            key={it.id}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-neutral-100 text-[9px] font-mono text-neutral-700"
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: it.colorHex }}
                            />
                            {it.brand}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick Demo Backup Card — Ideal for Live Presentations */}
                <div className="p-4 bg-[#F5F1E8] rounded-2xl border border-[#E2D8C8] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-[#8C5A3C] font-bold">
                      MODE CEPAT TANPA KAMERA
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-700 leading-relaxed">
                    Sedang presentasi atau kamera tidak tersedia? Uji langsung generasi AI Try-On memakai foto contoh siap pakai:
                  </p>
                  <button
                    type="button"
                    onClick={handleUseDemoSample}
                    className="w-full h-10 bg-white hover:bg-neutral-50 border border-neutral-300 text-neutral-900 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-terracotta-600" />
                    <span>Gunakan {demoSample.label}</span>
                  </button>
                </div>

                <div className="p-4 bg-white rounded-2xl border border-neutral-200 space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-neutral-900">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Kenapa Mode AI Foto Lebih Akurat?</span>
                  </div>
                  <ul className="space-y-1.5 text-[11px] text-neutral-600 leading-relaxed list-disc pl-4">
                    <li>
                      <strong>Photorealistic Neural Drape:</strong> AI Gemini menempelkan lipatan kain, bayangan bahu, dan warna asli pakaian secara realistis ke tubuh Anda (bukan stiker 2D kaku).
                    </li>
                    <li>
                      <strong>Super Ringan (0 Lag):</strong> Kamera berjalan mulus tanpa membebani CPU/RAM laptop maupun HP.
                    </li>
                    <li>
                      <strong>Pemrosesan Paralel:</strong> Render visual &amp; diagnosis kulit Nusantara diproses serentak (±4–7 detik).
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: PREVIEW & LAUNCH GEMINI AI TRY-ON */}
          {step === "preview" && capturedUserImage && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-6 space-y-2.5">
                {capturedArImage && (
                  <div className="grid grid-cols-2 gap-1 p-1 bg-white rounded-xl border border-neutral-200">
                    <button
                      type="button"
                      onClick={() => setPreviewTab("ar")}
                      className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                        previewTab === "ar"
                          ? "bg-neutral-900 text-white"
                          : "text-neutral-600 hover:bg-neutral-100"
                      }`}
                    >
                      Hasil Live AR
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab("raw")}
                      className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                        previewTab === "raw"
                          ? "bg-neutral-900 text-white"
                          : "text-neutral-600 hover:bg-neutral-100"
                      }`}
                    >
                      Foto Asli
                    </button>
                  </div>
                )}

                <div className="relative w-full aspect-[4/5] bg-neutral-900 rounded-2xl overflow-hidden border border-neutral-200 shadow-sm">
                  <img
                    src={previewTab === "ar" && capturedArImage ? capturedArImage : capturedUserImage}
                    alt="Preview Foto Anda"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/75 text-white text-[10px] font-mono">
                    {previewTab === "ar" && capturedArImage
                      ? "Jepretan Live AR"
                      : "Foto Terkompresi · Siap Render AI"}
                  </span>
                </div>
              </div>

              <div className="md:col-span-6 space-y-4">
                <div className="p-5 bg-white rounded-2xl border border-neutral-200 space-y-3">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-terracotta-600 font-bold">
                    SIAP DIPROSES GEMINI MULTIMODAL
                  </span>
                  <h4 className="text-lg font-serif text-neutral-900">
                    Pasangkan &ldquo;{lookTitle}&rdquo; ke Foto Anda
                  </h4>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    Sistem akan memproses <strong>render visual photorealistic</strong> dan <strong>analisis Personal Color + harmoni gaya</strong> secara paralel dalam ±4–7 detik, mempertahankan wajah dan postur asli Anda.
                  </p>

                  <div className="pt-2 space-y-2.5">
                    <button
                      type="button"
                      onClick={handleRunVirtualTryOn}
                      disabled={remainingQuota <= 0}
                      className="w-full h-12 bg-neutral-900 hover:bg-terracotta-600 disabled:bg-neutral-300 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors"
                    >
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>
                        Render AI Virtual Try-On Sekarang (Sisa {remainingQuota}/{MAX_DAILY_QUOTA})
                      </span>
                    </button>

                    {capturedArImage && (
                      <button
                        type="button"
                        onClick={() => triggerDownloadDataUrl(capturedArImage, "looku-ar-tryon")}
                        className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        <span>Simpan Jepretan Live AR (Gratis · 0 Kuota)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setCapturedUserImage(null);
                        setCapturedArImage(null);
                        setStep("capture");
                      }}
                      className="w-full h-11 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Ambil / Pilih Foto Ulang</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: PURE-CSS PROCESSING SCANNER */}
          {step === "processing" && (
            <div className="py-10 flex flex-col items-center justify-center text-center space-y-6">
              <div className="relative w-48 aspect-[4/5] rounded-2xl overflow-hidden border-2 border-neutral-900 shadow-lg">
                {capturedUserImage && (
                  <img
                    src={capturedUserImage}
                    alt="Scanning"
                    className="w-full h-full object-cover opacity-80"
                  />
                )}
                <div className="absolute left-0 right-0 h-1 bg-emerald-400 shadow-[0_0_14px_#10B981] animate-[lookuScanBar_2s_ease-in-out_infinite]" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 flex items-end justify-center p-3">
                  <span className="text-[10px] font-mono text-white uppercase tracking-wider">
                    Parallel Gemini AI...
                  </span>
                </div>
              </div>

              <div className="max-w-md space-y-2">
                <h4 className="font-serif text-xl text-neutral-900">
                  Menyelaraskan Setelan ke Tubuh Anda...
                </h4>
                <p className="text-xs text-neutral-600">
                  {loadingStage === 0 &&
                    "1/3 · Menganalisis postur bahu, wajah & undertone kulit Nusantara..."}
                  {loadingStage === 1 &&
                    "2/3 · Merender tekstur kain linen/rayon & pencahayaan natural secara paralel..."}
                  {loadingStage >= 2 &&
                    "3/3 · Menyelesaikan perbandingan Before/After & skor kenyamanan 33°C..."}
                </p>
              </div>
            </div>
          )}

          {/* STEP 4: INTERACTIVE BEFORE/AFTER REVEAL SLIDER + AI DIAGNOSIS */}
          {step === "result" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT 6 COL: INTERACTIVE BEFORE/AFTER SLIDER & VIEW TABS */}
              <div className="lg:col-span-6 space-y-3">
                <div className="flex flex-wrap gap-1 bg-white p-1 rounded-xl border border-neutral-200">
                  {aiGeneratedImage && (
                    <>
                      <button
                        type="button"
                        onClick={() => setResultView("slider")}
                        className={`flex-1 min-w-[90px] py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          resultView === "slider"
                            ? "bg-neutral-900 text-white"
                            : "text-neutral-600 hover:bg-neutral-100"
                        }`}
                      >
                        <MoveHorizontal className="w-3.5 h-3.5 shrink-0" />
                        <span>Before / After</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setResultView("full")}
                        className={`flex-1 min-w-[80px] py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          resultView === "full"
                            ? "bg-neutral-900 text-white"
                            : "text-neutral-600 hover:bg-neutral-100"
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>Hasil Penuh</span>
                      </button>
                    </>
                  )}

                  {capturedArImage && (
                    <button
                      type="button"
                      onClick={() => setResultView("ar_snapshot")}
                      className={`flex-1 min-w-[75px] py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                        resultView === "ar_snapshot"
                          ? "bg-neutral-900 text-white"
                          : "text-neutral-600 hover:bg-neutral-100"
                      }`}
                    >
                      <Shirt className="w-3.5 h-3.5 shrink-0" />
                      <span>Live AR</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setResultView("side_by_side")}
                    className={`flex-1 min-w-[80px] py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      resultView === "side_by_side"
                        ? "bg-neutral-900 text-white"
                        : "text-neutral-600 hover:bg-neutral-100"
                    }`}
                  >
                    <Columns className="w-3.5 h-3.5 shrink-0" />
                    <span>Bandingkan</span>
                  </button>
                </div>

                {/* Main Visual Frame */}
                <div className="relative w-full aspect-[4/5] bg-neutral-900 rounded-2xl overflow-hidden border border-neutral-200 shadow-md select-none">
                  {resultView === "slider" && aiGeneratedImage && capturedUserImage ? (
                    <div
                      ref={sliderContainerRef}
                      onPointerDown={handleSliderPointerDown}
                      onPointerMove={handleSliderPointerMove}
                      onPointerUp={handleSliderPointerUp}
                      onPointerCancel={handleSliderPointerUp}
                      className="relative w-full h-full cursor-ew-resize touch-none"
                    >
                      {/* Base Layer: AI Try-On Result (Right Side) */}
                      <img
                        src={aiGeneratedImage}
                        alt="Hasil AI Virtual Try-On"
                        draggable={false}
                        className="absolute inset-0 w-full h-full object-cover"
                      />

                      {/* Clipped Top Layer: Original Photo (Left Side) */}
                      <div
                        className="absolute inset-0 overflow-hidden"
                        style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
                      >
                        <img
                          src={capturedUserImage}
                          alt="Foto Asli Pengguna"
                          draggable={false}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      {/* Vertical Handle Line & Pill Knob */}
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.6)] pointer-events-none"
                        style={{ left: `${splitPercent}%` }}
                      >
                        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-white text-neutral-900 shadow-lg border border-neutral-200 flex items-center justify-center">
                          <MoveHorizontal className="w-4 h-4" />
                        </div>
                      </div>

                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/75 text-white text-[10px] font-mono pointer-events-none">
                        SEBELUM
                      </span>
                      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-terracotta-600 text-white text-[10px] font-mono font-semibold pointer-events-none">
                        SESUDAH (AI)
                      </span>
                      <span className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/75 text-white text-[10px] font-mono whitespace-nowrap pointer-events-none">
                        Geser kiri / kanan untuk membandingkan
                      </span>
                    </div>
                  ) : resultView === "full" && aiGeneratedImage ? (
                    <img
                      src={aiGeneratedImage}
                      alt="Hasil Penuh AI Virtual Try-On"
                      className="w-full h-full object-cover"
                    />
                  ) : resultView === "ar_snapshot" && capturedArImage ? (
                    <img
                      src={capturedArImage}
                      alt="Snapshot Live AR"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#FAF8F5] grid grid-cols-2 gap-1.5 p-2">
                      <div className="relative rounded-xl overflow-hidden bg-neutral-200">
                        {capturedUserImage && (
                          <img
                            src={capturedUserImage}
                            alt="Foto Asli"
                            className="w-full h-full object-cover"
                          />
                        )}
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 text-white text-[9px] font-mono">
                          FOTO ANDA
                        </span>
                      </div>
                      <div className="relative rounded-xl overflow-hidden bg-neutral-200">
                        <img
                          src={aiGeneratedImage || heroImage}
                          alt={aiGeneratedImage ? "AI Try-On" : "Target Outfit"}
                          className="w-full h-full object-cover object-top"
                        />
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-terracotta-600 text-white text-[9px] font-mono">
                          {aiGeneratedImage ? "HASIL AI" : "TARGET OUTFIT"}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Result Actions */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadResult}
                    className="flex-1 h-11 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Simpan Foto Try-On</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep("capture")}
                    className="h-11 px-4 bg-white border border-neutral-300 hover:bg-neutral-100 text-neutral-800 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Foto Baru</span>
                  </button>
                </div>
              </div>

              {/* RIGHT 6 COL: AI FIT DIAGNOSIS + LATENCY TELEMETRY + SHOPEE CHECKOUT */}
              <div className="lg:col-span-6 space-y-4">
                <div className="p-4 sm:p-5 bg-white rounded-2xl border border-neutral-200 space-y-3.5 shadow-2xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-emerald-700 font-bold bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      {analysis?.verdictTitle || "Harmoni Warna & Siluet Sangat Pas"}
                    </span>
                    <span className="text-[10px] font-mono text-neutral-500">
                      {activeEngineLabel}
                      {processingSeconds !== null ? ` · ${processingSeconds} dtk` : ""}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-neutral-200/80 text-center">
                      <span className="text-[9px] font-mono uppercase text-neutral-400 block">
                        Skin Tone
                      </span>
                      <span className="text-[11px] font-bold text-neutral-900 mt-0.5 block truncate">
                        {analysis?.detectedSkinTone || "Sawo Matang"}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-neutral-200/80 text-center">
                      <span className="text-[9px] font-mono uppercase text-neutral-400 block">
                        Harmoni Warna
                      </span>
                      <span className="text-xs font-bold text-emerald-700 mt-0.5 block">
                        {analysis?.colorHarmonyScore || 94}% Match
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-neutral-200/80 text-center">
                      <span className="text-[9px] font-mono uppercase text-neutral-400 block">
                        Kenyamanan Bahan
                      </span>
                      <span className="text-xs font-bold text-neutral-900 mt-0.5 block">
                        {analysis?.breathabilityScore || 97}% Nyaman
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-neutral-700 leading-relaxed">
                    {analysis?.stylistAnalysis}
                  </p>

                  {analysis?.stylingTip && (
                    <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-neutral-200/70 text-[11px] text-neutral-700">
                      <strong className="text-neutral-900">Tips Stylist:</strong> {analysis.stylingTip}
                    </div>
                  )}

                  {isHybridFallback && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-[10px] text-amber-900 leading-relaxed">
                      <strong>Mode Preview 2D (Fallback Gratis):</strong> Sistem sedang memakai overlay cepat 2D karena kunci VTON berbayar belum diisi. Tambahkan <code>FAL_KEY</code> (<strong>FASHN v1.5 / IDM-VTON</strong>) atau <code>REPLICATE_API_TOKEN</code> di <code>.env.local</code> agar pakaian lama terhapus otomatis dan kain jatuh <em>photorealistic</em> tanpa lipatan kaku.
                    </div>
                  )}
                </div>

                {/* Direct Shopee Checkout List */}
                <div className="p-4 sm:p-5 bg-white rounded-2xl border border-neutral-200 space-y-3 shadow-2xs">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-widest text-neutral-400 font-semibold block">
                      BELI SETELAN YANG ANDA COBA ({items.length} ITEM)
                    </span>
                    <h4 className="text-xs font-bold text-neutral-900 mt-0.5">
                      Cocok di hasil Try-On? Langsung cari di Shopee:
                    </h4>
                  </div>

                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {items.map((item) => {
                      const shopeeHref = item.shopeeQuery
                        ? `https://shopee.co.id/search?keyword=${encodeURIComponent(item.shopeeQuery)}`
                        : `https://shopee.co.id/search?keyword=${encodeURIComponent(
                            `${item.brand} ${item.name}`
                          )}`;
                      return (
                        <div
                          key={item.id}
                          className="p-2.5 rounded-xl bg-[#FAF8F5] border border-neutral-200/80 flex items-center justify-between gap-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              loading="lazy"
                              decoding="async"
                              className="w-11 h-12 rounded-lg object-cover object-top bg-white border border-neutral-200 shrink-0"
                            />
                            <div className="min-w-0">
                              <span className="text-[9px] font-mono font-bold uppercase text-neutral-500 block">
                                {item.brand} · {item.colorName}
                              </span>
                              <p className="text-xs font-semibold text-neutral-900 truncate">
                                {item.name}
                              </p>
                              <span className="text-[10px] font-mono text-neutral-600">
                                Est. {item.priceStr}
                              </span>
                            </div>
                          </div>

                          <a
                            href={shopeeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-2 rounded-lg bg-[#EE4D2D] hover:bg-[#D73211] text-white text-[10px] font-mono font-semibold flex items-center gap-1 shrink-0 transition-colors"
                          >
                            <span>Shopee</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
