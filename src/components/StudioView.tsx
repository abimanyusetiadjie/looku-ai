"use client";

import React, { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import {
  Lock,
  Unlock,
  RotateCw,
  ExternalLink,
  X,
  Bookmark,
  ShoppingBag,
  Store,
  SlidersHorizontal,
  ChevronRight,
  Check,
  Eye,
  Camera,
} from "lucide-react";
import { useIsMobile } from "@/hooks/useIsMobile";
import OptimizedImage from "./OptimizedImage";
import { OOTDRecommendation } from "@/lib/types";
import { getStudioCatalogPool, StudioCatalogItem } from "@/lib/studio-catalog";
import {
  StudioItem,
  SkenaVibePreset,
  TOP_POOL,
  BOTTOM_POOL,
  OUTER_POOL,
  SHOES_POOL,
  SKENA_VIBES,
  SKIN_TONES_DRAPE,
  buildSpecificOfficialSearchUrl,
  resolveAuthenticLocalDupeBrand,
  outfitItemToStudioItem,
  normalizeSkinToneId,
} from "@/lib/studio-presets";

export type { StudioItem, SkenaVibePreset };

const VirtualTryOnModal = dynamic(() => import("./VirtualTryOnModal"), { ssr: false });

interface StudioViewProps {
  initialLookId?: string | null;
  onSaveOutfit?: (outfit: OOTDRecommendation) => void;
}

export default function StudioView({ initialLookId, onSaveOutfit }: StudioViewProps) {
  const isMobile = useIsMobile(768);
  const [activeTab, setActiveTab] = useState<"mixer" | "colorlab">("mixer");
  const [selectedVibeId, setSelectedVibeId] = useState<string>("earthy_hijab");
  const [heroImageIndex, setHeroImageIndex] = useState<number>(0);
  const [customHeroImage, setCustomHeroImage] = useState<string | null>(null);
  const [customLookTitle, setCustomLookTitle] = useState<string | null>(null);
  const [customLookTag, setCustomLookTag] = useState<string | null>(null);
  const [customModelSpec, setCustomModelSpec] = useState<{
    height: string;
    size: string;
    silhouette: string;
    keyFabric: string;
  } | null>(null);

  const [genderMode, setGenderMode] = useState<"hijab" | "nonhijab" | "pria">("hijab");
  const [weatherMode, setWeatherMode] = useState<"hot" | "ac" | "rainy" | "mild">("hot");
  const [selectedSkinToneId, setSelectedSkinToneId] = useState<string>("sawo-matang");

  // Sinkronisasi rona kulit pengguna secara live dari localStorage / event
  useEffect(() => {
    const syncTone = () => {
      if (typeof window !== "undefined") {
        try {
          const stored = localStorage.getItem("looku_personal_color");
          if (stored) {
            setSelectedSkinToneId(normalizeSkinToneId(stored));
          }
        } catch (e) {
          console.warn("Failed to sync tone", e);
        }
      }
    };
    syncTone();
    window.addEventListener("looku_personal_color_updated", syncTone);
    window.addEventListener("storage", syncTone);
    return () => {
      window.removeEventListener("looku_personal_color_updated", syncTone);
      window.removeEventListener("storage", syncTone);
    };
  }, []);

  const handleSelectStudioSkinTone = (toneId: string, toneName: string) => {
    setSelectedSkinToneId(toneId);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("looku_personal_color", toneId);
        window.dispatchEvent(new Event("looku_personal_color_updated"));
        window.dispatchEvent(new Event("storage"));
      } catch (e) {
        console.warn("Failed to save tone", e);
      }
    }
    triggerToast(`Undertone: ${toneName}`);
  };

  // State Hotspot Interaktif (Point 2: Shoppable Pins)
  const [activeHotspot, setActiveHotspot] = useState<"top" | "bottom" | "outer" | "shoes" | null>(null);

  // State 4 Slot Pakaian Aktif
  const [activeSlots, setActiveSlots] = useState<{
    top: StudioItem;
    bottom: StudioItem;
    outer: StudioItem;
    shoes: StudioItem;
  }>({
    top: TOP_POOL[0],
    bottom: BOTTOM_POOL[0],
    outer: OUTER_POOL[0],
    shoes: SHOES_POOL[0],
  });

  // Dynamic slot display: jika formula OOTD hanya berisi 2 atau 3 item asli, tampilkan sesuai jumlah aslinya!
  const [activeSlotKeys, setActiveSlotKeys] = useState<("outer" | "top" | "bottom" | "shoes")[]>([
    "outer",
    "top",
    "bottom",
    "shoes",
  ]);

  // State Penguncian Slot
  const [lockedSlots, setLockedSlots] = useState<{
    top: boolean;
    bottom: boolean;
    outer: boolean;
    shoes: boolean;
  }>({
    top: false,
    bottom: false,
    outer: false,
    shoes: false,
  });

  const [isDetailsDrawerOpen, setIsDetailsDrawerOpen] = useState(false);
  const [isVirtualTryOnOpen, setIsVirtualTryOnOpen] = useState(false);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);
  const [isShuffling, setIsShuffling] = useState(false);
  const [canvasMode, setCanvasMode] = useState<"editorial" | "modular">("editorial");
  const [pickerSlot, setPickerSlot] = useState<"top" | "bottom" | "outer" | "shoes" | null>(null);
  const [pickerSearch, setPickerSearch] = useState<string>("");

  const handleSelectCatalogItem = (catItem: StudioCatalogItem, slotKey: "top" | "bottom" | "outer" | "shoes") => {
    const pinNumbers = { outer: 1, top: 2, bottom: 3, shoes: 4 };
    const updatedItem: StudioItem = {
      id: catItem.id,
      category: slotKey,
      categoryLabel: catItem.categoryLabel,
      categoryOrder: pinNumbers[slotKey],
      pinNumber: pinNumbers[slotKey],
      brand: catItem.brand,
      dupeBrand: catItem.brand,
      officialUrl: catItem.officialUrl,
      officialPriceStr: catItem.officialPriceStr,
      name: catItem.name,
      material: catItem.material,
      breathability: catItem.breathability,
      colorName: catItem.colorName,
      colorHex: catItem.colorHex,
      price: catItem.price,
      priceStr: catItem.priceStr,
      imageUrl: catItem.imageUrl,
      shopeeQuery: catItem.name,
      tokopediaQuery: catItem.name,
      note: catItem.note,
      gender: catItem.gender,
      modest: catItem.modest,
      isHijab: catItem.isHijab,
      suitableWeather: ["hot", "ac", "rainy", "mild"],
    };

    setActiveSlots((prev) => ({
      ...prev,
      [slotKey]: updatedItem,
    }));
    setPickerSlot(null);
    setPickerSearch("");
    triggerToast(`✨ ${catItem.name} (${catItem.brand}) berhasil dipadukan!`);
  };

  // Sinkronisasi Deep-Link dari Hero/Lookbook (?vibe=... atau ?look=...) & LocalStorage
  useEffect(() => {
    const applyResolvedLook = (
      image: string,
      title: string,
      tag: string | undefined,
      outfit: OOTDRecommendation | undefined,
      modelSpec?: { height: string; size: string; silhouette: string; keyFabric: string },
      gMode?: "hijab" | "nonhijab" | "pria"
    ) => {
      if (image) setCustomHeroImage(image);
      if (title) setCustomLookTitle(title);
      if (tag) setCustomLookTag(tag);
      if (modelSpec) setCustomModelSpec(modelSpec);
      if (gMode) setGenderMode(gMode);

      if (outfit?.items && outfit.items.length > 0) {
        const topItem = outfit.items.find((i) => i.category === "atasan");
        const botItem = outfit.items.find((i) => i.category === "bawahan");
        const outItem = outfit.items.find((i) => i.category === "outer_hijab");
        const shoItem = outfit.items.find((i) => i.category === "sepatu");

        const newActiveKeys: ("outer" | "top" | "bottom" | "shoes")[] = [];
        if (outItem) newActiveKeys.push("outer");
        if (topItem) newActiveKeys.push("top");
        if (botItem) newActiveKeys.push("bottom");
        if (shoItem) newActiveKeys.push("shoes");

        setActiveSlotKeys(newActiveKeys.length > 0 ? newActiveKeys : ["top", "bottom"]);

        setActiveSlots((prev) => ({
          top: topItem ? outfitItemToStudioItem(topItem, "top", TOP_POOL[0], image) : prev.top,
          bottom: botItem ? outfitItemToStudioItem(botItem, "bottom", BOTTOM_POOL[0], image) : prev.bottom,
          outer: outItem ? outfitItemToStudioItem(outItem, "outer", OUTER_POOL[0], image) : prev.outer,
          shoes: shoItem ? outfitItemToStudioItem(shoItem, "shoes", SHOES_POOL[0], image) : prev.shoes,
        }));
      }
    };

    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      const vibeParam = p.get("vibe");
      if (vibeParam) {
        const matchedVibe = SKENA_VIBES.find((v) => v.id === vibeParam);
        if (matchedVibe) {
          handleSelectSkenaVibe(matchedVibe);
          return;
        }
      }
    }

    // 1. Prioritas Utama: URL param look & tryon trigger
    let targetId = initialLookId;
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      if (!targetId) targetId = p.get("look");
      if (p.get("tryon") === "true") {
        setIsVirtualTryOnOpen(true);
      }
    }

    if (targetId) {
      const matchedVibeById = SKENA_VIBES.find((v) => v.id === targetId);
      if (matchedVibeById) {
        handleSelectSkenaVibe(matchedVibeById);
        return;
      }

      import("@/lib/presets")
        .then(({ resolveLookForStudio }) => {
          const resolved = resolveLookForStudio(targetId!);
          if (resolved) {
            applyResolvedLook(
              resolved.image,
              resolved.title,
              resolved.tag,
              resolved.outfit,
              resolved.modelSpec,
              resolved.genderMode
            );
            triggerToast(`Formula '${resolved.title}' berhasil dimuat.`);
          }
        })
        .catch(() => {});
      return;
    }

    // 2. Prioritas Kedua: Storage Sync dari klik Lookbook
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("looku_selected_studio_look");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && (parsed.image || parsed.title)) {
            if (!targetId || targetId === parsed.lookId || targetId === parsed.outfitId) {
              const isPria = parsed.tag?.toUpperCase() === "MENSWEAR" || parsed.category?.toLowerCase().includes("pria");
              const isHijab = parsed.tag?.toUpperCase().includes("HIJAB") || parsed.outfit?.modestFriendly;
              const gMode = isPria ? "pria" : isHijab ? "hijab" : "nonhijab";
              const topItem = parsed.outfit?.items?.find((i: any) => i.category === "atasan");

              applyResolvedLook(
                parsed.image,
                parsed.title,
                parsed.tag,
                parsed.outfit,
                {
                  height: isPria ? "175 cm" : isHijab ? "160 cm" : "162 cm",
                  size: "M (Model Fit)",
                  silhouette: parsed.vibe || "Modern Minimalist",
                  keyFabric: topItem?.material || "Katun Rayon & Linen",
                },
                gMode
              );
              triggerToast(`Formula '${parsed.title}' berhasil dimuat.`);
            }
          }
        }
      } catch (e) {
        console.warn("Failed to read studio look from localStorage", e);
      }
    }
  }, [initialLookId]);

  const triggerToast = (msg: string) => {
    setFeedbackToast(msg);
    setTimeout(() => {
      setFeedbackToast((current) => (current === msg ? null : current));
    }, 2800);
  };

  const filterPoolByContext = (
    pool: StudioItem[],
    slotKey: "top" | "bottom" | "outer" | "shoes",
    gMode: "hijab" | "nonhijab" | "pria",
    wMode: "hot" | "ac" | "rainy" | "mild"
  ): StudioItem[] => {
    // 1. Filter wajib berdasarkan Gender & penguncian komponen Hijab pada mode Modest/Hijab
    const genderFiltered = pool.filter((item) => {
      if (slotKey === "outer") {
        // Saat mode Modest / Hijab aktif, slot ke-3 (outer) WAJIB mempertahankan komponen Hijab
        if (gMode === "hijab") return Boolean(item.isHijab);
        // Saat mode non-hijab atau pria, hanya tampilkan outerwear non-hijab
        return !item.isHijab;
      }
      if (gMode === "hijab" && !item.modest && item.gender === "female") return false;
      if (gMode === "pria" && item.gender === "female") return false;
      if (gMode === "nonhijab" && item.gender === "male") return false;
      return true;
    });

    const basePool = genderFiltered.length > 0 ? genderFiltered : pool;

    // 2. Prioritaskan item yang sesuai dengan suhu weatherMode aktif (33°C Hot, 22°C AC, 25°C Rainy, 29°C Mild)
    const weatherMatched = basePool.filter((item) => item.suitableWeather?.includes(wMode));
    if (weatherMatched.length > 1) {
      return weatherMatched;
    }
    if (weatherMatched.length === 1 && basePool.length > 1) {
      // Tempatkan item yang paling cocok dengan cuaca di urutan pertama diikuti opsi kompatibel lainnya
      return [weatherMatched[0], ...basePool.filter((i) => i.id !== weatherMatched[0].id)];
    }
    return basePool;
  };

  const handleChangeGenderMode = () => {
    const nextG: "hijab" | "nonhijab" | "pria" =
      genderMode === "hijab" ? "nonhijab" : genderMode === "nonhijab" ? "pria" : "hijab";
    setGenderMode(nextG);

    // Pastikan slot Hijab terjaga saat masuk ke mode Modest Hijab, atau diganti outer saat keluar dari mode Hijab
    setActiveSlots((prev) => {
      let nextOuter = prev.outer;
      if (nextG === "hijab" && !prev.outer.isHijab) {
        nextOuter = OUTER_POOL.find((o) => o.isHijab) || OUTER_POOL[0];
      } else if (nextG !== "hijab" && prev.outer.isHijab) {
        nextOuter = OUTER_POOL.find((o) => !o.isHijab) || OUTER_POOL[3];
      }
      return {
        ...prev,
        outer: nextOuter,
      };
    });

    triggerToast(
      `Mode: ${
        nextG === "hijab"
          ? "Modest Hijab (Slot Hijab Terkunci)"
          : nextG === "nonhijab"
          ? "Women"
          : "Men"
      }`
    );
  };

  const handleChangeWeatherMode = () => {
    const nextW: "hot" | "ac" | "rainy" | "mild" =
      weatherMode === "hot"
        ? "ac"
        : weatherMode === "ac"
        ? "rainy"
        : weatherMode === "rainy"
        ? "mild"
        : "hot";
    setWeatherMode(nextW);

    // Prioritaskan otomatis pakaian pada slot yang tidak dikunci agar selaras dengan suhu baru
    setActiveSlots((prev) => {
      const pickForWeather = (pool: StudioItem[], slotKey: "top" | "bottom" | "outer" | "shoes", current: StudioItem) => {
        const candidates = filterPoolByContext(pool, slotKey, genderMode, nextW);
        const weatherStrict = candidates.filter((i) => i.suitableWeather?.includes(nextW));
        if (weatherStrict.length > 0) {
          const different = weatherStrict.find((i) => i.id !== current.id);
          return different || weatherStrict[0];
        }
        return candidates[0] || current;
      };

      return {
        top: lockedSlots.top ? prev.top : pickForWeather(TOP_POOL, "top", prev.top),
        bottom: lockedSlots.bottom ? prev.bottom : pickForWeather(BOTTOM_POOL, "bottom", prev.bottom),
        outer: lockedSlots.outer ? prev.outer : pickForWeather(OUTER_POOL, "outer", prev.outer),
        shoes: lockedSlots.shoes ? prev.shoes : pickForWeather(SHOES_POOL, "shoes", prev.shoes),
      };
    });

    const wText =
      nextW === "hot"
        ? "33°C Hot (Prioritas Linen & Rayon Tipis)"
        : nextW === "ac"
        ? "22°C AC (Prioritas Blazer & Tailored)"
        : nextW === "rainy"
        ? "25°C Rainy (Prioritas Quick-Dry & Outer)"
        : "29°C Mild (Prioritas Katun Sejuk)";
    triggerToast(`Filter Suhu: ${wText}`);
  };

  const handleSelectSkenaVibe = (vibe: SkenaVibePreset) => {
    setSelectedVibeId(vibe.id);
    setHeroImageIndex(0);
    setCustomHeroImage(null);
    setCustomLookTitle(null);
    setCustomLookTag(null);
    setCustomModelSpec(null);
    setGenderMode(vibe.gender);
    setWeatherMode(vibe.weather);

    const newTop = TOP_POOL.find((t) => t.id === vibe.topId) || TOP_POOL[0];
    const newBottom = BOTTOM_POOL.find((b) => b.id === vibe.bottomId) || BOTTOM_POOL[0];
    const newOuter = OUTER_POOL.find((o) => o.id === vibe.outerId) || OUTER_POOL[0];
    const newShoes = SHOES_POOL.find((s) => s.id === vibe.shoesId) || SHOES_POOL[0];

    const keys: ("outer" | "top" | "bottom" | "shoes")[] = [];
    if (vibe.outerId) keys.push("outer");
    keys.push("top");
    keys.push("bottom");
    if (vibe.shoesId) keys.push("shoes");
    setActiveSlotKeys(keys.length > 0 ? keys : ["outer", "top", "bottom", "shoes"]);

    setActiveSlots({
      top: lockedSlots.top ? activeSlots.top : newTop,
      bottom: lockedSlots.bottom ? activeSlots.bottom : newBottom,
      outer: lockedSlots.outer ? activeSlots.outer : newOuter,
      shoes: lockedSlots.shoes ? activeSlots.shoes : newShoes,
    });

    triggerToast(`Gaya ${vibe.label} dipilih.`);
  };

  const toggleSlotLock = (slotKey: "top" | "bottom" | "outer" | "shoes") => {
    setLockedSlots((prev) => {
      const next = !prev[slotKey];
      triggerToast(next ? `Item terkunci.` : `Item terbuka.`);
      return { ...prev, [slotKey]: next };
    });
  };

  const swapSingleSlot = (slotKey: "top" | "bottom" | "outer" | "shoes") => {
    let pool: StudioItem[] = [];
    if (slotKey === "top") pool = TOP_POOL;
    if (slotKey === "bottom") pool = BOTTOM_POOL;
    if (slotKey === "outer") pool = OUTER_POOL;
    if (slotKey === "shoes") pool = SHOES_POOL;

    const activePool = filterPoolByContext(pool, slotKey, genderMode, weatherMode);
    const currentIndex = activePool.findIndex((i) => i.id === activeSlots[slotKey].id);
    const nextIndex = (currentIndex + 1) % activePool.length;
    const nextItem = activePool[nextIndex];

    setActiveSlots((prev) => ({
      ...prev,
      [slotKey]: nextItem,
    }));

    triggerToast(`${nextItem.name} (${nextItem.brand} / Dupe ${nextItem.dupeBrand}) dipilih.`);
  };

  const handleShuffleUnlocked = () => {
    setIsShuffling(true);

    setTimeout(() => {
      const getRandomUnpicked = (
        pool: StudioItem[],
        slotKey: "top" | "bottom" | "outer" | "shoes",
        currentId: string
      ) => {
        const contextPool = filterPoolByContext(pool, slotKey, genderMode, weatherMode);
        const weatherPreferred = contextPool.filter(
          (item) => item.suitableWeather?.includes(weatherMode) && item.id !== currentId
        );
        const nonCurrent = contextPool.filter((item) => item.id !== currentId);
        const candidatePool =
          weatherPreferred.length > 0
            ? weatherPreferred
            : nonCurrent.length > 0
            ? nonCurrent
            : contextPool;
        return candidatePool[Math.floor(Math.random() * candidatePool.length)];
      };

      setActiveSlots((prev) => ({
        top: lockedSlots.top ? prev.top : getRandomUnpicked(TOP_POOL, "top", prev.top.id),
        bottom: lockedSlots.bottom ? prev.bottom : getRandomUnpicked(BOTTOM_POOL, "bottom", prev.bottom.id),
        outer: lockedSlots.outer ? prev.outer : getRandomUnpicked(OUTER_POOL, "outer", prev.outer.id),
        shoes: lockedSlots.shoes ? prev.shoes : getRandomUnpicked(SHOES_POOL, "shoes", prev.shoes.id),
      }));

      setIsShuffling(false);
      triggerToast(`Kombinasi OOTD ${weatherLabel} diterapkan.`);
    }, 250);
  };

  const handleResetCanvas = () => {
    setLockedSlots({ top: false, bottom: false, outer: false, shoes: false });
    handleSelectSkenaVibe(SKENA_VIBES[0]);
    triggerToast("Studio direset ke konfigurasi awal.");
  };

  const handleSaveToWardrobe = () => {
    const currentVibe = SKENA_VIBES.find((v) => v.id === selectedVibeId) || SKENA_VIBES[0];
    const recommendation: OOTDRecommendation = {
      id: `studio_${Date.now()}`,
      title: customLookTitle || `${currentVibe.label} Look`,
      tagline: currentVibe.tagline,
      overallVibe: currentVibe.badge,
      comfortRating: 5,
      affordabilityRating: 4,
      modestFriendly: genderMode === "hijab",
      skinToneMatch: `Harmonisasi sempurna untuk kulit ${activeSkinTone.nama}`,
      whyItWorks: currentVibe.tagline,
      stylingTip: "Sirkulasi Udara Optimal · Serat Bernapas untuk cuaca tropis",
      colorPalette: slotEntries.map(({ item }) => ({ name: item.colorName, hex: item.colorHex })),
      flatlayImages: [activeHeroImage, ...slotEntries.map(({ item }) => item.imageUrl)],
      sweatStainResistance: "Optimal Anti-Stain",
      costPerWearSavings: totalDupePriceStr,
      items: slotEntries.map(({ key, item }) => ({
        category: (key === "outer" ? "outer_hijab" : key === "shoes" ? "sepatu" : key === "top" ? "atasan" : "bawahan") as any,
        brand: item.brand,
        brandUrl: item.officialUrl,
        isOfficialBrand: true,
        name: item.name,
        material: item.material,
        color: item.colorName,
        colorHex: item.colorHex,
        estimatedPrice: `${item.officialPriceStr} (Dupe ${item.dupeBrand}: ${item.priceStr})`,
        shopeeQuery: item.shopeeQuery,
        tokopediaQuery: item.tokopediaQuery,
        imageUrl: item.imageUrl,
      })),
      createdAt: new Date().toISOString(),
    };

    try {
      const stored = localStorage.getItem("looku_saved_outfits");
      let list = stored ? JSON.parse(stored) : [];
      list = [recommendation, ...list.filter((x: any) => x.id !== recommendation.id)];
      localStorage.setItem("looku_saved_outfits", JSON.stringify(list));
      window.dispatchEvent(new Event("looku_saved_updated"));
      window.dispatchEvent(new Event("storage"));

      if (onSaveOutfit) {
        onSaveOutfit(recommendation);
      }
      triggerToast("Outfit tersimpan di lemari.");
    } catch {
      triggerToast("Tersimpan.");
    }
  };

  // Dynamic slot entries based on activeSlotKeys
  const slotEntries: { key: "top" | "bottom" | "outer" | "shoes"; item: StudioItem }[] = activeSlotKeys.map(
    (key, idx) => ({
      key,
      item: {
        ...activeSlots[key],
        pinNumber: idx + 1,
      },
    })
  );

  // -------------------------------------------------------------
  // METRIK TELEMETRI
  // -------------------------------------------------------------
  const breathabilityScore = Math.round(
    activeSlotKeys.reduce((acc, k) => acc + activeSlots[k].breathability, 0) /
      (activeSlotKeys.length || 1)
  );

  const skinMatchScore = Math.min(
    99,
    Math.round(93 + ((activeSlots.top.breathability % 4) + (activeSlots.bottom.breathability % 3)))
  );

  const totalDupePrice = slotEntries.reduce((acc, curr) => acc + curr.item.price, 0);

  const totalOfficialPrice = slotEntries.reduce((acc, curr) => {
    const rawOfficial = parseInt((curr.item.officialPriceStr || "").replace(/\D/g, ""), 10);
    return acc + (isNaN(rawOfficial) || rawOfficial === 0 ? curr.item.price * 2 : rawOfficial);
  }, 0);

  const totalDupePriceStr = `Rp ${totalDupePrice.toLocaleString("id-ID")}`;
  const totalOfficialPriceStr = `Rp ${totalOfficialPrice.toLocaleString("id-ID")}`;

  const currentVibeObj = SKENA_VIBES.find((v) => v.id === selectedVibeId) || SKENA_VIBES[0];
  const allCurrentVibeImgs = [currentVibeObj.heroImage, ...currentVibeObj.altImages];
  const activeHeroImage = customHeroImage || allCurrentVibeImgs[heroImageIndex % allCurrentVibeImgs.length];

  const activeSkinTone =
    SKIN_TONES_DRAPE.find((t) => t.id === selectedSkinToneId) || SKIN_TONES_DRAPE[0];

  const weatherLabel =
    weatherMode === "hot"
      ? "33°C Hot"
      : weatherMode === "ac"
      ? "22°C AC"
      : weatherMode === "rainy"
      ? "25°C Rainy"
      : "29°C Mild";

  const genderLabel =
    genderMode === "hijab"
      ? "Modest"
      : genderMode === "nonhijab"
      ? "Women"
      : "Men";

  return (
    <div className="relative w-full min-h-[100dvh] bg-white text-neutral-900 font-sans antialiased selection:bg-neutral-900 selection:text-white">
      {/* Toast Feedback StyleHint Minimalis */}
      {feedbackToast && (
        <div className="fixed top-14 md:top-20 left-1/2 -translate-x-1/2 z-50 bg-neutral-900 text-white text-[11px] font-medium tracking-wide px-4 py-2.5 rounded-full shadow-lg border border-neutral-700/50 flex items-center gap-2 pointer-events-none animate-[lookuFadeIn_150ms_ease-out]">
          <span>{feedbackToast}</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEWPORT-SAFE RENDER (PREVENT DUAL-MOUNT MOBILE + DESKTOP DOM TREE)   */}
      {/* ===================================================================== */}
      {isMobile === null ? (
        <div className="min-h-[100dvh] w-full flex items-center justify-center bg-[#FAF8F5]">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-neutral-500">
            Menyiapkan Look.u Studio...
          </span>
        </div>
      ) : isMobile ? (
      <div className="w-full max-w-md mx-auto min-h-[100dvh] bg-white pb-36">
        {/* Top Minimalist Header */}
        <header className="sticky top-0 z-30 bg-white/95 border-b border-neutral-100 pt-[max(0px,env(safe-area-inset-top))]">
          <div className="h-12 px-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm tracking-tight text-neutral-900">
                LOOK.U STUDIO
              </span>
              <span className="text-[10px] tracking-widest uppercase text-neutral-400 font-mono">
                STYLEHINT
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetCanvas}
                className="text-[11px] font-medium text-neutral-400 hover:text-neutral-900 px-2 py-1 transition-colors"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Mode Switcher Minimalis */}
          <div className="grid grid-cols-2 border-t border-neutral-100 text-[11px] font-medium uppercase tracking-[0.12em]">
            <button
              type="button"
              onClick={() => setActiveTab("mixer")}
              className={`py-2.5 text-center transition-all border-b-2 ${
                activeTab === "mixer"
                  ? "border-neutral-900 text-neutral-900"
                  : "border-transparent text-neutral-400"
              }`}
            >
              Outfit Curator
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("colorlab")}
              className={`py-2.5 text-center transition-all border-b-2 ${
                activeTab === "colorlab"
                  ? "border-neutral-900 text-neutral-900"
                  : "border-transparent text-neutral-400"
              }`}
            >
              Skin Color Lab
            </button>
          </div>


        </header>

        {activeTab === "mixer" ? (
          <div className="space-y-4 pt-2">
            {/* Context Anchor Pill when routed from Lookbook */}
            {customLookTitle && (
              <div className="mx-4 p-2.5 bg-[#FAF8F5] border border-sand-300 rounded-xl flex items-center justify-between gap-2 shadow-2xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
                  <span className="text-[11px] font-mono text-[#5C554E] uppercase tracking-wider shrink-0">Lookbook:</span>
                  <span className="text-xs font-bold text-charcoal-900 truncate">{customLookTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCustomLookTitle(null);
                    setCustomHeroImage(null);
                    setCustomLookTag(null);
                    setCustomModelSpec(null);
                    triggerToast("Kembali ke kurasi preset Studio");
                  }}
                  className="text-[11px] font-mono font-semibold text-terracotta-600 hover:text-terracotta-700 underline shrink-0 min-h-[32px] px-2 flex items-center"
                >
                  Ganti Vibe ✕
                </button>
              </div>
            )}

            {/* Context Filters Strip (Clean & Uncluttered) */}
            <div className="px-4 flex items-center justify-between text-[11px] text-neutral-500 font-medium">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleChangeGenderMode}
                  className="px-2.5 py-1 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-700 transition-colors flex items-center gap-1"
                >
                  <span>{genderLabel}</span>
                  <span className="text-neutral-400">↻</span>
                </button>

                <button
                  type="button"
                  onClick={handleChangeWeatherMode}
                  className="px-2.5 py-1 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-700 transition-colors"
                >
                  {weatherLabel}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab("colorlab")}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-neutral-200 hover:border-neutral-400 text-neutral-700 transition-colors"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/10"
                  style={{ backgroundColor: activeSkinTone.hex }}
                />
                <span className="truncate max-w-[85px]">{activeSkinTone.nama}</span>
              </button>
            </div>

            {/* PENGALIH TAMPILAN: MODEL EDITORIAL VS KANVAS MODULAR MIX & MATCH */}
            <div className="px-4">
              <div className="p-1 bg-neutral-100 rounded-xl border border-neutral-200 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setCanvasMode("editorial")}
                  className={`flex-1 py-1.5 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    canvasMode === "editorial"
                      ? "bg-white text-neutral-900 shadow-xs"
                      : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  <span>👤 Model Editorial</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCanvasMode("modular")}
                  className={`flex-1 py-1.5 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    canvasMode === "modular"
                      ? "bg-white text-neutral-900 shadow-xs"
                      : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  <span>🗂️ Kanvas Modular (Mix & Match)</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-terracotta-500" />
                </button>
              </div>
            </div>

            {/* POINT 2: CANVAS AREA (EDITORIAL ATAU MODULAR) */}
            <div className="px-4">
              {canvasMode === "modular" ? (
                /* KANVAS MODULAR 4-SLOT: REAL PACKSHOT MIX & MATCH */
                <div className="bg-[#FAF8F5] border border-sand-300 rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-sand-200">
                    <div>
                      <span className="text-[10px] font-mono tracking-wider uppercase text-terracotta-600 font-bold block">
                        MODULAR COMBINATORIAL STUDIO
                      </span>
                      <h3 className="text-sm font-serif font-bold text-charcoal-900">
                        Kanvas Padu-Padan 4 Komponen
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono bg-white px-2.5 py-1 rounded-full border border-sand-300 text-charcoal-800 font-semibold shadow-2xs">
                      Total: {totalDupePriceStr}
                    </span>
                  </div>

                  {/* 4 Modular Garment Slots */}
                  <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                    {slotEntries.map(({ key, item }) => {
                      const isLocked = lockedSlots[key];
                      const slotLabel =
                        key === "outer"
                          ? genderMode === "hijab" ? "Hijab Modest" : "Outerwear"
                          : key === "top"
                          ? "Atasan (Top)"
                          : key === "bottom"
                          ? "Bawahan (Bottom)"
                          : "Sepatu (Shoes)";

                      return (
                        <div
                          key={key}
                          onClick={() => setPickerSlot(key)}
                          className="group relative bg-white border border-sand-300 hover:border-charcoal-900 rounded-xl p-2.5 transition-all cursor-pointer shadow-2xs hover:shadow-xs flex flex-col justify-between"
                        >
                          <div className="flex items-center justify-between text-[9px] font-mono pb-1.5 border-b border-sand-100">
                            <span className="font-bold text-charcoal-700 uppercase">
                              #{item.pinNumber} {slotLabel}
                            </span>
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                              style={{ backgroundColor: item.colorHex }}
                              title={item.colorName}
                            />
                          </div>

                          {/* Garment Packshot */}
                          <div className="relative w-full aspect-[4/4] bg-[#F7F4EE] rounded-lg my-2 overflow-hidden flex items-center justify-center p-1">
                            <OptimizedImage
                              src={item.imageUrl}
                              alt={item.name}
                              preset="thumbnail"
                              sizes="(max-width: 480px) 45vw, 180px"
                              className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                            />
                            {isLocked && (
                              <span className="absolute top-1.5 right-1.5 p-1 bg-charcoal-900/80 text-white rounded-md">
                                <Lock className="w-2.5 h-2.5" />
                              </span>
                            )}
                          </div>

                          {/* Item Meta */}
                          <div className="space-y-0.5">
                            <span className="text-[9px] font-mono font-bold text-terracotta-600 uppercase block">
                              {item.brand}
                            </span>
                            <p className="text-[11px] font-semibold text-charcoal-900 line-clamp-1 group-hover:text-terracotta-600 transition-colors">
                              {item.name}
                            </p>
                            <p className="text-[10px] font-mono text-charcoal-600">
                              {item.priceStr}
                            </p>
                          </div>

                          {/* Quick Swap & Browse Button */}
                          <div className="mt-2 pt-1.5 border-t border-sand-100 flex items-center justify-between">
                            <span className="text-[9px] font-sans text-terracotta-700 font-semibold flex items-center gap-1 group-hover:underline">
                              Ganti Koleksi ↗
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSlotLock(key);
                              }}
                              className="p-1 rounded hover:bg-sand-100 text-charcoal-600"
                              title={isLocked ? "Buka Kunci" : "Kunci Slot"}
                            >
                              {isLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Modular Canvas Quick Bar */}
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setIsVirtualTryOnOpen(true)}
                      className="px-3 py-2 bg-terracotta-600 hover:bg-terracotta-700 text-white rounded-lg font-semibold flex items-center gap-1.5 shadow-2xs transition-all"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Try-On Hasil Padu-Padan</span>
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleShuffleUnlocked}
                        className="px-2.5 py-2 bg-white border border-sand-300 hover:border-charcoal-900 rounded-lg font-medium text-charcoal-800 flex items-center gap-1 shadow-2xs transition-all"
                      >
                        <RotateCw className="w-3 h-3" />
                        <span>Acak</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveToWardrobe}
                        className="px-3 py-2 bg-charcoal-900 hover:bg-black text-white rounded-lg font-semibold flex items-center gap-1 shadow-2xs transition-all"
                      >
                        <Bookmark className="w-3 h-3" />
                        <span>Simpan</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
              <div className="relative w-full aspect-[4/5] bg-neutral-100 overflow-hidden rounded-xl shadow-xs border border-neutral-200/70">
                <OptimizedImage
                  src={activeHeroImage}
                  alt={customLookTitle || currentVibeObj.label}
                  preset="hero"
                  priority
                  sizes="(max-width: 480px) 92vw, 420px"
                  className="w-full h-full object-cover object-top transition-all duration-500"
                />

                {/* Micro Header Badges */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                  <span className="px-2.5 py-1 bg-white/95 text-neutral-900 text-[10px] font-mono uppercase tracking-[0.14em] font-medium rounded-full shadow-2xs">
                    {customLookTag || currentVibeObj.badge}
                  </span>
                  <div className="flex items-center gap-1.5 pointer-events-auto">
                    <button
                      type="button"
                      onClick={() => setIsVirtualTryOnOpen(true)}
                      className="px-2.5 py-1 bg-neutral-900/95 hover:bg-terracotta-600 text-white text-[10px] font-semibold rounded-full shadow-md flex items-center gap-1 transition-all"
                    >
                      <Camera className="w-2.5 h-2.5" />
                      <span>Virtual Try-On</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomHeroImage(null);
                        setHeroImageIndex((prev) => prev + 1);
                        triggerToast("Visual gaya diperbarui");
                      }}
                      className="px-2.5 py-1 bg-white/90 text-neutral-900 hover:bg-neutral-900 hover:text-white text-[10px] font-medium rounded-full shadow-2xs flex items-center gap-1 transition-all"
                    >
                      <RotateCw className="w-2.5 h-2.5" />
                      <span>Foto Lain</span>
                    </button>
                  </div>
                </div>

                {/* SHOPPABLE HOTSPOT PINS (4 TITIK INTERAKTIF) */}
                {slotEntries.map(({ key, item }) => {
                  const coords = currentVibeObj.pinCoords[key] || { top: "50%", left: "50%" };
                  const isActive = activeHotspot === key;
                  return (
                    <div
                      key={key}
                      style={{ top: coords.top, left: coords.left }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
                    >
                      {/* Pulse Halo */}
                      <button
                        type="button"
                        aria-label={`Lihat ${item.name}`}
                        onClick={() => setActiveHotspot(isActive ? null : key)}
                        className="group relative flex items-center justify-center p-2"
                      >
                        <span className={`absolute w-7 h-7 rounded-full bg-white/70 transition-transform ${isActive ? "scale-125 bg-white" : "group-hover:scale-110"}`} />
                        <span className={`relative w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-mono font-bold transition-all shadow-md ${isActive ? "bg-neutral-900 text-white ring-2 ring-white" : "bg-white text-neutral-900 border border-neutral-300"}`}>
                          {item.pinNumber}
                        </span>
                      </button>

                      {/* Micro Popover Tooltip saat Pin Diklik */}
                      {isActive && (
                        <div className="absolute left-1/2 -translate-x-1/2 top-8 z-30 w-52 p-2.5 bg-white border border-neutral-200 rounded-xl shadow-xl text-neutral-900 space-y-1.5 animate-[lookuFadeIn_140ms_ease-out]">
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] font-mono uppercase tracking-widest text-neutral-400">
                                {item.categoryLabel}
                              </span>
                              <span className="text-[8px] font-bold bg-neutral-900 text-white px-1.5 py-0.5 rounded">
                                {item.brand}
                              </span>
                            </div>

                            <p className="text-[11px] font-semibold text-neutral-900 line-clamp-1">
                              {item.name}
                            </p>

                            <div className="flex items-center justify-between text-[10px] pt-1 border-t border-neutral-100 font-mono">
                              <span className="text-neutral-500">Resmi: {item.officialPriceStr}</span>
                              <span className="font-semibold text-neutral-900">Alternatif ({item.dupeBrand}): Perkiraan {item.priceStr}</span>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5 pt-1">
                              <button
                                type="button"
                                onClick={() => swapSingleSlot(key)}
                                className="py-1 px-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-[9px] font-medium rounded flex items-center justify-center gap-1"
                              >
                                <RotateCw className="w-2.5 h-2.5" />
                                <span>Ganti</span>
                              </button>
                              <a
                                href={item.shopeeQuery ? `https://shopee.co.id/search?keyword=${encodeURIComponent(item.shopeeQuery)}` : (item.officialUrl && !item.officialUrl.includes("zalora") ? item.officialUrl : `https://shopee.co.id/search?keyword=${encodeURIComponent(`${item.brand} ${item.name}`)}`)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="py-1 px-2 bg-[#EE4D2D] hover:bg-[#D73211] text-white text-[9px] font-medium rounded text-center flex items-center justify-center gap-1 transition-colors"
                                title="Beli di Shopee"
                              >
                                <span>Shopee</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              )}

              {/* POINT 3: MODEL SPEC & RELATABILITY TAG (Ala StyleHint) */}
              <div className="mt-2.5 px-3.5 py-3 bg-[#FAF9F6] border border-neutral-200/80 rounded-xl space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-neutral-200 text-[11px] font-semibold text-neutral-900 shadow-2xs whitespace-nowrap">
                      <span className="text-[9px] text-neutral-400 font-medium uppercase">TB</span>
                      <span>{customModelSpec?.height || currentVibeObj.modelSpec.height}</span>
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white border border-neutral-200 text-[11px] font-medium text-neutral-800 shadow-2xs whitespace-nowrap">
                      {String(customModelSpec?.size || currentVibeObj.modelSpec.size).toLowerCase().startsWith("size")
                        ? (customModelSpec?.size || currentVibeObj.modelSpec.size)
                        : `Size ${customModelSpec?.size || currentVibeObj.modelSpec.size}`}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-neutral-200/70 text-[10px] font-medium text-neutral-700 whitespace-nowrap">
                      {customModelSpec?.silhouette || currentVibeObj.modelSpec.silhouette}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-medium border border-emerald-200/60 whitespace-nowrap">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                    Sirkulasi Udara Optimal
                  </span>
                </div>
                {currentVibeObj.tagline && (
                  <p className="text-[11px] text-neutral-600 leading-relaxed font-sans pt-1 border-t border-neutral-200/60">
                    {currentVibeObj.tagline}
                  </p>
                )}
              </div>

              {/* POINT 3.5: PROMINENT MOBILE VIRTUAL TRY-ON ACTION CARD */}
              <div className="mt-2.5 p-3.5 bg-gradient-to-r from-[#FAF8F5] via-sand-50 to-[#F5EFE6] border border-sand-300 rounded-xl flex items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-charcoal-900 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Camera className="w-5 h-5 text-amber-200" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] font-mono font-bold uppercase text-terracotta-600">FITUR KAMERA AI</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    </div>
                    <h4 className="text-xs font-bold text-neutral-900 truncate">Coba Setelan Ini di Tubuhmu</h4>
                    <p className="text-[10px] text-neutral-500 truncate">Kamera HP atau upload foto galeri</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsVirtualTryOnOpen(true)}
                  className="px-3.5 py-2.5 bg-terracotta-600 hover:bg-terracotta-700 active:scale-95 text-white text-xs font-semibold rounded-xl shadow-xs shrink-0 flex items-center gap-1.5 transition-all"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Try-On ↗</span>
                </button>
              </div>
            </div>

            {/* POINT 4: HORIZONTAL PRODUCT SHELF ALA STYLEHINT */}
            <div className="px-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono tracking-[0.16em] uppercase text-neutral-400 font-semibold block">
                    ITEMS WORN IN THIS LOOK ({slotEntries.length})
                  </span>
                  <span className="text-xs font-semibold text-neutral-900 block truncate max-w-[220px]">
                    {customLookTitle ? `Formula: ${customLookTitle}` : "Sentuh pin di foto atau pilih item di bawah"}
                  </span>
                </div>

                <span className="text-[11px] font-mono font-medium text-neutral-500">
                  Total Dupe ~{totalDupePriceStr}
                </span>
              </div>

              {/* Horizontal Scrollable Product Shelf */}
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 pt-1 snap-x">
                {slotEntries.map(({ key, item }) => {
                  const isLocked = lockedSlots[key];
                  const isHotspotActive = activeHotspot === key;

                  return (
                    <div
                      key={key}
                      onClick={() => setActiveHotspot(key)}
                      className={`snap-start shrink-0 w-44 bg-white border rounded-xl overflow-hidden p-2.5 transition-all cursor-pointer ${
                        isHotspotActive
                          ? "border-neutral-900 ring-2 ring-neutral-900 shadow-sm"
                          : "border-neutral-200/90 hover:border-neutral-400"
                      }`}
                    >
                      {/* Product Image Frame */}
                      <div className="relative w-full aspect-[4/4.5] bg-[#EFECE6] rounded-lg overflow-hidden border border-neutral-100">
                        <OptimizedImage
                          src={item.imageUrl}
                          alt={item.name}
                          preset="thumbnail"
                          sizes="176px"
                          className="w-full h-full object-cover object-top transition-transform duration-300"
                        />
                        <span className="absolute top-1.5 left-1.5 w-4 h-4 rounded-full bg-white text-neutral-900 text-[8px] font-mono font-bold flex items-center justify-center shadow-xs">
                          {item.pinNumber}
                        </span>
                        <span
                          className="absolute bottom-1.5 right-1.5 w-3 h-3 rounded-full border border-white shadow-2xs"
                          style={{ backgroundColor: item.colorHex }}
                          title={item.colorName}
                        />
                      </div>

                      {/* Brand & Category */}
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-neutral-800">
                          {item.brand}
                        </span>
                        <span className="text-[8px] font-mono text-neutral-400">
                          {key === "outer" && genderMode === "hijab"
                            ? "Hijab · Modest"
                            : item.categoryLabel.split("·")[1]?.trim() || item.categoryLabel}
                        </span>
                      </div>

                      {/* Title */}
                      <h4 className="text-[11px] font-semibold text-neutral-900 truncate mt-0.5" title={item.name}>
                        {item.name}
                      </h4>

                      {/* Price Comparison */}
                      <div className="mt-1 text-[10px] font-mono leading-tight">
                        <span className="text-neutral-400 block text-[9px]">Resmi: {item.officialPriceStr}</span>
                        <span className="font-semibold text-neutral-900 block">Alternatif ({item.dupeBrand}): Perkiraan {item.priceStr}</span>
                      </div>

                      {/* Action Bar (Lock & Swap) */}
                      <div className="mt-2.5 pt-2 border-t border-neutral-100 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSlotLock(key);
                          }}
                          className={`flex-1 h-7 rounded text-[9px] font-mono font-medium flex items-center justify-center gap-1 transition-colors ${
                            isLocked
                              ? "bg-neutral-900 text-white"
                              : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                          }`}
                          title="Kunci item saat acak"
                        >
                          {isLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                          <span>{isLocked ? "Terkunci" : "Kunci"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            swapSingleSlot(key);
                          }}
                          className="w-7 h-7 rounded bg-neutral-100 hover:bg-neutral-900 hover:text-white text-neutral-700 flex items-center justify-center transition-colors"
                          title={key === "outer" && genderMode === "hijab" ? "Ganti variasi Hijab" : "Ganti variasi pakaian"}
                        >
                          <RotateCw className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* TAB 02: PERSONAL COLOR LAB (CLEAN EDITORIAL) */
          <div className="px-4 pt-3 space-y-4">
            <div>
              <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.16em] text-neutral-400">
                PERSONAL COLOR LAB
              </span>
              <h2 className="text-xl font-serif text-neutral-900 mt-0.5">
                Kalibrasi Rona Kulit Nusantara
              </h2>
              <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                Pilih rona kulit dasar Anda untuk mengunci palet warna yang mencerahkan wajah dan selaras dengan undertone alami.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {SKIN_TONES_DRAPE.map((tone) => {
                const isActive = selectedSkinToneId === tone.id;
                return (
                  <button
                    key={tone.id}
                    type="button"
                    onClick={() => handleSelectStudioSkinTone(tone.id, tone.nama)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      isActive
                        ? "border-neutral-900 ring-2 ring-neutral-900 bg-neutral-50"
                        : "border-neutral-200 bg-white hover:border-neutral-300"
                    }`}
                  >
                    <span
                      className="block w-full h-8 rounded-lg mb-2 border border-black/5"
                      style={{ backgroundColor: tone.hex }}
                    />
                    <span className="text-xs font-semibold block text-neutral-900">{tone.nama}</span>
                    <span className="text-[9px] font-mono text-neutral-400 uppercase block">
                      {tone.season}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Palet Terbaik */}
            <div className="p-3.5 bg-neutral-50 rounded-xl border border-neutral-200/80 space-y-2">
              <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-neutral-500 block">
                Palet Harmonis: {activeSkinTone.nama}
              </span>
              <div className="grid grid-cols-4 gap-2 text-center text-[10px] font-mono">
                {activeSkinTone.bestPalettes.map((p, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="h-10 rounded-md border border-black/5" style={{ backgroundColor: p.hex }} />
                    <span className="text-neutral-700 block truncate">{p.name}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveTab("mixer");
                handleShuffleUnlocked();
              }}
              className="w-full h-11 bg-neutral-900 text-white text-xs font-medium tracking-wide rounded-lg flex items-center justify-center gap-1.5 active:scale-[0.99] transition-transform"
            >
              <span>Terapkan ke Studio OOTD</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* DOCKED BOTTOM ACTION BAR (CLEAN STYLEHINT MOBILE WITH PROMINENT TRY-ON) */}
        <div className="fixed bottom-[60px] left-0 right-0 z-30 bg-white/95 border-t border-neutral-200/80 px-3 py-2 max-w-md mx-auto">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsVirtualTryOnOpen(true)}
              className="h-11 px-3.5 bg-terracotta-600 hover:bg-terracotta-700 active:scale-[0.98] text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all shadow-xs shrink-0"
              title="Coba di Kamera (Virtual Try-On)"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Try-On</span>
            </button>

            <button
              type="button"
              onClick={handleShuffleUnlocked}
              disabled={isShuffling}
              className="flex-1 h-11 bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 active:scale-[0.99] transition-all shadow-xs"
            >
              <RotateCw className={`w-3.5 h-3.5 ${isShuffling ? "animate-spin" : ""}`} />
              <span className="truncate">Acak</span>
            </button>

            <button
              type="button"
              onClick={handleSaveToWardrobe}
              className="h-11 px-3 bg-white border border-neutral-200 text-neutral-800 hover:border-neutral-400 text-xs font-medium rounded-lg flex items-center justify-center gap-1 transition-colors shrink-0"
              title="Simpan ke Lemari"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Simpan</span>
            </button>

            <button
              type="button"
              onClick={() => setIsDetailsDrawerOpen(true)}
              className="h-11 px-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs font-medium rounded-lg flex items-center justify-center gap-1 transition-colors shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Beli ({slotEntries.length})</span>
            </button>
          </div>
        </div>
      </div>
      ) : (
      <div className="w-full max-w-6xl mx-auto px-6 lg:px-8 py-8">
        {/* Top Control Bar */}
        <div className="flex items-center justify-between pb-6 border-b border-neutral-200">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono tracking-[0.2em] uppercase text-neutral-400 font-semibold">
                LOOK.U STUDIO
              </span>
              <span className="text-xs text-neutral-400">•</span>
              <span className="text-xs font-medium text-neutral-500">
                StyleHint Curation Edition
              </span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-serif text-neutral-900 mt-1 font-normal tracking-tight">
              Outfit Curator &amp; Garment Workbench
            </h1>
          </div>

          <div className="flex items-center gap-2 bg-neutral-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab("mixer")}
              className={`px-4 py-2 text-xs font-medium rounded-md transition-all ${
                activeTab === "mixer"
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-500 hover:text-neutral-900"
              }`}
            >
              01. Garment Workbench
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("colorlab")}
              className={`px-4 py-2 text-xs font-medium rounded-md transition-all ${
                activeTab === "colorlab"
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-500 hover:text-neutral-900"
              }`}
            >
              02. Color Calibration ({activeSkinTone.nama})
            </button>
          </div>
        </div>

        {/* Studio Mix & Match Action Toolbar */}
        <div className="py-3.5 border-b border-neutral-100 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono tracking-widest uppercase text-neutral-400 font-semibold">
              STUDIO:
            </span>
            <span className="text-xs font-medium text-neutral-700 bg-[#FAF8F5] border border-sand-300 px-3 py-1 rounded-full">
              Kanvas Mix &amp; Match Modular
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium">
            <button
              type="button"
              onClick={handleChangeGenderMode}
              className="px-3 py-1.5 rounded-md border border-neutral-200 hover:border-neutral-400 text-neutral-700 transition-colors"
            >
              {genderLabel} ↻
            </button>
            <button
              type="button"
              onClick={handleChangeWeatherMode}
              className="px-3 py-1.5 rounded-md border border-neutral-200 hover:border-neutral-400 text-neutral-700 transition-colors"
            >
              {weatherLabel} ↻
            </button>
            <button
              type="button"
              onClick={handleResetCanvas}
              className="px-3 py-1.5 text-neutral-400 hover:text-neutral-900 transition-colors"
            >
              Reset
            </button>
          </div>
        </div>

        {activeTab === "mixer" ? (
          /* 12-COLUMN DESKTOP WORKSTATION */
          <div className="grid grid-cols-12 gap-8 mt-6 items-start">
            {/* LEFT 5-COL: EDITORIAL PHOTO DENGAN SHOPPABLE PINS & MODEL SPECS */}
            <div className="col-span-5 space-y-4 sticky top-24">
              {/* Context Anchor Pill when routed from Lookbook */}
              {customLookTitle && (
                <div className="p-3 bg-[#FAF8F5] border border-sand-300 rounded-xl flex items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0" />
                    <span className="text-xs font-mono text-[#5C554E] uppercase tracking-wider shrink-0">Kurasi Lookbook:</span>
                    <span className="text-sm font-bold text-charcoal-900 truncate">{customLookTitle}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomLookTitle(null);
                      setCustomHeroImage(null);
                      setCustomLookTag(null);
                      setCustomModelSpec(null);
                      triggerToast("Kembali ke kurasi preset Studio");
                    }}
                    className="text-xs font-mono font-semibold text-terracotta-600 hover:text-terracotta-700 underline shrink-0 px-2 py-1"
                  >
                    Ganti Vibe ✕
                  </button>
                </div>
              )}
              <div className="relative w-full aspect-[4/5] bg-neutral-100 rounded-2xl overflow-hidden border border-neutral-200 shadow-sm group">
                <OptimizedImage
                  src={activeHeroImage}
                  alt={customLookTitle || currentVibeObj.label}
                  preset="hero"
                  priority
                  sizes="(max-width: 1024px) 50vw, 480px"
                  className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-102"
                />

                {/* Top Overlay Badge */}
                <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
                  <span className="px-3 py-1 bg-white/95 text-neutral-900 text-[10px] font-mono font-medium uppercase tracking-[0.16em] rounded-full shadow-2xs">
                    {customLookTag || currentVibeObj.badge}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsVirtualTryOnOpen(true)}
                      className="px-3 py-1 bg-neutral-900 hover:bg-terracotta-600 text-white text-[10px] font-semibold rounded-full shadow-md flex items-center gap-1.5 transition-colors"
                    >
                      <Camera className="w-3 h-3" />
                      <span>Virtual Try-On</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomHeroImage(null);
                        setHeroImageIndex((prev) => prev + 1);
                        triggerToast("Visual gaya diperbarui");
                      }}
                      className="px-3 py-1 bg-white/95 hover:bg-neutral-900 hover:text-white text-neutral-800 text-[10px] font-medium rounded-full shadow-2xs flex items-center gap-1.5 transition-colors"
                    >
                      <RotateCw className="w-3 h-3" />
                      <span>Ganti Foto</span>
                    </button>
                  </div>
                </div>

                {/* SHOPPABLE HOTSPOT PINS DI DESKTOP */}
                {slotEntries.map(({ key, item }) => {
                  const coords = currentVibeObj.pinCoords[key] || { top: "50%", left: "50%" };
                  const isActive = activeHotspot === key;
                  return (
                    <div
                      key={key}
                      style={{ top: coords.top, left: coords.left }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveHotspot(isActive ? null : key)}
                        className="group relative flex items-center justify-center p-2.5"
                      >
                        <span className={`absolute w-8 h-8 rounded-full bg-white/70 transition-transform ${isActive ? "scale-125 bg-white" : "group-hover:scale-110"}`} />
                        <span className={`relative w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-mono font-bold transition-all shadow-md ${isActive ? "bg-neutral-900 text-white ring-2 ring-white" : "bg-white text-neutral-900 border border-neutral-300"}`}>
                          {item.pinNumber}
                        </span>
                      </button>

                      {/* Tooltip Hover/Click Desktop */}
                      {isActive && (
                        <div className="absolute left-1/2 -translate-x-1/2 top-9 z-30 w-56 p-3 bg-white border border-neutral-200 rounded-xl shadow-xl text-neutral-900 space-y-1.5 animate-[lookuFadeIn_140ms_ease-out]">
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] font-mono uppercase tracking-widest text-neutral-400">
                                {item.categoryLabel}
                              </span>
                              <span className="text-[8px] font-bold bg-neutral-900 text-white px-1.5 py-0.5 rounded">
                                {item.brand}
                              </span>
                            </div>

                            <p className="text-xs font-semibold text-neutral-900 line-clamp-1">
                              {item.name}
                            </p>

                            <div className="flex items-center justify-between text-[10px] pt-1 border-t border-neutral-100 font-mono">
                              <span className="text-neutral-500">Resmi: {item.officialPriceStr}</span>
                              <span className="font-semibold text-neutral-900">Alternatif ({item.dupeBrand}): Perkiraan {item.priceStr}</span>
                            </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* MODEL SPECS & FORMULA CARD DESKTOP */}
              <div className="p-4 bg-[#FAF9F6] border border-neutral-200/90 rounded-2xl space-y-3.5 shadow-2xs">
                {/* Row 1: Model Specs Chips & Climate Badge */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-neutral-200/70">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {/* Height Badge */}
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-neutral-200/90 text-xs font-semibold text-neutral-900 shadow-2xs whitespace-nowrap">
                      <span className="text-[10px] text-neutral-400 font-medium uppercase tracking-wider">TB</span>
                      <span>{customModelSpec?.height || currentVibeObj.modelSpec.height}</span>
                    </span>

                    {/* Size Badge */}
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-white border border-neutral-200/90 text-xs font-medium text-neutral-800 shadow-2xs whitespace-nowrap">
                      {String(customModelSpec?.size || currentVibeObj.modelSpec.size).toLowerCase().startsWith("size")
                        ? (customModelSpec?.size || currentVibeObj.modelSpec.size)
                        : `Size ${customModelSpec?.size || currentVibeObj.modelSpec.size}`}
                    </span>

                    {/* Silhouette Badge */}
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-neutral-200/70 text-[11px] font-medium text-neutral-700 whitespace-nowrap">
                      {customModelSpec?.silhouette || currentVibeObj.modelSpec.silhouette}
                    </span>
                  </div>

                  {/* Climate Feature Tag */}
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-medium border border-emerald-200/60 whitespace-nowrap">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                    Sirkulasi Udara Optimal
                  </span>
                </div>

                {/* Row 2: Look Formula & Stylist Note */}
                <div className="space-y-1">
                  {customLookTitle ? (
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-1.5 py-0.5 text-[9px] font-mono tracking-wider uppercase font-bold bg-neutral-900 text-white rounded">
                          FORMULA OOTD
                        </span>
                        <span className="text-xs font-bold text-neutral-900 truncate">
                          {customLookTitle}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-600 leading-relaxed font-sans">
                        {currentVibeObj.tagline}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-neutral-700 leading-relaxed font-sans">
                      {currentVibeObj.tagline}
                    </p>
                  )}
                </div>
              </div>

              {/* Action Buttons Desktop */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsVirtualTryOnOpen(true)}
                  className="h-11 px-4 bg-terracotta-600 hover:bg-terracotta-700 active:scale-[0.99] text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-xs"
                  title="Coba setelan ini dengan kamera / foto Anda"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Try-On</span>
                </button>

                <button
                  type="button"
                  onClick={handleShuffleUnlocked}
                  disabled={isShuffling}
                  className="flex-1 h-11 bg-neutral-900 hover:bg-neutral-800 active:scale-[0.99] text-white text-xs font-medium rounded-xl flex items-center justify-center gap-2 transition-all shadow-xs"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${isShuffling ? "animate-spin" : ""}`} />
                  <span>Acak Kombinasi</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveToWardrobe}
                  className="h-11 px-3.5 bg-white border border-neutral-200 hover:border-neutral-400 hover:bg-neutral-50 active:scale-[0.99] text-neutral-800 text-xs font-medium rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-2xs"
                  title="Simpan ke Lemari"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Simpan</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsDetailsDrawerOpen(true)}
                  className="h-11 px-3.5 bg-neutral-100 hover:bg-neutral-200 active:scale-[0.99] text-neutral-900 text-xs font-medium rounded-xl flex items-center justify-center gap-1.5 transition-all"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Belanja ({slotEntries.length})</span>
                </button>
              </div>
            </div>

            {/* RIGHT 7-COL: 2x2 CLEAN PRODUCT WORKBENCH (STYLEHINT SHELF) */}
            <div className="col-span-7 space-y-4">
              <div className="flex items-center justify-between pb-1">
                <div>
                  <span className="text-[10px] font-mono tracking-[0.16em] uppercase text-neutral-400 font-semibold block">
                    GARMENT COMPONENTS ({slotEntries.length})
                  </span>
                  <span className="text-xs text-neutral-600">
                    Klik pin pada foto atau sesuaikan item pakaian di bawah ini
                  </span>
                </div>

                <div className="text-right text-xs font-mono">
                  <span className="text-neutral-400 block text-[10px]">Perkiraan Total Pasar</span>
                  <span className="font-bold text-neutral-900">{totalDupePriceStr}</span>
                </div>
              </div>

              {/* Grid of Clean Cards (2 item = 2 kolom, 3 item = 3 kolom, 4 item = 2x2) */}
              <div className={`grid gap-4 ${
                slotEntries.length === 2
                  ? "grid-cols-2"
                  : slotEntries.length === 3
                  ? "grid-cols-1 lg:grid-cols-3"
                  : "grid-cols-2"
              }`}>
                {slotEntries.map(({ key, item }) => {
                  const isLocked = lockedSlots[key];
                  const isHotspotActive = activeHotspot === key;

                  return (
                    <div
                      key={key}
                      onMouseEnter={() => setActiveHotspot(key)}
                      onMouseLeave={() => setActiveHotspot(null)}
                      className={`p-3.5 bg-white border rounded-2xl transition-all space-y-3 ${
                        isHotspotActive
                          ? "border-neutral-900 ring-2 ring-neutral-900 shadow-sm"
                          : isLocked
                          ? "border-neutral-800 bg-neutral-50/40"
                          : "border-neutral-200/90 hover:border-neutral-400"
                      }`}
                    >
                      <div className="flex gap-3">
                        {/* Clean Product Cutout/Image */}
                        <div className="relative w-20 h-24 bg-[#EFECE6] rounded-lg overflow-hidden border border-neutral-100 shrink-0">
                          <OptimizedImage
                            src={item.imageUrl}
                            alt={item.name}
                            preset="thumbnail"
                            sizes="96px"
                            className="w-full h-full object-cover object-top transition-transform duration-300"
                          />
                          <span className="absolute top-1 left-1 w-4 h-4 rounded-full bg-white text-neutral-900 text-[8px] font-mono font-bold flex items-center justify-center shadow-xs">
                            {item.pinNumber}
                          </span>
                          <span
                            className="absolute bottom-1 right-1 w-3 h-3 rounded-full border border-white shadow-2xs"
                            style={{ backgroundColor: item.colorHex }}
                            title={item.colorName}
                          />
                        </div>

                        {/* Product Data */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-neutral-900">
                              {item.brand}
                            </span>
                            <span className="text-[9px] font-mono text-neutral-400 truncate">
                              {key === "outer" && genderMode === "hijab"
                                ? "Hijab · Modest"
                                : item.categoryLabel.split("·")[1]?.trim() || item.categoryLabel}
                            </span>
                          </div>

                          <h4 className="text-xs font-semibold text-neutral-900 truncate mt-1" title={item.name}>
                            {item.name}
                          </h4>

                          <p className="text-[10px] text-neutral-500 truncate mt-0.5">
                            {item.material}
                          </p>

                          <div className="mt-2 text-[10px] font-mono space-y-0.5">
                            <span className="text-neutral-400 block text-[9px]">Resmi: {item.officialPriceStr}</span>
                            <span className="font-semibold text-neutral-900 block">Alternatif ({item.dupeBrand}): Perkiraan {item.priceStr}</span>
                          </div>
                        </div>
                      </div>

                      {/* Card Bottom Controls */}
                      <div className="pt-2 border-t border-neutral-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleSlotLock(key)}
                            className={`h-7 px-2.5 rounded text-[10px] font-mono font-medium flex items-center gap-1 transition-colors ${
                              isLocked
                                ? "bg-neutral-900 text-white"
                                : "bg-neutral-100 hover:bg-neutral-200 text-neutral-700"
                            }`}
                          >
                            {isLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                            <span>{isLocked ? "Terkunci" : "Kunci"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => swapSingleSlot(key)}
                            className="h-7 px-2.5 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-[10px] font-mono font-medium flex items-center gap-1 transition-colors"
                          >
                            <RotateCw className="w-2.5 h-2.5" />
                            <span>{key === "outer" && genderMode === "hijab" ? "Ganti Hijab" : "Ganti"}</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          <a
                            href={item.shopeeQuery ? `https://shopee.co.id/search?keyword=${encodeURIComponent(item.shopeeQuery)}` : (item.officialUrl && !item.officialUrl.includes("zalora") ? item.officialUrl : `https://shopee.co.id/search?keyword=${encodeURIComponent(`${item.brand} ${item.name}`)}`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-7 px-2.5 rounded bg-[#EE4D2D] hover:bg-[#D73211] text-white text-[9px] font-mono font-medium flex items-center justify-center gap-1 transition-colors"
                            title="Beli di Shopee"
                          >
                            <span>Shopee</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* TAB 02: PERSONAL COLOR LAB DESKTOP */
          <div className="mt-8 grid grid-cols-12 gap-8 items-start">
            <div className="col-span-5 space-y-4">
              <span className="text-xs font-mono font-medium uppercase tracking-[0.16em] text-neutral-400">
                PERSONAL COLOR LAB
              </span>
              <h2 className="text-2xl font-serif text-neutral-900">
                Kalibrasi Rona Kulit Nusantara
              </h2>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Pilih rona kulit dasar Anda untuk mengunci palet pakaian yang memancarkan kecerahan wajah alami dan harmoni warna terbaik.
              </p>

              <div className="grid grid-cols-2 gap-3 pt-2">
                {SKIN_TONES_DRAPE.map((tone) => {
                  const isActive = selectedSkinToneId === tone.id;
                  return (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => handleSelectStudioSkinTone(tone.id, tone.nama)}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        isActive
                          ? "border-neutral-900 ring-2 ring-neutral-900 bg-neutral-50 shadow-xs"
                          : "border-neutral-200 bg-white hover:border-neutral-300"
                      }`}
                    >
                      <span
                        className="block w-full h-10 mb-2.5 rounded-lg border border-black/5"
                        style={{ backgroundColor: tone.hex }}
                      />
                      <span className="text-sm font-semibold block text-neutral-900">{tone.nama}</span>
                      <span className="text-[10px] font-mono text-neutral-400 uppercase block mt-0.5">
                        {tone.season}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="col-span-7 bg-white border border-neutral-200 rounded-2xl p-6 space-y-6 shadow-xs">
              <div>
                <span className="text-xs font-mono font-medium uppercase tracking-wider text-neutral-600 block mb-2">
                  Palet Paling Cerah: {activeSkinTone.nama} ({activeSkinTone.season})
                </span>
                <p className="text-xs text-neutral-500 mb-4">{activeSkinTone.deskripsi}</p>
                <div className="grid grid-cols-4 gap-3 text-center text-xs font-mono">
                  {activeSkinTone.bestPalettes.map((p, idx) => (
                    <div key={idx} className="p-2.5 border border-neutral-100 bg-neutral-50 rounded-xl space-y-1">
                      <div className="h-14 rounded-lg border border-black/5 mb-2" style={{ backgroundColor: p.hex }} />
                      <span className="block font-semibold text-neutral-900">{p.name}</span>
                      <span className="text-[10px] text-neutral-400">{p.hex}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-neutral-100">
                <span className="text-xs font-mono font-medium uppercase tracking-wider text-neutral-400 block mb-2">
                  Hindari Warna Ini (Washed Out)
                </span>
                <div className="flex flex-wrap gap-2 mt-2">
                  {activeSkinTone.avoidPalettes.map((p, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1 bg-neutral-100 rounded-md text-neutral-700 text-xs font-mono"
                    >
                      {p.name}
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveTab("mixer");
                  handleShuffleUnlocked();
                }}
                className="w-full h-12 bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium tracking-wide rounded-xl transition-colors"
              >
                Terapkan Palet {activeSkinTone.nama} ke Workbench OOTD →
              </button>
            </div>
          </div>
        )}
      </div>
      )}

      {/* ===================================================================== */}
      {/* 3. MODAL RINCIAN BELANJA (RESMI VS DUPE)                              */}
      {/* ===================================================================== */}
      {isDetailsDrawerOpen && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            onClick={() => setIsDetailsDrawerOpen(false)}
            className="absolute inset-0 bg-black/55 animate-[lookuFadeIn_140ms_ease-out]"
          />

          <div className="relative z-[70] w-full sm:max-w-xl bg-white border border-neutral-200 shadow-2xl flex flex-col max-h-[85vh] overflow-hidden rounded-t-2xl sm:rounded-2xl animate-[lookuSlideUp_180ms_ease-out]">
              <div className="px-5 py-4 border-b border-neutral-100 flex items-center justify-between bg-white shrink-0">
                <div>
                  <span className="text-[9px] font-mono uppercase tracking-widest text-neutral-400">
                    STYLEHINT BRAND AGGREGATOR
                  </span>
                  <h3 className="font-serif text-lg font-medium text-neutral-900 mt-0.5">
                    Rincian Belanja Resmi &amp; Alternatif Serupa
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDetailsDrawerOpen(false)}
                  className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-600 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 sm:p-5 overflow-y-auto space-y-3 text-xs bg-white">
                {slotEntries.map(({ key, item }) => (
                  <div
                    key={key}
                    className="p-3 bg-neutral-50 rounded-xl border border-neutral-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-14 h-16 bg-[#EFECE6] rounded-md border border-neutral-200 shrink-0 overflow-hidden relative">
                        <OptimizedImage
                          src={item.imageUrl}
                          alt={item.name}
                          preset="thumbnail"
                          sizes="64px"
                          className="w-full h-full object-cover object-top transition-transform duration-300"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 bg-neutral-900 text-white text-[8px] font-mono font-bold uppercase rounded">
                            {item.brand}
                          </span>
                          <span className="text-[9px] font-mono text-neutral-400 uppercase">
                            {item.categoryLabel}
                          </span>
                        </div>
                        <h4 className="font-semibold text-neutral-900 text-xs sm:text-sm truncate mt-1">
                          {item.name}
                        </h4>
                        <p className="text-[10px] text-neutral-500">
                          Resmi: {item.officialPriceStr} • Alternatif ({item.dupeBrand}): Perkiraan {item.priceStr}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={item.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-neutral-900 text-white text-[10px] font-medium rounded hover:bg-neutral-800 transition-colors"
                      >
                        Resmi
                      </a>
                      <a
                        href={`https://shopee.co.id/search?keyword=${encodeURIComponent(item.shopeeQuery)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-[#EE4D2D] text-white text-[10px] font-medium rounded hover:opacity-90 transition-opacity"
                      >
                        Shopee
                      </a>
                      <a
                        href={`https://www.tokopedia.com/search?st=product&q=${encodeURIComponent(item.tokopediaQuery)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-[#03AC0E] text-white text-[10px] font-medium rounded hover:opacity-90 transition-opacity"
                      >
                        Tokopedia
                      </a>
                    </div>
                  </div>
                ))}

                <div className="p-4 bg-neutral-50 rounded-xl border border-neutral-200 flex items-center justify-between mt-3">
                  <div>
                    <span className="font-mono uppercase font-semibold text-neutral-500 block text-[10px]">
                      Estimasi Total Belanja (Opsi Dupe Hemat)
                    </span>
                    <span className="text-[11px] text-neutral-400">
                      Hemat ~65% dibanding harga ritel penuh ({totalOfficialPriceStr})
                    </span>
                  </div>
                  <span className="font-mono font-bold text-lg text-neutral-900">
                    {totalDupePriceStr}
                  </span>
                </div>
              </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 4. MODAL VIRTUAL TRY-ON (ON-DEMAND LAZY LOAD SAAT DIBUKA)            */}
      {/* ===================================================================== */}
      {isVirtualTryOnOpen && (
        <VirtualTryOnModal
          isOpen={isVirtualTryOnOpen}
          onClose={() => setIsVirtualTryOnOpen(false)}
          heroImage={activeHeroImage}
          lookTitle={customLookTitle || currentVibeObj.label}
          genderMode={genderMode}
          items={slotEntries.map((s) => s.item)}
        />
      )}
    </div>
  );
}
