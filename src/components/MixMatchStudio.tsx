"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Shuffle,
  Lock,
  Unlock,
  Bookmark,
  CheckCircle2,
  ArrowUpRight,
  Search,
  Check,
  X,
  Download,
} from "lucide-react";
import type { RagCatalogSku, RagSkuCategory } from "@/lib/rag-types";
import type { OOTDRecommendation } from "@/lib/types";
import { trackAffiliateClick } from "@/lib/affiliate";
import {
  classifyGarmentProfile,
  getCanonicalHonestColor,
  inferEffectiveGender,
} from "@/lib/outfit-compatibility";
import {
  getUserTasteSummary,
  recordSavedOutfitTaste,
  recordStudioPickTaste,
} from "@/lib/user-taste-profile";

interface MixMatchStudioProps {
  onSaveOutfit?: (outfit: OOTDRecommendation) => void;
  onExportStory?: (outfit: OOTDRecommendation) => void;
  onNotify?: (toast: { title: string; description?: string; type?: "success" | "info" | "curate" }) => void;
}

type StudioGender = "wanita" | "hijab" | "pria";
type StudioOccasion = "bebas" | "kuliah" | "kantor" | "hangout" | "kondangan";

const PICKER_TABS: Array<{ id: RagSkuCategory; label: string }> = [
  { id: "atasan", label: "Atasan" },
  { id: "bawahan", label: "Bawahan" },
  { id: "outer_hijab", label: "Outer & Hijab" },
  { id: "sepatu", label: "Sepatu" },
  { id: "aksesoris", label: "Tas & Aksesori" },
];

function getSlotLabel(slot: RagSkuCategory, studioGender: StudioGender = "wanita"): string {
  if (slot === "atasan") return "Atasan";
  if (slot === "bawahan") return "Bawahan";
  if (slot === "outer_hijab") return studioGender === "hijab" ? "Outer / Hijab" : "Outer";
  if (slot === "sepatu") return "Sepatu";
  return "Tas";
}

function formatRp(val: number): string {
  return `Rp ${Math.round(val).toLocaleString("id-ID")}`;
}

interface FlatLaySlotTileProps {
  slot: RagSkuCategory;
  sku?: RagCatalogSku;
  slotLabel: string;
  isFocused: boolean;
  isLocked: boolean;
  heightClass: string;
  onFocus: () => void;
  onToggleLock: () => void;
}

function FlatLaySlotTile({
  sku,
  slotLabel,
  isFocused,
  isLocked,
  heightClass,
  onFocus,
  onToggleLock,
}: FlatLaySlotTileProps) {
  return (
    <div
      onClick={onFocus}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onFocus();
        }
      }}
      className={`group bg-white border transition-colors overflow-hidden flex flex-col cursor-pointer ${
        isFocused
          ? "border-[#181A18]"
          : "border-[#E5DDD0] hover:border-[#181A18]/40"
      }`}
    >
      {/* Pure Uncluttered Packshot Stage — ZERO text badges over the garment */}
      <div className={`relative w-full ${heightClass} bg-[#F5F1E9] overflow-hidden`}>
        {sku ? (
          <img
            src={sku.imageUrl}
            alt={sku.name}
            className="absolute inset-0 w-full h-full object-contain p-4 mix-blend-multiply transition-transform duration-500 group-hover:scale-[1.03]"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = "/fallback-garment.svg";
            }}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-[11px] text-[#9B968F] animate-pulse">
            Memuat {slotLabel}...
          </div>
        )}

        {/* Single Minimal Corner Lock Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleLock();
          }}
          title={
            isLocked
              ? "Slot dikunci (tetap saat Acak Serasi AI)"
              : "Kunci item ini agar tidak berubah saat diacak"
          }
          aria-label={isLocked ? `Buka kunci ${slotLabel}` : `Kunci ${slotLabel}`}
          className={`absolute top-2.5 right-2.5 z-10 w-7 h-7 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
            isLocked
              ? "bg-[#141414] text-white border-[#141414]"
              : "bg-white/90 text-[#66635E] hover:text-[#141414] border-black/10 opacity-80 group-hover:opacity-100"
          }`}
        >
          {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
        </button>
      </div>

      {/* Whisper-Quiet 2-Line Caption Strip Below Garment */}
      <div className="px-3 py-2.5 bg-[#FAF9F7] border-t border-black/[0.06] space-y-1">
        <div className="flex items-center justify-between gap-2 text-[10px] tracking-wider uppercase text-[#8E8A84]">
          <span className="truncate">
            {slotLabel}
            {sku ? ` · ${sku.brand}` : ""}
          </span>
          {sku && (
            <span className="text-[#181A18] font-semibold tabular-nums normal-case shrink-0">
              {formatRp(sku.priceRp)}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#141414] truncate">
            {sku ? sku.name : "Pilih produk"}
          </span>
          {sku && (
            <div
              className="flex items-center gap-2 shrink-0 text-[10px] text-[#66635E]"
              onClick={(e) => e.stopPropagation()}
            >
              {sku.productUrl && !sku.productUrl.includes("shopee.co.id") && (
                <a
                  href={sku.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackAffiliateClick("amazon", sku.shopeeQuery || `${sku.brand} ${sku.name}`, "outfit_card")
                  }
                  title="Buka Halaman Produk Amazon"
                  className="hover:text-[#141414] inline-flex items-center gap-0.5 underline-offset-2 hover:underline"
                >
                  <span>Amazon</span>
                  <ArrowUpRight className="w-2.5 h-2.5" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MixMatchStudio({
  onSaveOutfit,
  onExportStory,
  onNotify,
}: MixMatchStudioProps) {
  const [gender, setGender] = useState<StudioGender>("wanita");
  const [occasion, setOccasion] = useState<StudioOccasion>("bebas");
  const [maxBudget, setMaxBudget] = useState<number>(0);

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
    label: "Balanced Harmony",
    ragLatencyMs: 0.4,
    budgetSatisfied: true,
    catalogSize: 1000,
  });
  const [isShuffling, setIsShuffling] = useState<boolean>(true);
  const [savedFlag, setSavedFlag] = useState<boolean>(false);

  const [pickerSlot, setPickerSlot] = useState<RagSkuCategory>("atasan");
  const [pickerQuery, setPickerQuery] = useState<string>("");
  const [debouncedQuery, setDebouncedQuery] = useState<string>("");
  const [pickerBrand, setPickerBrand] = useState<string>("all");
  const [brandsList, setBrandsList] = useState<string[]>([]);
  const [pickerItems, setPickerItems] = useState<RagCatalogSku[]>([]);
  const [pickerMatched, setPickerMatched] = useState<number>(0);
  const [pickerOffset, setPickerOffset] = useState<number>(0);
  const [pickerLoading, setPickerLoading] = useState<boolean>(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(pickerQuery.trim()), 200);
    return () => clearTimeout(t);
  }, [pickerQuery]);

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
            userTasteProfile: getUserTasteSummary(),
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
          catalogSize: data.catalogSize || 1000,
        });
      } catch {
      } finally {
        setIsShuffling(false);
      }
    },
    [gender, occasion, maxBudget, lockedSlots, boardItems]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const params =
        typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
      const skuParam = params?.get("sku")?.trim();
      const skusParam = params?.get("skus")?.trim();
      const genderParam = params?.get("gender")?.trim() as StudioGender | null;

      if (skusParam) {
        const ids = skusParam
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean)
          .slice(0, 5);
        if (ids.length > 0) {
          try {
            const loaded = await Promise.all(
              ids.map(async (id) => {
                const r = await fetch(`/api/catalog?id=${encodeURIComponent(id)}`);
                const d = r.ok ? await r.json() : null;
                return (d?.item as RagCatalogSku) || null;
              })
            );
            const validSkus = loaded.filter((x): x is RagCatalogSku => Boolean(x));
            if (!cancelled && validSkus.length > 0) {
              const inferredGender: StudioGender =
                genderParam === "pria" || genderParam === "hijab" || genderParam === "wanita"
                  ? genderParam
                  : validSkus.some((s) => inferEffectiveGender(s) === "pria")
                  ? "pria"
                  : "wanita";
              const lockMap: Partial<Record<RagSkuCategory, string>> = {};
              const lockFlags: Partial<Record<RagSkuCategory, boolean>> = {};
              for (const s of validSkus) {
                if (!lockMap[s.category]) {
                  lockMap[s.category] = s.id;
                  lockFlags[s.category] = true;
                }
              }
              setGender(inferredGender);
              setPickerSlot(validSkus[0].category);
              setLockedSlots(lockFlags);
              await runSmartShuffle({
                nextGender: inferredGender,
                forceLocked: lockMap,
              });
              onNotify?.({
                title: "Setelan AI Dimuat ke Studio",
                description: `${Object.keys(lockMap).length} item dari AI Stylist siap dipadu-padankan.`,
                type: "curate",
              });
              return;
            }
          } catch {}
        }
      }

      if (skuParam) {
        try {
          const r = await fetch(`/api/catalog?id=${encodeURIComponent(skuParam)}`);
          const d = r.ok ? await r.json() : null;
          if (!cancelled && d?.item) {
            const sku: RagCatalogSku = d.item;
            const eff = inferEffectiveGender(sku);
            const inferredGender: StudioGender =
              eff === "pria"
                ? "pria"
                : eff === "wanita"
                ? genderParam === "hijab"
                  ? "hijab"
                  : "wanita"
                : sku.gender === "pria"
                ? "pria"
                : "wanita";
            setGender(inferredGender);
            setPickerSlot(sku.category);
            setLockedSlots({ [sku.category]: true });
            await runSmartShuffle({
              nextGender: inferredGender,
              forceLocked: { [sku.category]: sku.id },
            });
            onNotify?.({
              title: "Item Dipasang di Studio",
              description: `${sku.brand} ${sku.name} dikunci & dipadukan otomatis.`,
              type: "curate",
            });
            return;
          }
        } catch {}
      }

      if (!cancelled) {
        const initGender: StudioGender =
          genderParam === "pria" ? "pria" : genderParam === "hijab" ? "hijab" : "wanita";
        setGender(initGender);
        await runSmartShuffle({ nextGender: initGender, clearLocks: true });
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchPickerItems = useCallback(
    async (nextOffset: number, append: boolean) => {
      setPickerLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("category", pickerSlot);
        params.set("gender", gender);
        params.set("clean", "true");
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

    const pickedProfile = classifyGarmentProfile(sku);
    recordStudioPickTaste({
      id: sku.id,
      brand: sku.brand,
      color: pickedProfile.honestColor.canonical || pickedProfile.honestColor.label,
      priceRp: sku.priceRp,
      formality: pickedProfile.formality,
    });
    if (sku.category === "atasan" && pickedProfile.layerRole === "dress_onepiece") {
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

  const b2bBundleMetrics = useMemo(() => {
    const count = activeOrderedSkus.length;
    if (count === 0) {
      return {
        totalUsd: 0,
        avgRating: 0,
        avgHighDemandPct: 0,
        clusterCounts: [] as Array<{ label: string; count: number; isRisk: boolean }>,
        riskItems: [] as RagCatalogSku[],
        compareHref: "/analytics",
      };
    }
    const totalUsd = activeOrderedSkus.reduce((sum, s) => sum + (s.priceUsd ?? s.priceRp / 16000), 0);
    const avgRating = activeOrderedSkus.reduce((sum, s) => sum + (s.rating || 0), 0) / count;
    const avgHighDemandPct = Math.round(
      (activeOrderedSkus.reduce((sum, s) => sum + (s.mlHighDemandProb || 0), 0) / count) * 100
    );
    const bucketMap: Record<string, { label: string; count: number; isRisk: boolean }> = {};
    const riskItems: RagCatalogSku[] = [];
    for (const s of activeOrderedSkus) {
      const seg = s.mlSegmentName || "Value & Emerging";
      const lower = seg.toLowerCase();
      const short = lower.includes("flagship")
        ? "Flagship"
        : lower.includes("premium")
        ? "Premium"
        : lower.includes("risk")
        ? "Quality-Risk"
        : "Value";
      const isRisk = short === "Quality-Risk";
      if (isRisk) riskItems.push(s);
      if (!bucketMap[short]) bucketMap[short] = { label: short, count: 0, isRisk };
      bucketMap[short].count += 1;
    }
    const first = activeOrderedSkus[0]?.id;
    const second = activeOrderedSkus[1]?.id;
    const params = new URLSearchParams();
    if (first) params.set("skuA", first);
    if (second) params.set("skuB", second);
    return {
      totalUsd,
      avgRating,
      avgHighDemandPct,
      clusterCounts: Object.values(bucketMap),
      riskItems,
      compareHref: params.toString() ? `/analytics?${params.toString()}` : "/analytics",
    };
  }, [activeOrderedSkus]);

  const uniqueSwatches = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of activeOrderedSkus) {
      const honest = getCanonicalHonestColor(s);
      const label = honest.canonical || (!honest.isFallback ? honest.label : null);
      const hex = honest.hex || s.colorHex;
      if (label && hex && !map.has(label)) map.set(label, hex);
    }
    if (map.size === 0) {
      for (const s of activeOrderedSkus) {
        if (!map.has("Netral Editorial")) map.set("Netral Editorial", s.colorHex || "#6B655E");
      }
    }
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [activeOrderedSkus]);

  const buildRecommendationObject = useCallback((): OOTDRecommendation => {
    const heroSku = boardItems.atasan || boardItems.outer_hijab || activeOrderedSkus[0];
    return {
      id: `studio_mix_${Date.now()}`,
      title: `Studio Mix: ${activeOrderedSkus
        .slice(0, 2)
        .map((s) => s.brand)
        .join(" × ")}`,
      tagline: `${activeOrderedSkus.length} SKU UCSD Amazon 2023 · $${b2bBundleMetrics.totalUsd.toFixed(2)} (${formatRp(totalPriceRp)})`,
      overallVibe: harmonyMeta.label,
      comfortRating: 95,
      affordabilityRating: totalPriceRp <= 900000 ? 95 : 88,
      modestFriendly: gender === "hijab",
      skinToneMatch: `Harmoni warna ${harmonyMeta.label} (${harmonyMeta.score}%)`,
      whyItWorks: `Diracik di LookU Flat-Lay Studio (${activeOrderedSkus.length} SKU · Harmoni Warna ${harmonyMeta.score}% · Peluang High-Demand ${b2bBundleMetrics.avgHighDemandPct}%).`,
      stylingTip: `Rata-rata rating paket ★ ${b2bBundleMetrics.avgRating.toFixed(2)} dari katalog terkurasi UCSD Amazon 2023.`,
      colorPalette: uniqueSwatches,
      heroImage: heroSku?.imageUrl,
      visualSource: "real_packshot",
      createdAt: new Date().toISOString(),
      items: activeOrderedSkus.map((s) => {
        const honest = getCanonicalHonestColor(s);
        return {
          category: s.category,
          skuId: s.id,
          name: s.name,
          brand: s.brand,
          isOfficialBrand: true,
          material: s.material,
          color: honest.canonical || (!honest.isFallback ? honest.label : "Sesuai foto produk"),
          colorHex: honest.hex || s.colorHex,
          estimatedPrice: formatRp(s.priceRp),
          shopeeQuery: s.shopeeQuery || `${s.brand} ${s.name}`,
          shopeeUrl: s.shopeeUrl,
          brandUrl: s.productUrl || s.shopeeUrl,
          imageUrl: s.imageUrl,
        };
      }),
    };
  }, [
    activeOrderedSkus,
    boardItems.atasan,
    boardItems.outer_hijab,
    gender,
    totalPriceRp,
    harmonyMeta,
    b2bBundleMetrics,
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
      recordSavedOutfitTaste(
        activeOrderedSkus.map((s) => {
          const p = classifyGarmentProfile(s);
          return {
            brand: s.brand,
            color: p.honestColor.canonical || p.honestColor.label,
            priceRp: s.priceRp,
            formality: p.formality,
          };
        })
      );
      setSavedFlag(true);
      onSaveOutfit?.(outfit);
      onNotify?.({
        title: "Tersimpan di Lemari",
        description: `${outfit.title} (${formatRp(totalPriceRp)})`,
        type: "success",
      });
    } catch {}
  };

  const handleExportCard = () => {
    if (activeOrderedSkus.length === 0) return;
    onExportStory?.(buildRecommendationObject());
  };

  const askAiPrompt = useMemo(() => {
    if (activeOrderedSkus.length === 0) return "";
    const top = boardItems.atasan;
    const honestTopColor = top ? getCanonicalHonestColor(top) : null;
    const colorSuffix =
      honestTopColor && !honestTopColor.isFallback && honestTopColor.canonical
        ? ` (${honestTopColor.canonical})`
        : "";
    const genderLabel = gender === "hijab" ? "wanita hijab" : gender;
    const base = top
      ? `Aku sedang memasang ${top.brand} ${top.name}${colorSuffix} di Studio, buatkan alternatif padu padan setelan lengkap untuk ${genderLabel}`
      : `Buatkan rekomendasi setelan outfit lengkap untuk ${genderLabel}`;
    return encodeURIComponent(
      maxBudget > 0 ? `${base} budget maksimal ${maxBudget / 1000}rb` : base
    );
  }, [activeOrderedSkus.length, boardItems.atasan, gender, maxBudget]);

  const lockedCount = Object.values(lockedSlots).filter(Boolean).length;
  const hasBottom = activeSlots.includes("bawahan") && Boolean(boardItems.bawahan);

  return (
    <section className="w-full max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-6 pb-24 md:pb-12 space-y-6">
      {/* ================================================================ */}
      {/* 1. CLEAN SINGLE-ROW STUDIO TOOLBAR (INDYX × COS)                 */}
      {/* ================================================================ */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#E8DFD1]">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <h1 className="font-sans font-normal tracking-[-0.03em] text-3xl sm:text-[34px] text-[#111111]">
            Studio Flat-Lay
          </h1>

          {/* Clean Underline Gender Tabs */}
          <div className="flex items-center gap-5 sm:border-l sm:border-[#E8DFD1] sm:pl-6">
            {(
              [
                { id: "wanita", label: "Wanita" },
                { id: "hijab", label: "Hijab" },
                { id: "pria", label: "Pria" },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => handleChangeGender(g.id)}
                className={`py-1 text-xs uppercase tracking-[0.14em] font-semibold transition-colors cursor-pointer border-b-[1.5px] ${
                  gender === g.id
                    ? "text-[#181A18] border-[#181A18]"
                    : "text-[#8A7A68] border-transparent hover:text-[#BA5D38]"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right Controls: Occasion, Budget & Acak Serasi AI */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={occasion}
            onChange={(e) => {
              const v = e.target.value as StudioOccasion;
              setOccasion(v);
              void runSmartShuffle({ nextOccasion: v });
            }}
            aria-label="Filter Acara"
            className="py-1.5 px-3 rounded-full leading-normal bg-white border border-[#141D2F]/15 text-xs text-[#141D2F] outline-none cursor-pointer hover:border-[#141D2F]/40"
          >
            <option value="bebas">Semua Acara</option>
            <option value="kuliah">Kuliah</option>
            <option value="kantor">Kantor</option>
            <option value="hangout">Hangout</option>
            <option value="kondangan">Kondangan</option>
          </select>

          <select
            value={maxBudget}
            onChange={(e) => {
              const v = Number(e.target.value);
              setMaxBudget(v);
              void runSmartShuffle({ nextMaxBudget: v });
            }}
            aria-label="Batas Budget Total"
            className="py-1.5 px-3 rounded-full leading-normal bg-white border border-[#141D2F]/15 text-xs text-[#141D2F] outline-none cursor-pointer hover:border-[#141D2F]/40"
          >
            <option value={0}>Budget Bebas</option>
            <option value={800000}>≤ Rp 800rb</option>
            <option value={1200000}>≤ Rp 1,2jt</option>
            <option value={1800000}>≤ Rp 1,8jt</option>
            <option value={2500000}>≤ Rp 2,5jt</option>
          </select>

          {lockedCount > 0 && (
            <button
              type="button"
              onClick={() => setLockedSlots({})}
              className="h-9 px-3 rounded-lg border border-black/12 bg-white hover:border-black/40 text-xs text-[#66635E] hover:text-[#141414] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Buka ({lockedCount})</span>
            </button>
          )}

          <button
            type="button"
            disabled={isShuffling}
            onClick={() => void runSmartShuffle()}
            className="h-9 px-4 bg-[#181A18] hover:bg-[#BA5D38] disabled:opacity-50 text-white text-[11px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Shuffle className={`w-3.5 h-3.5 ${isShuffling ? "animate-spin" : ""}`} />
            <span>{isShuffling ? "Meracik..." : "Acak Serasi"}</span>
          </button>
        </div>
      </div>

      {/* ================================================================ */}
      {/* 2. MAIN 2-COLUMN UNIFIED WORKBENCH (ZERO DUPLICATE CARDS!)       */}
      {/* ================================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* LEFT COLUMN (7 cols): SINGLE FLAT-LAY CANVAS + SUMMARY + B2B BUNDLE INTELLIGENCE */}
        <div className="lg:col-span-7 space-y-4">
          {/* THE SINGLE UNIFIED FLAT-LAY BOARD */}
          <div className="bg-[#FAF8F4] border border-[#E5DDD0] p-4 sm:p-5">
            <div className="grid grid-cols-12 gap-3.5 items-stretch">
              {/* Main Silhouette Column (Left 7 cols): Top directly over Bottom (or Full Dress / Hero Anchor) */}
              <div className="col-span-12 sm:col-span-7 flex flex-col gap-3.5">
                {hasBottom ? (
                  <>
                    {(activeSlots.includes("atasan") || boardItems.atasan) && (
                      <FlatLaySlotTile
                        slot="atasan"
                        sku={boardItems.atasan}
                        slotLabel={getSlotLabel("atasan", gender)}
                        isFocused={pickerSlot === "atasan"}
                        isLocked={Boolean(lockedSlots.atasan)}
                        heightClass="h-[200px] sm:h-[220px]"
                        onFocus={() => setPickerSlot("atasan")}
                        onToggleLock={() => handleToggleLock("atasan")}
                      />
                    )}
                    <FlatLaySlotTile
                      slot="bawahan"
                      sku={boardItems.bawahan}
                      slotLabel={getSlotLabel("bawahan", gender)}
                      isFocused={pickerSlot === "bawahan"}
                      isLocked={Boolean(lockedSlots.bawahan)}
                      heightClass={
                        activeSlots.includes("atasan") || boardItems.atasan
                          ? "h-[205px] sm:h-[225px]"
                          : "h-[360px] sm:h-[495px]"
                      }
                      onFocus={() => setPickerSlot("bawahan")}
                      onToggleLock={() => handleToggleLock("bawahan")}
                    />
                  </>
                ) : boardItems.atasan || activeSlots.includes("atasan") ? (
                  <FlatLaySlotTile
                    slot="atasan"
                    sku={boardItems.atasan}
                    slotLabel="Dress / Atasan"
                    isFocused={pickerSlot === "atasan"}
                    isLocked={Boolean(lockedSlots.atasan)}
                    heightClass="h-[360px] sm:h-[495px]"
                    onFocus={() => setPickerSlot("atasan")}
                    onToggleLock={() => handleToggleLock("atasan")}
                  />
                ) : (
                  <FlatLaySlotTile
                    slot="outer_hijab"
                    sku={boardItems.outer_hijab}
                    slotLabel={getSlotLabel("outer_hijab", gender)}
                    isFocused={pickerSlot === "outer_hijab"}
                    isLocked={Boolean(lockedSlots.outer_hijab)}
                    heightClass="h-[360px] sm:h-[495px]"
                    onFocus={() => setPickerSlot("outer_hijab")}
                    onToggleLock={() => handleToggleLock("outer_hijab")}
                  />
                )}
              </div>

              {/* Companion Column (Right 5 cols): Outer/Hijab + Shoes + Accessory when active */}
              <div className="col-span-12 sm:col-span-5 flex flex-col gap-3.5">
                {(activeSlots.includes("outer_hijab") || boardItems.outer_hijab) &&
                  (hasBottom || Boolean(boardItems.atasan) || activeSlots.includes("atasan")) && (
                    <FlatLaySlotTile
                      slot="outer_hijab"
                      sku={boardItems.outer_hijab}
                      slotLabel={getSlotLabel("outer_hijab", gender)}
                      isFocused={pickerSlot === "outer_hijab"}
                      isLocked={Boolean(lockedSlots.outer_hijab)}
                      heightClass={boardItems.aksesoris && !hasBottom ? "h-[140px]" : "h-[200px] sm:h-[220px]"}
                      onFocus={() => setPickerSlot("outer_hijab")}
                      onToggleLock={() => handleToggleLock("outer_hijab")}
                    />
                  )}
                <FlatLaySlotTile
                  slot="sepatu"
                  sku={boardItems.sepatu}
                  slotLabel="Sepatu"
                  isFocused={pickerSlot === "sepatu"}
                  isLocked={Boolean(lockedSlots.sepatu)}
                  heightClass={
                    boardItems.aksesoris &&
                    (activeSlots.includes("outer_hijab") || Boolean(boardItems.outer_hijab)) &&
                    !hasBottom
                      ? "h-[140px]"
                      : "h-[205px] sm:h-[225px]"
                  }
                  onFocus={() => setPickerSlot("sepatu")}
                  onToggleLock={() => handleToggleLock("sepatu")}
                />
                {boardItems.aksesoris && (
                  <FlatLaySlotTile
                    slot="aksesoris"
                    sku={boardItems.aksesoris}
                    slotLabel="Tas & Aksesori"
                    isFocused={pickerSlot === "aksesoris"}
                    isLocked={Boolean(lockedSlots.aksesoris)}
                    heightClass={
                      activeSlots.includes("outer_hijab") && !hasBottom
                        ? "h-[135px]"
                        : "h-[200px] sm:h-[220px]"
                    }
                    onFocus={() => setPickerSlot("aksesoris")}
                    onToggleLock={() => handleToggleLock("aksesoris")}
                  />
                )}
              </div>
            </div>
          </div>

          {/* CLEAN SUMMARY & ACTION STRIP */}
          <div className="bg-white border border-[#E5DDD0] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5">
              <div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#8A7A68]">
                  Total ({activeOrderedSkus.length} item)
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-lg font-semibold text-[#181A18] tabular-nums">
                    {formatRp(totalPriceRp)}
                  </span>
                  {maxBudget > 0 && (
                    <span className="text-[11px] text-[#66635E]">
                      {totalPriceRp <= maxBudget ? "· Sesuai budget" : `· Di atas ${formatRp(maxBudget)}`}
                    </span>
                  )}
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-2.5 pl-5 border-l border-black/10">
                <div className="flex -space-x-1">
                  {uniqueSwatches.slice(0, 4).map((sw, idx) => (
                    <span
                      key={idx}
                      title={sw.name}
                      className="w-4 h-4 rounded-full ring-2 ring-white border border-black/15"
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
                <div className="text-xs text-[#66635E]">
                  <span className="text-[#141414] font-medium">{harmonyMeta.score}%</span>{" "}
                  <span>{harmonyMeta.label}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={activeOrderedSkus.length === 0}
                onClick={handleExportCard}
                className="h-9 px-4 bg-[#181A18] hover:bg-[#BA5D38] text-white text-[11px] font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export PNG</span>
              </button>

              <button
                type="button"
                onClick={handleSaveCurrentOutfit}
                className={`h-9 px-4 border text-[11px] font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  savedFlag
                    ? "border-[#1F5E3B]/30 bg-[#EDF5F0] text-[#1F5E3B]"
                    : "border-[#DED5C6] bg-white hover:border-[#181A18] text-[#181A18]"
                }`}
              >
                {savedFlag ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Tersimpan</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>Simpan</span>
                  </>
                )}
              </button>

              <Link
                href={`/?q=${askAiPrompt}`}
                className="h-9 px-4 border border-[#DED5C6] bg-white hover:border-[#181A18] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#181A18] inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Tanya Stylist</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#BA5D38]" />
              </Link>
            </div>
          </div>

          {/* PUBLIC OUTFIT SET SUMMARY PANEL */}
          {activeOrderedSkus.length > 0 && (
            <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#66635E]">
                    Ringkasan Set Outfit · {activeOrderedSkus.length} Produk Terpilih
                  </div>
                  <div className="text-xs text-[#66635E] mt-0.5">
                    Estimasi total harga dan kualitas ulasan pembeli untuk padu padan yang sedang diracik
                  </div>
                </div>
                <Link
                  href="/lookbook"
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-black/15 bg-white hover:border-[#141414] text-[#141414] text-xs font-medium transition-colors"
                >
                  <span>Jelajahi Katalog</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                <div className="rounded-xl bg-white border border-black/[0.06] p-2.5 sm:p-3 flex flex-col justify-between">
                  <div className="text-[11px] leading-snug text-[#66635E]">Estimasi Harga (USD)</div>
                  <div className="font-semibold text-sm sm:text-base text-[#111111] tabular-nums whitespace-nowrap mt-1">
                    ${b2bBundleMetrics.totalUsd.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl bg-white border border-black/[0.06] p-2.5 sm:p-3 flex flex-col justify-between">
                  <div className="text-[11px] leading-snug text-[#66635E]">Rata-Rata Rating</div>
                  <div className="font-semibold text-sm sm:text-base text-[#111111] tabular-nums whitespace-nowrap mt-1">
                    ★ {b2bBundleMetrics.avgRating.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl bg-white border border-black/[0.06] p-2.5 sm:p-3 flex flex-col justify-between">
                  <div className="text-[11px] leading-snug text-[#66635E]">Kelengkapan Slot</div>
                  <div className="font-semibold text-sm sm:text-base text-[#1F5E3B] tabular-nums whitespace-nowrap mt-1">
                    {activeOrderedSkus.length} / 4 Item
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ============================================================== */}
        {/* RIGHT COLUMN (5 cols): COS-STYLE CLEAN PACKSHOT PICKER         */}
        {/* ============================================================== */}
        <aside className="lg:col-span-5 bg-white rounded-2xl border border-black/[0.08] overflow-hidden flex flex-col lg:sticky lg:top-[84px] lg:max-h-[calc(100vh-104px)]">
          {/* Minimal Picker Header */}
          <div className="px-4 pt-4 pb-3 border-b border-black/[0.07] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-[#141414]">
                Pilih {getSlotLabel(pickerSlot, gender)}
              </h2>
              <span className="text-[11px] font-mono text-[#8E8A84]">{pickerMatched} produk</span>
            </div>

            {/* Clean Underline Category Tabs */}
            <div className="flex items-center gap-4 overflow-x-auto no-scrollbar border-b border-black/[0.06] -mx-4 px-4">
              {PICKER_TABS.map((tab) => {
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPickerSlot(tab.id)}
                    className={`shrink-0 pb-2 text-xs transition-colors cursor-pointer border-b-[1.5px] ${
                      pickerSlot === tab.id
                        ? "text-[#141414] font-medium border-[#141414]"
                        : "text-[#8E8A84] border-transparent hover:text-[#141414]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Compact Search + Brand Filter */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#8E8A84] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  placeholder="Cari warna atau nama..."
                  className="w-full h-8 pl-8 pr-7 rounded-lg bg-[#FAF9F7] border border-black/10 focus:border-black/40 text-xs text-[#141414] outline-none"
                />
                {pickerQuery && (
                  <button
                    type="button"
                    onClick={() => setPickerQuery("")}
                    aria-label="Hapus pencarian"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8E8A84] hover:text-[#141414] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <select
                value={pickerBrand}
                onChange={(e) => setPickerBrand(e.target.value)}
                aria-label="Filter Brand"
                className="py-1.5 px-3 max-w-[135px] rounded-full leading-normal bg-[#FAF9F7] border border-black/10 text-xs text-[#2A211C] outline-none cursor-pointer"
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

          {/* Scrollable COS-Style 2-Column Packshot Grid (ZERO Badges Over Photos!) */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {pickerLoading && pickerItems.length === 0 ? (
              <div className="grid grid-cols-2 gap-3.5">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="space-y-2 animate-pulse">
                    <div className="aspect-[4/5] rounded-xl bg-[#F4F3F0]" />
                    <div className="h-3 w-3/4 bg-[#F4F3F0] rounded" />
                  </div>
                ))}
              </div>
            ) : pickerItems.length === 0 ? (
              <div className="py-12 text-center space-y-1">
                <p className="text-sm text-[#141414]">Item tidak ditemukan</p>
                <p className="text-xs text-[#8E8A84]">Coba ganti brand atau kata kunci.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-x-3.5 gap-y-5">
                  {pickerItems.map((sku) => {
                    const isSelected = boardItems[sku.category]?.id === sku.id;

                    return (
                      <button
                        key={sku.id}
                        type="button"
                        onClick={() => handleSelectPickerSku(sku)}
                        className="group text-left cursor-pointer flex flex-col space-y-2"
                      >
                        <div
                          className={`relative aspect-[4/5] w-full rounded-xl bg-white overflow-hidden border transition-colors ${
                            isSelected
                              ? "border-[#141414] ring-1 ring-[#141414]/15"
                              : "border-black/[0.07] group-hover:border-black/30"
                          }`}
                        >
                          <img
                            src={sku.imageUrl}
                            alt={sku.name}
                            loading="lazy"
                            decoding="async"
                            className="absolute inset-0 w-full h-full object-contain p-3 bg-white transition-transform duration-300 group-hover:scale-[1.04]"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = "/fallback-garment.svg";
                            }}
                          />
                          {isSelected && (
                            <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#141414] text-white flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <div className="space-y-0.5 px-0.5">
                          <div className="text-[10px] uppercase tracking-wider text-[#8E8A84] truncate">
                            {sku.brand}
                          </div>
                          <div className="text-xs text-[#141414] line-clamp-1">{sku.name}</div>
                          <div className="text-[11px] font-mono text-[#66635E]">
                            {formatRp(sku.priceRp)}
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
                    className="w-full h-9 rounded-lg border border-black/15 hover:border-[#141414] text-xs font-medium text-[#141414] transition-colors cursor-pointer"
                  >
                    {pickerLoading
                      ? "Memuat..."
                      : `Muat lebih banyak (${pickerItems.length}/${pickerMatched})`}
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
