"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Sparkles,
  Shuffle,
  Lock,
  Unlock,
  Bookmark,
  CheckCircle2,
  ArrowUpRight,
  Search,
  Layers,
  ShieldCheck,
  RefreshCw,
  Check,
  X,
  Palette,
  Download,
} from "lucide-react";
import type { RagCatalogSku, RagSkuCategory } from "@/lib/rag-types";
import type { OOTDRecommendation } from "@/lib/types";
import { trackAffiliateClick } from "@/lib/affiliate";

interface MixMatchStudioProps {
  onSaveOutfit?: (outfit: OOTDRecommendation) => void;
  onExportStory?: (outfit: OOTDRecommendation) => void;
  onNotify?: (toast: { title: string; description?: string; type?: "success" | "info" | "curate" }) => void;
}

type StudioGender = "hijab" | "wanita" | "pria";
type StudioOccasion = "bebas" | "kuliah" | "kantor" | "hangout" | "kondangan";
type NusantaraToneId = "fair" | "light" | "medium" | "tan" | "deep";

const NUSANTARA_SKIN_TONES: Array<{
  id: NusantaraToneId;
  label: string;
  undertone: string;
  hex: string;
  bestKeywords: RegExp;
  tip: string;
}> = [
  {
    id: "fair",
    label: "Putih Gading",
    undertone: "Cool",
    hex: "#F7E6D8",
    bestKeywords: /navy|black|charcoal|rose|mauve|denim|blue|grey|white|burgundy/i,
    tip: "Kontras tajam (Deep Navy, Charcoal Black) dan pastel lembut (Soft Denim, Dusty Rose) membuat rona Putih Gading tampak segar tanpa terlihat pucat.",
  },
  {
    id: "light",
    label: "Kuning Langsat",
    undertone: "Neutral",
    hex: "#EAD0B3",
    bestKeywords: /sand|beige|olive|sage|navy|white|black|denim|caramel|rose/i,
    tip: "Undertone netral Kuning Langsat sangat fleksibel — palet earth lembut, Olive Sage, dan Broken White langsung memberi kesan clean & cerah.",
  },
  {
    id: "medium",
    label: "Sawo Matang",
    undertone: "Warm",
    hex: "#C78E5F",
    bestKeywords: /sand|beige|caramel|espresso|olive|sage|white|black|navy|warm|maroon/i,
    tip: "Warna bumi hangat (Warm Sand, Caramel, Olive Sage) serta kontras bersih Broken White & Deep Navy memancarkan kilau alami kulit Sawo Matang.",
  },
  {
    id: "tan",
    label: "Eksotis Tropis",
    undertone: "Warm Deep",
    hex: "#9E6738",
    bestKeywords: /white|sand|beige|olive|sage|mustard|maroon|burgundy|black|caramel/i,
    tip: "Broken White, Warm Sand, Olive Sage, dan aksen hangat menciptakan kontras elegan yang mengangkat kehangatan kulit Eksotis Tropis.",
  },
  {
    id: "deep",
    label: "Deep Bronze",
    undertone: "Deep Rich",
    hex: "#5D3B22",
    bestKeywords: /white|sand|beige|mustard|rose|burgundy|maroon|olive|denim|neutral/i,
    tip: "Warna cerah bersih (Broken White, Warm Sand) dan tone kaya (Burgundy, Olive, Denim) memberi definisi mewah pada kulit Deep Bronze.",
  },
];

const PICKER_TABS: Array<{ id: RagSkuCategory; label: string }> = [
  { id: "atasan", label: "Atasan" },
  { id: "bawahan", label: "Bawahan" },
  { id: "outer_hijab", label: "Hijab / Outer" },
  { id: "sepatu", label: "Sepatu" },
  { id: "aksesoris", label: "Tas & Aks." },
];

function getSlotLabel(slot: RagSkuCategory, gender: StudioGender): string {
  if (slot === "atasan") return "Atasan";
  if (slot === "bawahan") return "Bawahan";
  if (slot === "outer_hijab") return gender === "hijab" ? "Hijab" : "Outer";
  if (slot === "sepatu") return "Sepatu";
  return "Tas & Aks.";
}

function formatRp(val: number): string {
  return `Rp ${Math.round(val).toLocaleString("id-ID")}`;
}

function normalizeToneId(raw: string | null): NusantaraToneId {
  if (!raw) return "medium";
  const k = raw.toLowerCase();
  if (k.includes("fair") || k.includes("gading")) return "fair";
  if (k.includes("light") || k.includes("langsat")) return "light";
  if (k.includes("tan") || k.includes("eksotis")) return "tan";
  if (k.includes("deep") || k.includes("bronze") || k.includes("ebony")) return "deep";
  return "medium";
}

export default function MixMatchStudio({
  onSaveOutfit,
  onExportStory,
  onNotify,
}: MixMatchStudioProps) {
  const [gender, setGender] = useState<StudioGender>("hijab");
  const [occasion, setOccasion] = useState<StudioOccasion>("bebas");
  const [maxBudget, setMaxBudget] = useState<number>(0);

  // Active outfit board state
  const [activeSlots, setActiveSlots] = useState<RagSkuCategory[]>([
    "atasan",
    "bawahan",
    "outer_hijab",
    "sepatu",
  ]);
  const [boardItems, setBoardItems] = useState<Partial<Record<RagSkuCategory, RagCatalogSku>>>({});
  const [lockedSlots, setLockedSlots] = useState<Partial<Record<RagSkuCategory, boolean>>>({});
  const [harmonyMeta, setHarmonyMeta] = useState<{
    score: number;
    label: string;
    ragLatencyMs: number;
    budgetSatisfied: boolean;
    catalogSize: number;
  }>({
    score: 96,
    label: "Balanced Neutral Harmony",
    ragLatencyMs: 0.4,
    budgetSatisfied: true,
    catalogSize: 888,
  });
  const [isShuffling, setIsShuffling] = useState<boolean>(true);
  const [savedFlag, setSavedFlag] = useState<boolean>(false);

  // Personal Color Nusantara interactive draping state
  const [skinToneId, setSkinToneId] = useState<NusantaraToneId>("medium");

  // Right-side 888-SKU Picker Panel state
  const [pickerSlot, setPickerSlot] = useState<RagSkuCategory>("atasan");
  const [pickerQuery, setPickerQuery] = useState<string>("");
  const [debouncedQuery, setDebouncedQuery] = useState<string>("");
  const [pickerBrand, setPickerBrand] = useState<string>("all");
  const [brandsList, setBrandsList] = useState<string[]>([]);
  const [pickerItems, setPickerItems] = useState<RagCatalogSku[]>([]);
  const [pickerMatched, setPickerMatched] = useState<number>(0);
  const [pickerOffset, setPickerOffset] = useState<number>(0);
  const [pickerLoading, setPickerLoading] = useState<boolean>(false);

  // Sync Nusantara skin tone from localStorage
  useEffect(() => {
    const loadTone = () => {
      try {
        const stored = localStorage.getItem("looku_personal_color");
        if (stored) setSkinToneId(normalizeToneId(stored));
      } catch {}
    };
    loadTone();
    window.addEventListener("looku_personal_color_updated", loadTone);
    return () => window.removeEventListener("looku_personal_color_updated", loadTone);
  }, []);

  const handleSelectSkinTone = (id: NusantaraToneId) => {
    setSkinToneId(id);
    try {
      localStorage.setItem("looku_personal_color", id);
      window.dispatchEvent(new Event("looku_personal_color_updated"));
    } catch {}
  };

  // Debounce picker search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(pickerQuery.trim()), 200);
    return () => clearTimeout(t);
  }, [pickerQuery]);

  // Execute Hybrid RAG Smart Shuffle API
  const runSmartShuffle = useCallback(
    async (opts?: {
      nextGender?: StudioGender;
      nextOccasion?: StudioOccasion;
      nextMaxBudget?: number;
      forceLocked?: Partial<Record<RagSkuCategory, string>>;
      clearLocks?: boolean;
    }) => {
      setIsShuffling(true);
      setSavedFlag(false);
      const targetGender = opts?.nextGender ?? gender;
      const targetOccasion = opts?.nextOccasion ?? occasion;
      const targetBudget = opts?.nextMaxBudget !== undefined ? opts.nextMaxBudget : maxBudget;

      const lockedIdMap: Partial<Record<RagSkuCategory, string>> = {};
      if (opts?.forceLocked) {
        Object.assign(lockedIdMap, opts.forceLocked);
      } else if (!opts?.clearLocks) {
        for (const [slotKey, isLocked] of Object.entries(lockedSlots)) {
          const s = slotKey as RagSkuCategory;
          if (isLocked && boardItems[s]?.id) {
            lockedIdMap[s] = boardItems[s]!.id;
          }
        }
      }

      const excludeSkuIds = Object.entries(boardItems)
        .filter(([slotKey, item]) => item && !lockedIdMap[slotKey as RagSkuCategory])
        .map(([, item]) => item!.id);

      try {
        const res = await fetch("/api/studio/shuffle", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gender: targetGender,
            occasion: targetOccasion,
            maxBudgetRp: targetBudget > 0 ? targetBudget : null,
            lockedSlots: lockedIdMap,
            excludeSkuIds,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.activeSlots)) setActiveSlots(data.activeSlots);
        if (data.items) setBoardItems(data.items);
        setHarmonyMeta({
          score: data.colorHarmonyScore || 94,
          label: data.colorHarmonyLabel || "Balanced Harmony",
          ragLatencyMs: data.ragLatencyMs || 0.4,
          budgetSatisfied: data.budgetSatisfied !== false,
          catalogSize: data.catalogSize || 888,
        });
      } catch {
      } finally {
        setIsShuffling(false);
      }
    },
    [gender, occasion, maxBudget, lockedSlots, boardItems]
  );

  // Initial mount: check `?sku=...` or `?gender=...` deep links, else run Smart Shuffle
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const params =
        typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
      const skuParam = params?.get("sku")?.trim();
      const genderParam = params?.get("gender")?.trim() as StudioGender | null;

      if (skuParam) {
        try {
          const r = await fetch(`/api/catalog?id=${encodeURIComponent(skuParam)}`);
          const d = r.ok ? await r.json() : null;
          if (!cancelled && d?.item) {
            const sku: RagCatalogSku = d.item;
            const inferredGender: StudioGender =
              sku.gender === "pria"
                ? "pria"
                : sku.subCategory === "hijab" || sku.hijabFriendly
                ? "hijab"
                : "wanita";
            setGender(inferredGender);
            setPickerSlot(sku.category);
            setLockedSlots({ [sku.category]: true });
            await runSmartShuffle({
              nextGender: inferredGender,
              forceLocked: { [sku.category]: sku.id },
            });
            onNotify?.({
              title: "Item Dipasang di Studio!",
              description: `${sku.brand} ${sku.name} dikunci & dipadukan otomatis oleh Hybrid RAG.`,
              type: "curate",
            });
            return;
          }
        } catch {}
      }

      if (!cancelled) {
        const initGender: StudioGender =
          genderParam === "pria" || genderParam === "wanita" || genderParam === "hijab"
            ? genderParam
            : "hijab";
        setGender(initGender);
        await runSmartShuffle({ nextGender: initGender, clearLocks: true });
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load right-side 888-SKU Picker items
  const fetchPickerItems = useCallback(
    async (nextOffset: number, append: boolean) => {
      setPickerLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("category", pickerSlot);
        if (gender === "hijab") {
          params.set("gender", "wanita");
          params.set("hijab", "true");
        } else {
          params.set("gender", gender);
        }
        if (pickerBrand !== "all") params.set("brand", pickerBrand);
        if (debouncedQuery) params.set("q", debouncedQuery);
        params.set("limit", "16");
        params.set("offset", String(nextOffset));

        const res = await fetch(`/api/catalog?${params.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.brands) && data.brands.length > 0) setBrandsList(data.brands);
        setPickerMatched(data.matchedCount || 0);
        setPickerItems((prev) => (append ? [...prev, ...(data.items || [])] : data.items || []));
      } catch {
      } finally {
        setPickerLoading(false);
      }
    },
    [pickerSlot, gender, pickerBrand, debouncedQuery]
  );

  useEffect(() => {
    setPickerOffset(0);
    void fetchPickerItems(0, false);
  }, [fetchPickerItems]);

  const handleSelectPickerSku = (sku: RagCatalogSku) => {
    setSavedFlag(false);
    setBoardItems((prev) => ({ ...prev, [sku.category]: sku }));
    setLockedSlots((prev) => ({ ...prev, [sku.category]: true }));

    if (sku.category === "atasan" && sku.subCategory === "dress") {
      setActiveSlots(["atasan", "outer_hijab", "sepatu", "aksesoris"]);
    } else if (sku.category === "bawahan" && !activeSlots.includes("bawahan")) {
      setActiveSlots(["atasan", "bawahan", "outer_hijab", "sepatu"]);
    } else if (sku.category === "aksesoris" && !activeSlots.includes("aksesoris")) {
      setActiveSlots((prev) =>
        prev.length >= 4 ? [...prev.slice(0, 3), "aksesoris"] : [...prev, "aksesoris"]
      );
    }
  };

  const handleToggleLock = (slot: RagSkuCategory) => {
    setLockedSlots((prev) => ({ ...prev, [slot]: !prev[slot] }));
  };

  const handleChangeGender = (nextG: StudioGender) => {
    if (nextG === gender) return;
    setGender(nextG);
    setLockedSlots({});
    setPickerBrand("all");
    void runSmartShuffle({ nextGender: nextG, clearLocks: true });
  };

  const activeOrderedSkus = useMemo(
    () => activeSlots.map((s) => boardItems[s]).filter(Boolean) as RagCatalogSku[],
    [activeSlots, boardItems]
  );

  const totalPriceRp = useMemo(
    () => activeOrderedSkus.reduce((sum, s) => sum + s.priceRp, 0),
    [activeOrderedSkus]
  );

  const uniqueSwatches = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of activeOrderedSkus) {
      if (!map.has(s.colorName)) map.set(s.colorName, s.colorHex);
    }
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [activeOrderedSkus]);

  // Compute live Personal Color Nusantara fit score from active SKUs + selected skin tone
  const activeSkinProfile = useMemo(
    () => NUSANTARA_SKIN_TONES.find((t) => t.id === skinToneId) || NUSANTARA_SKIN_TONES[2],
    [skinToneId]
  );

  const skinFitEvaluation = useMemo(() => {
    if (activeOrderedSkus.length === 0) {
      return { score: 92, verdict: "Menunggu kepingan outfit..." };
    }
    let matches = 0;
    for (const sku of activeOrderedSkus) {
      const tagMatch = Array.isArray(sku.skinTones) && sku.skinTones.includes(skinToneId);
      const kwMatch = activeSkinProfile.bestKeywords.test(`${sku.colorName} ${sku.colorFamily}`);
      if (tagMatch && kwMatch) matches += 1;
      else if (tagMatch || kwMatch) matches += 0.78;
      else matches += 0.55;
    }
    const ratio = matches / activeOrderedSkus.length;
    const score = Math.round(78 + ratio * 20);
    const verdict =
      score >= 94
        ? `Sangat Mencerahkan Kulit ${activeSkinProfile.label}`
        : score >= 88
        ? `Serasi & Seimbang untuk ${activeSkinProfile.label}`
        : `Kontras Cukup — Coba Tambah Aksen Netral`;
    return { score, verdict };
  }, [activeOrderedSkus, skinToneId, activeSkinProfile]);

  const buildRecommendationObject = useCallback((): OOTDRecommendation => {
    const heroSku = boardItems.atasan || boardItems.outer_hijab || activeOrderedSkus[0];
    return {
      id: `studio_mix_${Date.now()}`,
      title: `Studio Mix: ${activeOrderedSkus
        .slice(0, 2)
        .map((s) => s.brand)
        .join(" × ")}`,
      tagline: `${activeOrderedSkus.length} SKU Resmi Indonesia · ${formatRp(totalPriceRp)}`,
      overallVibe: harmonyMeta.label,
      comfortRating: 95,
      affordabilityRating: totalPriceRp <= 900000 ? 95 : 88,
      modestFriendly: gender === "hijab",
      skinToneMatch: `${activeSkinProfile.label} (${activeSkinProfile.undertone}) — ${skinFitEvaluation.score}%`,
      whyItWorks: `Diracik di LookU Mix & Match Studio (${activeOrderedSkus.length} SKU nyata · Harmoni Warna ${harmonyMeta.score}% · Cocok Kulit ${activeSkinProfile.label} ${skinFitEvaluation.score}%).`,
      stylingTip: activeSkinProfile.tip,
      colorPalette: uniqueSwatches,
      heroImage: heroSku?.imageUrl,
      visualSource: "real_packshot",
      createdAt: new Date().toISOString(),
      items: activeOrderedSkus.map((s) => ({
        category: s.category,
        skuId: s.id,
        name: s.name,
        brand: s.brand,
        isOfficialBrand: true,
        material: s.material,
        color: s.colorName,
        colorHex: s.colorHex,
        estimatedPrice: formatRp(s.priceRp),
        shopeeQuery: s.shopeeQuery || `${s.brand} ${s.name}`,
        shopeeUrl: s.shopeeUrl,
        brandUrl: s.productUrl || s.shopeeUrl,
        imageUrl: s.imageUrl,
      })),
    };
  }, [
    activeOrderedSkus,
    boardItems.atasan,
    boardItems.outer_hijab,
    totalPriceRp,
    harmonyMeta,
    gender,
    activeSkinProfile,
    skinFitEvaluation.score,
    uniqueSwatches,
  ]);

  const handleSaveCurrentOutfit = () => {
    if (activeOrderedSkus.length === 0) return;
    const outfit = buildRecommendationObject();
    try {
      const raw = localStorage.getItem("looku_saved_outfits");
      const prev: OOTDRecommendation[] = raw ? JSON.parse(raw) : [];
      localStorage.setItem("looku_saved_outfits", JSON.stringify([outfit, ...prev].slice(0, 40)));
      window.dispatchEvent(new Event("looku_saved_outfits_updated"));
      window.dispatchEvent(new Event("looku_saved_updated"));
      setSavedFlag(true);
      onSaveOutfit?.(outfit);
      onNotify?.({
        title: "Kombinasi Tersimpan di Lemari!",
        description: `${outfit.title} (${formatRp(totalPriceRp)})`,
        type: "success",
      });
    } catch {}
  };

  const handleExportCard = () => {
    if (activeOrderedSkus.length === 0) return;
    const outfit = buildRecommendationObject();
    onExportStory?.(outfit);
  };

  const askAiPrompt = useMemo(() => {
    if (activeOrderedSkus.length === 0) return "";
    const top = boardItems.atasan;
    const gLabel = gender === "hijab" ? "hijab modest" : gender;
    const base = top
      ? `Aku sedang memasang ${top.brand} ${top.name} (${top.colorName}) di Studio untuk kulit ${activeSkinProfile.label}, buatkan alternatif pasangan lengkap untuk ${gLabel}`
      : `Buatkan rekomendasi outfit lengkap untuk ${gLabel} kulit ${activeSkinProfile.label}`;
    return encodeURIComponent(
      maxBudget > 0 ? `${base} budget maksimal ${maxBudget / 1000}rb` : base
    );
  }, [activeOrderedSkus.length, boardItems.atasan, gender, maxBudget, activeSkinProfile.label]);

  const lockedCount = Object.values(lockedSlots).filter(Boolean).length;

  return (
    <section className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 pb-24 md:pb-12 space-y-6">
      {/* ================================================================ */}
      {/* TOP HEADER & HYBRID RAG SMART SHUFFLE CONTROL RIBBON             */}
      {/* ================================================================ */}
      <div className="space-y-4 pb-5 border-b border-[#181A18]/10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[10px] sm:text-[11px] font-mono">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{harmonyMeta.catalogSize} SKU Packshot · 17 Brand Indonesia · 0% Model</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#181A18] text-[#E6B39A] font-semibold">
                <Palette className="w-3 h-3" />
                <span>3-Stage Hybrid RAG · Personal Color Lab</span>
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-4xl font-normal text-[#181A18] tracking-tight">
              Mix &amp; Match Studio <span className="italic text-[#8C5A3C]">&amp; Flat-Lay Outfit Board</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#181A18]/65 max-w-2xl">
              <strong>100% foto produk murni tanpa manusia</strong> (atasan, bawahan, hijab/outer,
              sepatu &amp; tas) dari 17 brand resmi Indonesia — bebas padukan di{" "}
              <strong>Kanvas Flat-Lay</strong>, kunci item favorit, klik{" "}
              <strong>Acak Serasi AI</strong>, lalu cek kecocokan <strong>5 Rona Kulit Nusantara</strong>.
            </p>
          </div>

          {/* Primary Smart Shuffle CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isShuffling}
              onClick={() => void runSmartShuffle()}
              className="h-11 px-5 rounded-full bg-[#181A18] hover:bg-[#8C5A3C] disabled:opacity-60 text-[#FAF8F5] text-xs font-bold inline-flex items-center gap-2 shadow-md transition-all cursor-pointer active:scale-[0.98]"
            >
              <Shuffle className={`w-4 h-4 text-[#E6B39A] ${isShuffling ? "animate-spin" : ""}`} />
              <span>{isShuffling ? "Meracik RAG..." : "Acak Serasi AI"}</span>
              {lockedCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-white/15 text-[10px] font-mono">
                  {lockedCount} dikunci
                </span>
              )}
            </button>
            {lockedCount > 0 && (
              <button
                type="button"
                onClick={() => setLockedSlots({})}
                title="Buka semua kunci slot"
                className="h-11 px-3.5 rounded-full bg-[#EFECE6] hover:bg-[#E2DBD0] text-[#181A18] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Buka Kunci</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Gender Pills */}
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: "hijab", label: "Hijab / Modest" },
                { id: "wanita", label: "Wanita" },
                { id: "pria", label: "Pria" },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => handleChangeGender(g.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  gender === g.id
                    ? "bg-[#181A18] text-white border-[#181A18]"
                    : "bg-white text-[#181A18]/75 border-[#181A18]/15 hover:border-[#181A18]"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          {/* Occasion & Budget Constraints for Hybrid RAG Shuffle */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={occasion}
              onChange={(e) => {
                const v = e.target.value as StudioOccasion;
                setOccasion(v);
                void runSmartShuffle({ nextOccasion: v });
              }}
              aria-label="Filter Acara"
              className="h-9 px-3 rounded-xl bg-white border border-[#181A18]/20 text-xs font-medium text-[#181A18] outline-none cursor-pointer"
            >
              <option value="bebas">Semua Acara</option>
              <option value="kuliah">Kuliah / Kampus</option>
              <option value="kantor">Kantor / Presentasi</option>
              <option value="hangout">Hangout / Kafe</option>
              <option value="kondangan">Kondangan / Formal</option>
            </select>

            <select
              value={maxBudget}
              onChange={(e) => {
                const v = Number(e.target.value);
                setMaxBudget(v);
                void runSmartShuffle({ nextMaxBudget: v });
              }}
              aria-label="Batas Budget Total"
              className="h-9 px-3 rounded-xl bg-white border border-[#181A18]/20 text-xs font-medium text-[#181A18] outline-none cursor-pointer"
            >
              <option value={0}>Budget Bebas</option>
              <option value={800000}>≤ Rp 800.000 / Set</option>
              <option value={1200000}>≤ Rp 1.200.000 / Set</option>
              <option value={1800000}>≤ Rp 1.800.000 / Set</option>
              <option value={2500000}>≤ Rp 2.500.000 / Set</option>
            </select>
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* MAIN 2-COLUMN WORKBENCH: LEFT BOARD + RIGHT 888-SKU PICKER       */}
      {/* ================================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (7 cols): LIVE FLAT-LAY SILHOUETTE BOARD + 4-SLOT CONTROLS + PERSONAL COLOR LAB */}
        <div className="lg:col-span-7 space-y-5">
          {/* LIVE MAGAZINE FLAT-LAY OUTFIT COMPOSITION (100% HUMAN-FREE PACKSHOTS!) */}
          <div className="rounded-3xl bg-white border border-[#181A18]/12 shadow-sm overflow-hidden">
            <div className="px-4 sm:px-5 py-3 bg-[#FAF8F5] border-b border-[#181A18]/8 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#181A18]/75">
                  Kanvas Setelan Flat-Lay · 100% Produk Murni Tanpa Manusia
                </span>
              </div>
              <span className="text-[10px] font-mono text-[#8C5A3C] font-bold">
                Klik item untuk ganti slot
              </span>
            </div>

            <div className="p-4 sm:p-5 bg-gradient-to-b from-white via-[#FCFBF9] to-[#F7F4EE]">
              <div className="grid grid-cols-12 gap-3 sm:gap-4 items-stretch">
                {/* MAIN SILHOUETTE STACK (Left 7 cols): Top directly over Bottom (or Full Dress) */}
                <div className="col-span-7 flex flex-col gap-2">
                  {boardItems.bawahan ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setPickerSlot("atasan")}
                        className={`group relative h-[185px] sm:h-[215px] w-full rounded-2xl bg-white border transition-all overflow-hidden cursor-pointer ${
                          pickerSlot === "atasan"
                            ? "border-[#8C5A3C] ring-2 ring-[#8C5A3C]/20"
                            : "border-[#181A18]/8 hover:border-[#181A18]/30"
                        }`}
                      >
                        {boardItems.atasan ? (
                          <img
                            src={boardItems.atasan.imageUrl}
                            alt={boardItems.atasan.name}
                            className="absolute inset-0 w-full h-full object-contain p-2.5 group-hover:scale-[1.04] transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[11px] font-mono text-[#181A18]/35">
                            Atasan
                          </div>
                        )}
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#181A18]/80 text-white text-[8px] font-mono font-bold uppercase">
                          Atasan
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPickerSlot("bawahan")}
                        className={`group relative h-[195px] sm:h-[225px] w-full rounded-2xl bg-white border transition-all overflow-hidden cursor-pointer ${
                          pickerSlot === "bawahan"
                            ? "border-[#8C5A3C] ring-2 ring-[#8C5A3C]/20"
                            : "border-[#181A18]/8 hover:border-[#181A18]/30"
                        }`}
                      >
                        <img
                          src={boardItems.bawahan.imageUrl}
                          alt={boardItems.bawahan.name}
                          className="absolute inset-0 w-full h-full object-contain p-2.5 group-hover:scale-[1.04] transition-transform duration-300"
                        />
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#181A18]/80 text-white text-[8px] font-mono font-bold uppercase">
                          Bawahan
                        </span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPickerSlot("atasan")}
                      className={`group relative h-[388px] sm:h-[448px] w-full rounded-2xl bg-white border transition-all overflow-hidden cursor-pointer ${
                        pickerSlot === "atasan"
                          ? "border-[#8C5A3C] ring-2 ring-[#8C5A3C]/20"
                          : "border-[#181A18]/8 hover:border-[#181A18]/30"
                      }`}
                    >
                      {boardItems.atasan ? (
                        <img
                          src={boardItems.atasan.imageUrl}
                          alt={boardItems.atasan.name}
                          className="absolute inset-0 w-full h-full object-contain p-3 group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[#181A18]/35">
                          Memuat Setelan...
                        </div>
                      )}
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#181A18]/80 text-white text-[8px] font-mono font-bold uppercase">
                        Atasan / Dress
                      </span>
                    </button>
                  )}
                </div>

                {/* COMPANION COLUMN (Right 5 cols): Hijab/Outer on top, Shoes (+ Bag if Dress) below */}
                <div className="col-span-5 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setPickerSlot("outer_hijab")}
                    className={`group relative flex-1 min-h-[120px] w-full rounded-2xl bg-white border transition-all overflow-hidden cursor-pointer ${
                      pickerSlot === "outer_hijab"
                        ? "border-[#8C5A3C] ring-2 ring-[#8C5A3C]/20"
                        : "border-[#181A18]/8 hover:border-[#181A18]/30"
                    }`}
                  >
                    {boardItems.outer_hijab ? (
                      <img
                        src={boardItems.outer_hijab.imageUrl}
                        alt={boardItems.outer_hijab.name}
                        className="absolute inset-0 w-full h-full object-contain p-2.5 group-hover:scale-[1.04] transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[11px] font-mono text-[#181A18]/35">
                        {getSlotLabel("outer_hijab", gender)}
                      </div>
                    )}
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#181A18]/80 text-white text-[8px] font-mono font-bold uppercase">
                      {getSlotLabel("outer_hijab", gender)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPickerSlot("sepatu")}
                    className={`group relative flex-1 min-h-[120px] w-full rounded-2xl bg-white border transition-all overflow-hidden cursor-pointer ${
                      pickerSlot === "sepatu"
                        ? "border-[#8C5A3C] ring-2 ring-[#8C5A3C]/20"
                        : "border-[#181A18]/8 hover:border-[#181A18]/30"
                    }`}
                  >
                    {boardItems.sepatu ? (
                      <img
                        src={boardItems.sepatu.imageUrl}
                        alt={boardItems.sepatu.name}
                        className="absolute inset-0 w-full h-full object-contain p-3 group-hover:scale-[1.04] transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[11px] font-mono text-[#181A18]/35">
                        Sepatu
                      </div>
                    )}
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#181A18]/80 text-white text-[8px] font-mono font-bold uppercase">
                      Sepatu
                    </span>
                  </button>

                  {boardItems.aksesoris && (
                    <button
                      type="button"
                      onClick={() => setPickerSlot("aksesoris")}
                      className={`group relative flex-1 min-h-[115px] w-full rounded-2xl bg-white border transition-all overflow-hidden cursor-pointer ${
                        pickerSlot === "aksesoris"
                          ? "border-[#8C5A3C] ring-2 ring-[#8C5A3C]/20"
                          : "border-[#181A18]/8 hover:border-[#181A18]/30"
                      }`}
                    >
                      <img
                        src={boardItems.aksesoris.imageUrl}
                        alt={boardItems.aksesoris.name}
                        className="absolute inset-0 w-full h-full object-contain p-2.5 group-hover:scale-[1.04] transition-transform duration-300"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#181A18]/80 text-white text-[8px] font-mono font-bold uppercase">
                        Tas &amp; Aks.
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 4-Slot Interactive Garment Grid */}
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
            {activeSlots.map((slot) => {
              const sku = boardItems[slot];
              const isLocked = Boolean(lockedSlots[slot]);
              const isFocused = pickerSlot === slot;
              const slotTitle = getSlotLabel(slot, gender);

              return (
                <div
                  key={slot}
                  className={`group rounded-3xl bg-white border transition-all overflow-hidden flex flex-col justify-between ${
                    isFocused
                      ? "border-[#8C5A3C] ring-2 ring-[#8C5A3C]/20 shadow-md"
                      : "border-[#181A18]/12 hover:border-[#181A18]/35 shadow-2xs"
                  }`}
                >
                  {/* Overflow-Safe Pure Studio Packshot Stage */}
                  <div
                    onClick={() => setPickerSlot(slot)}
                    className="relative aspect-[4/5] w-full bg-white overflow-hidden cursor-pointer border-b border-[#181A18]/8"
                  >
                    {sku ? (
                      <img
                        src={sku.imageUrl}
                        alt={sku.name}
                        className="absolute inset-0 w-full h-full object-contain p-3.5 bg-white transition-transform duration-500 group-hover:scale-[1.04]"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = "/fallback-garment.svg";
                        }}
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-xs font-mono text-[#181A18]/40 animate-pulse">
                        Memuat {slotTitle}...
                      </div>
                    )}

                    {/* Top-Left Slot Badge */}
                    <span className="absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 rounded-full bg-[#181A18]/85 text-[#FAF8F5] text-[9px] font-mono font-bold uppercase tracking-wider">
                      {slotTitle}
                    </span>

                    {/* Top-Right Lock Toggle */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleLock(slot);
                      }}
                      title={
                        isLocked
                          ? "Slot dikunci (tidak berubah saat Acak Serasi AI)"
                          : "Klik untuk mengunci item ini"
                      }
                      className={`absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full flex items-center justify-center border shadow-xs transition-colors cursor-pointer ${
                        isLocked
                          ? "bg-[#8C5A3C] text-white border-[#8C5A3C]"
                          : "bg-white/90 hover:bg-[#181A18] text-[#181A18] hover:text-white border-black/10"
                      }`}
                    >
                      {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>

                    {/* Brand Tag Bottom-Left */}
                    {sku && (
                      <span className="absolute bottom-2.5 left-2.5 z-10 px-2 py-0.5 rounded-md bg-white/95 text-[#181A18] text-[9px] font-mono font-bold uppercase shadow-xs border border-black/10">
                        {sku.brand}
                      </span>
                    )}
                  </div>

                  {/* Card Details & Actions */}
                  <div className="p-3 sm:p-3.5 space-y-2">
                    {sku ? (
                      <>
                        <div className="space-y-0.5">
                          <div className="text-xs sm:text-sm font-semibold text-[#181A18] line-clamp-1">
                            {sku.name}
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1.5 text-[#181A18]/60 truncate">
                              <span
                                className="w-2.5 h-2.5 rounded-full ring-1 ring-black/15 shrink-0"
                                style={{ backgroundColor: sku.colorHex }}
                              />
                              <span className="truncate">{sku.colorName}</span>
                            </span>
                            <span className="font-mono font-bold text-[#181A18] shrink-0">
                              {formatRp(sku.priceRp)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setPickerSlot(slot)}
                            className={`flex-1 h-7 px-2 rounded-lg text-[10px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                              isFocused
                                ? "bg-[#8C5A3C] text-white"
                                : "bg-[#EFECE6] hover:bg-[#181A18] text-[#181A18] hover:text-white"
                            }`}
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>{isFocused ? "Pilih di Kanan →" : "Ganti"}</span>
                          </button>

                          {sku.productUrl && !sku.productUrl.includes("shopee.co.id") && (
                            <a
                              href={sku.productUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Buka halaman produk resmi"
                              className="h-7 px-2 rounded-lg bg-[#181A18] hover:bg-[#8C5A3C] text-white text-[10px] font-mono font-bold inline-flex items-center gap-0.5 transition-colors"
                            >
                              <span>Toko</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </a>
                          )}

                          <a
                            href={sku.shopeeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              trackAffiliateClick("shopee", sku.shopeeQuery || `${sku.brand} ${sku.name}`, "outfit_card")
                            }
                            title="Cari di Shopee Indonesia"
                            className="h-7 px-2 rounded-lg bg-orange-50 hover:bg-[#EE4D2D] text-[#EE4D2D] hover:text-white border border-orange-200 text-[10px] font-mono font-bold inline-flex items-center gap-0.5 transition-colors"
                          >
                            <span>Shopee</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </a>
                        </div>
                      </>
                    ) : (
                      <div className="h-14 flex items-center justify-center text-xs text-[#181A18]/45">
                        Pilih item di panel kanan
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Hybrid RAG Outfit Telemetry & Budget Strip */}
          <div className="rounded-2xl bg-white border border-[#181A18]/12 p-4 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
            <div className="space-y-0.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#181A18]/50">
                Total Kombinasi ({activeOrderedSkus.length} SKU Nyata)
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xl font-bold text-[#181A18]">
                  {formatRp(totalPriceRp)}
                </span>
                {maxBudget > 0 && (
                  <span
                    className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                      totalPriceRp <= maxBudget
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-amber-50 text-amber-800 border border-amber-200"
                    }`}
                  >
                    {totalPriceRp <= maxBudget ? "Sesuai Budget ✓" : `Melebihi ${formatRp(maxBudget)}`}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right space-y-0.5">
                <div className="text-[10px] font-mono uppercase text-[#181A18]/50 flex items-center justify-end gap-1">
                  <Sparkles className="w-3 h-3 text-[#8C5A3C]" />
                  <span>Harmoni Warna · RAG {harmonyMeta.ragLatencyMs} ms</span>
                </div>
                <div className="text-xs font-bold text-[#181A18]">
                  {harmonyMeta.score}% · {harmonyMeta.label}
                </div>
              </div>
              <div className="flex -space-x-1.5">
                {uniqueSwatches.slice(0, 4).map((sw, idx) => (
                  <span
                    key={idx}
                    title={sw.name}
                    className="w-6 h-6 rounded-full ring-2 ring-white border border-black/15"
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* ============================================================== */}
          {/* PERSONAL COLOR FIT CHECK (5 RONA NUSANTARA) + OOTD EXPORT CARD */}
          {/* ============================================================== */}
          <div className="rounded-3xl bg-[#181A18] text-[#FAF8F5] p-5 sm:p-6 shadow-xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[#E6B39A] text-[10px] font-mono font-bold uppercase tracking-wider">
                  <Palette className="w-3 h-3" />
                  <span>Personal Color Fit Check · 5 Rona Kulit Nusantara</span>
                </div>
                <h2 className="font-serif text-xl sm:text-2xl font-normal">
                  Uji Kecocokan Warna Setelan pada Kulitmu
                </h2>
              </div>

              <div className="shrink-0 px-3 py-1.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-right">
                <div className="text-[9px] font-mono uppercase text-emerald-300">Skor Draping</div>
                <div className="font-mono text-lg font-bold text-white leading-none mt-0.5">
                  {skinFitEvaluation.score}%
                </div>
              </div>
            </div>

            {/* 5 Interactive Nusantara Skin Tone Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {NUSANTARA_SKIN_TONES.map((tone) => {
                const active = tone.id === skinToneId;
                return (
                  <button
                    key={tone.id}
                    type="button"
                    onClick={() => handleSelectSkinTone(tone.id)}
                    className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                      active
                        ? "bg-white text-[#181A18] border-white shadow-md"
                        : "bg-white/[0.05] hover:bg-white/[0.12] text-white border-white/15"
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-full shrink-0 ring-2 ring-black/20"
                      style={{ backgroundColor: tone.hex }}
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold leading-tight truncate">{tone.label}</div>
                      <div
                        className={`text-[9px] font-mono ${
                          active ? "text-[#8C5A3C]" : "text-white/55"
                        }`}
                      >
                        {tone.undertone}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Visual Color Draping Strip: Skin Swatch Juxtaposed Against Mounted Outfit Colors */}
            <div className="p-3.5 rounded-2xl bg-white/[0.05] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase text-white/60">
                <span>Simulasi Draping Warna ({activeSkinProfile.label})</span>
                <span className="text-emerald-300 font-bold">{skinFitEvaluation.verdict}</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 h-12 rounded-xl overflow-hidden border border-white/15">
                <div
                  className="flex flex-col items-center justify-center px-1 text-center"
                  style={{ backgroundColor: activeSkinProfile.hex }}
                >
                  <span className="text-[8px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-black/55 text-white">
                    Kulit
                  </span>
                </div>
                {activeOrderedSkus.slice(0, 4).map((sku) => (
                  <div
                    key={sku.id}
                    title={`${getSlotLabel(sku.category, gender)}: ${sku.colorName}`}
                    className="flex flex-col items-center justify-center px-1 text-center"
                    style={{ backgroundColor: sku.colorHex }}
                  >
                    <span className="text-[8px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-black/55 text-white truncate max-w-full">
                      {getSlotLabel(sku.category, gender)}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-white/75 leading-relaxed">{activeSkinProfile.tip}</p>
            </div>

            {/* 3 Rock-Solid Zero-Failure Studio Actions */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={activeOrderedSkus.length === 0}
                onClick={handleExportCard}
                className="flex-1 min-w-[190px] h-11 px-5 rounded-xl bg-[#FAF8F5] hover:bg-[#E6B39A] text-[#181A18] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-md"
              >
                <Download className="w-4 h-4" />
                <span>Export Kartu OOTD (PNG)</span>
              </button>

              <button
                type="button"
                onClick={handleSaveCurrentOutfit}
                className={`h-11 px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  savedFlag
                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-200"
                    : "bg-white/5 hover:bg-white/15 border-white/15 text-white"
                }`}
              >
                {savedFlag ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Tersimpan</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-4 h-4" />
                    <span>Simpan Lemari</span>
                  </>
                )}
              </button>

              <Link
                href={`/?q=${askAiPrompt}`}
                className="h-11 px-4 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#E6B39A]" />
                <span>Diskusi di Chat AI</span>
              </Link>
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* RIGHT COLUMN (5 cols): LIVE 888-SKU MANUAL MIX & MATCH PICKER  */}
        {/* ============================================================== */}
        <aside className="lg:col-span-5 bg-white rounded-3xl border border-[#181A18]/12 shadow-sm overflow-hidden flex flex-col lg:sticky lg:top-24 lg:max-h-[calc(100vh-112px)]">
          {/* Picker Header */}
          <div className="p-4 border-b border-[#181A18]/10 bg-[#FAF8F5] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#8C5A3C]" />
                <h2 className="font-serif text-lg font-semibold text-[#181A18]">
                  Pilih Kepingan ({pickerMatched})
                </h2>
              </div>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-[#181A18] text-white font-bold">
                Slot: {getSlotLabel(pickerSlot, gender)}
              </span>
            </div>

            {/* Category Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
              {PICKER_TABS.map((tab) => {
                const label =
                  tab.id === "outer_hijab"
                    ? gender === "hijab"
                      ? "Hijab / Outer"
                      : "Outer"
                    : tab.label;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPickerSlot(tab.id)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                      pickerSlot === tab.id
                        ? "bg-[#181A18] text-white border-[#181A18]"
                        : "bg-white text-[#181A18]/75 border-[#181A18]/15 hover:border-[#181A18]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Search + 17 Brand Selector */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#181A18]/45 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  placeholder="Cari warna, bahan, nama..."
                  className="w-full h-9 pl-8 pr-7 rounded-xl bg-white border border-[#181A18]/15 text-xs text-[#181A18] placeholder:text-[#181A18]/40 outline-none focus:border-[#181A18]"
                />
                {pickerQuery && (
                  <button
                    type="button"
                    onClick={() => setPickerQuery("")}
                    aria-label="Hapus pencarian"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#181A18]/45 hover:text-[#181A18] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <select
                value={pickerBrand}
                onChange={(e) => setPickerBrand(e.target.value)}
                aria-label="Filter Brand"
                className="h-9 max-w-[140px] px-2.5 rounded-xl bg-white border border-[#181A18]/15 text-xs font-medium text-[#181A18] outline-none cursor-pointer"
              >
                <option value="all">Semua Brand</option>
                {brandsList.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Scrollable 2-Column Real SKU Picker Grid */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {pickerLoading && pickerItems.length === 0 ? (
              <div className="grid grid-cols-2 gap-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="rounded-2xl border border-[#181A18]/10 p-2 space-y-2 animate-pulse">
                    <div className="aspect-[4/5] rounded-xl bg-[#EFECE6]" />
                    <div className="h-3 w-3/4 bg-[#EFECE6] rounded" />
                  </div>
                ))}
              </div>
            ) : pickerItems.length === 0 ? (
              <div className="py-12 text-center space-y-1">
                <p className="font-serif text-base text-[#181A18]">Item tidak ditemukan</p>
                <p className="text-xs text-[#181A18]/55">
                  Coba ganti filter brand atau kata kunci pencarian.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  {pickerItems.map((sku) => {
                    const isSelected = boardItems[sku.category]?.id === sku.id;

                    return (
                      <button
                        key={sku.id}
                        type="button"
                        onClick={() => handleSelectPickerSku(sku)}
                        className={`group text-left rounded-2xl border overflow-hidden transition-all cursor-pointer flex flex-col justify-between bg-white ${
                          isSelected
                            ? "border-emerald-600 ring-2 ring-emerald-500/25"
                            : "border-[#181A18]/10 hover:border-[#181A18]/45"
                        }`}
                      >
                        <div className="relative aspect-[4/5] w-full bg-white overflow-hidden border-b border-[#181A18]/6">
                          <img
                            src={sku.imageUrl}
                            alt={sku.name}
                            loading="lazy"
                            decoding="async"
                            className="absolute inset-0 w-full h-full object-contain p-2.5 bg-white transition-transform duration-300 group-hover:scale-[1.04]"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = "/fallback-garment.svg";
                            }}
                          />
                          <span className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded bg-[#181A18]/80 text-white text-[8px] font-mono font-bold uppercase max-w-[95px] truncate">
                            {sku.brand}
                          </span>
                          {isSelected && (
                            <span className="absolute top-1.5 right-1.5 z-10 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[8px] font-mono font-bold inline-flex items-center gap-0.5">
                              <Check className="w-2.5 h-2.5" />
                              <span>Dipasang</span>
                            </span>
                          )}
                        </div>
                        <div className="p-2 space-y-0.5">
                          <div className="text-[11px] font-semibold text-[#181A18] line-clamp-1">
                            {sku.name}
                          </div>
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="inline-flex items-center gap-1 text-[#181A18]/55 truncate max-w-[75px]">
                              <span
                                className="w-2 h-2 rounded-full ring-1 ring-black/15 shrink-0"
                                style={{ backgroundColor: sku.colorHex }}
                              />
                              <span className="truncate">{sku.colorName}</span>
                            </span>
                            <span className="font-mono font-bold text-[#181A18]">
                              {formatRp(sku.priceRp)}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {pickerItems.length < pickerMatched && (
                  <button
                    type="button"
                    disabled={pickerLoading}
                    onClick={() => {
                      const next = pickerOffset + 16;
                      setPickerOffset(next);
                      void fetchPickerItems(next, true);
                    }}
                    className="w-full h-9 rounded-xl bg-[#EFECE6] hover:bg-[#181A18] hover:text-white text-[#181A18] text-xs font-bold transition-colors cursor-pointer"
                  >
                    {pickerLoading
                      ? "Memuat..."
                      : `Muat Lebih Banyak (${pickerItems.length}/${pickerMatched})`}
                  </button>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
