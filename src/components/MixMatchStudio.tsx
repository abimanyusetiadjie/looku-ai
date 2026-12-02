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
  Check,
  X,
  Download,
  TrendingUp,
  AlertTriangle,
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
    tip: "Kontras bersih (Deep Navy, Charcoal) dan pastel lembut (Soft Denim, Dusty Rose) menjaga rona Putih Gading tetap segar.",
  },
  {
    id: "light",
    label: "Kuning Langsat",
    undertone: "Neutral",
    hex: "#EAD0B3",
    bestKeywords: /sand|beige|olive|sage|navy|white|black|denim|caramel|rose/i,
    tip: "Undertone netral Kuning Langsat fleksibel — palet earth lembut, Olive Sage, dan Broken White langsung memberi kesan cerah.",
  },
  {
    id: "medium",
    label: "Sawo Matang",
    undertone: "Warm",
    hex: "#C78E5F",
    bestKeywords: /sand|beige|caramel|espresso|olive|sage|white|black|navy|warm|maroon/i,
    tip: "Warna bumi hangat (Warm Sand, Caramel, Olive Sage) serta kontras Broken White & Deep Navy mengangkat kilau alami Sawo Matang.",
  },
  {
    id: "tan",
    label: "Eksotis Tropis",
    undertone: "Warm Deep",
    hex: "#9E6738",
    bestKeywords: /white|sand|beige|olive|sage|mustard|maroon|burgundy|black|caramel/i,
    tip: "Broken White, Warm Sand, Olive Sage, dan aksen hangat menciptakan kontras elegan pada kulit Eksotis Tropis.",
  },
  {
    id: "deep",
    label: "Deep Bronze",
    undertone: "Deep Rich",
    hex: "#5D3B22",
    bestKeywords: /white|sand|beige|mustard|rose|burgundy|maroon|olive|denim|neutral/i,
    tip: "Warna cerah bersih (Broken White, Warm Sand) dan tone kaya (Burgundy, Olive, Denim) memberi definisi mewah pada Deep Bronze.",
  },
];

const PICKER_TABS: Array<{ id: RagSkuCategory; label: string }> = [
  { id: "atasan", label: "Atasan" },
  { id: "bawahan", label: "Bawahan" },
  { id: "outer_hijab", label: "Hijab / Outer" },
  { id: "sepatu", label: "Sepatu" },
  { id: "aksesoris", label: "Tas" },
];

function getSlotLabel(slot: RagSkuCategory, gender: StudioGender): string {
  if (slot === "atasan") return "Atasan";
  if (slot === "bawahan") return "Bawahan";
  if (slot === "outer_hijab") return gender === "hijab" ? "Hijab" : "Outer";
  if (slot === "sepatu") return "Sepatu";
  return "Tas";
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
      className={`group rounded-xl bg-white border transition-colors overflow-hidden flex flex-col cursor-pointer ${
        isFocused
          ? "border-[#141414] ring-1 ring-[#141414]/15"
          : "border-black/[0.07] hover:border-black/25"
      }`}
    >
      {/* Pure Uncluttered Packshot Stage — ZERO text badges over the garment */}
      <div className={`relative w-full ${heightClass} bg-white overflow-hidden`}>
        {sku ? (
          <img
            src={sku.imageUrl}
            alt={sku.name}
            className="absolute inset-0 w-full h-full object-contain p-3 bg-white transition-transform duration-500 group-hover:scale-[1.03]"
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
            <span className="font-mono text-[#141414] font-medium normal-case shrink-0">
              {formatRp(sku.priceRp)}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[#141414] truncate">
            {sku ? sku.name : "Pilih di kanan"}
          </span>
          {sku && (
            <div
              className="flex items-center gap-2 shrink-0 text-[10px] text-[#66635E]"
              onClick={(e) => e.stopPropagation()}
            >
              <Link
                href={`/analytics?skuA=${encodeURIComponent(sku.id)}`}
                title="Simulasikan permintaan SKU ini di Dashboard ML"
                className="text-[#1F5E3B] hover:text-[#141414] font-medium underline-offset-2 hover:underline"
              >
                Simulasi
              </Link>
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
  const [gender, setGender] = useState<StudioGender>("hijab");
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

  const [skinToneId, setSkinToneId] = useState<NusantaraToneId>("medium");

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
      if (!map.has(s.colorName)) map.set(s.colorName, s.colorHex);
    }
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [activeOrderedSkus]);

  const activeSkinProfile = useMemo(
    () => NUSANTARA_SKIN_TONES.find((t) => t.id === skinToneId) || NUSANTARA_SKIN_TONES[2],
    [skinToneId]
  );

  const skinFitEvaluation = useMemo(() => {
    if (activeOrderedSkus.length === 0) {
      return { score: 92, verdict: "Menunggu kepingan..." };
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
        ? `Sangat cocok untuk ${activeSkinProfile.label}`
        : score >= 88
        ? `Serasi untuk ${activeSkinProfile.label}`
        : `Seimbang — coba tambah aksen netral`;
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
      tagline: `${activeOrderedSkus.length} SKU UCSD Amazon 2023 · $${b2bBundleMetrics.totalUsd.toFixed(2)} (${formatRp(totalPriceRp)})`,
      overallVibe: harmonyMeta.label,
      comfortRating: 95,
      affordabilityRating: totalPriceRp <= 900000 ? 95 : 88,
      modestFriendly: gender === "hijab",
      skinToneMatch: `${activeSkinProfile.label} (${activeSkinProfile.undertone}) — ${skinFitEvaluation.score}%`,
      whyItWorks: `Diracik di LookU Flat-Lay Studio (${activeOrderedSkus.length} SKU · Harmoni Warna ${harmonyMeta.score}% · Cocok Kulit ${activeSkinProfile.label} ${skinFitEvaluation.score}%).`,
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
    const gLabel = gender === "hijab" ? "hijab modest" : gender;
    const base = top
      ? `Aku sedang memasang ${top.brand} ${top.name} (${top.colorName}) di Studio untuk kulit ${activeSkinProfile.label}, buatkan alternatif pasangan lengkap untuk ${gLabel}`
      : `Buatkan rekomendasi outfit lengkap untuk ${gLabel} kulit ${activeSkinProfile.label}`;
    return encodeURIComponent(
      maxBudget > 0 ? `${base} budget maksimal ${maxBudget / 1000}rb` : base
    );
  }, [activeOrderedSkus.length, boardItems.atasan, gender, maxBudget, activeSkinProfile.label]);

  const lockedCount = Object.values(lockedSlots).filter(Boolean).length;
  const hasBottom = activeSlots.includes("bawahan") && Boolean(boardItems.bawahan);

  return (
    <section className="w-full max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-6 pb-24 md:pb-12 space-y-6">
      {/* ================================================================ */}
      {/* 1. CLEAN SINGLE-ROW STUDIO TOOLBAR (INDYX × COS)                 */}
      {/* ================================================================ */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-black/[0.08]">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <h1 className="font-semibold tracking-tight text-2xl sm:text-[28px] text-[#141414]">
            Studio Flat-Lay
          </h1>

          {/* Clean Underline Gender Tabs */}
          <div className="flex items-center gap-5 border-l border-black/10 pl-6">
            {(
              [
                { id: "hijab", label: "Hijab" },
                { id: "wanita", label: "Wanita" },
                { id: "pria", label: "Pria" },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => handleChangeGender(g.id)}
                className={`py-1 text-xs uppercase tracking-[0.14em] font-medium transition-colors cursor-pointer border-b-[1.5px] ${
                  gender === g.id
                    ? "text-[#141414] border-[#141414]"
                    : "text-[#8E8A84] border-transparent hover:text-[#141414]"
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
            className="h-9 px-3 rounded-lg bg-white border border-black/12 text-xs text-[#141414] outline-none cursor-pointer hover:border-black/30"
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
            className="h-9 px-3 rounded-lg bg-white border border-black/12 text-xs text-[#141414] outline-none cursor-pointer hover:border-black/30"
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
            className="h-9 px-4 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Shuffle className={`w-3.5 h-3.5 ${isShuffling ? "animate-spin" : ""}`} />
            <span>{isShuffling ? "Meracik..." : "Acak Serasi AI"}</span>
          </button>
        </div>
      </div>

      {/* ================================================================ */}
      {/* 2. MAIN 2-COLUMN UNIFIED WORKBENCH (ZERO DUPLICATE CARDS!)       */}
      {/* ================================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* LEFT COLUMN (7 cols): SINGLE FLAT-LAY CANVAS + SUMMARY + PERSONAL COLOR */}
        <div className="lg:col-span-7 space-y-4">
          {/* THE SINGLE UNIFIED FLAT-LAY BOARD */}
          <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-4 sm:p-5">
            <div className="grid grid-cols-12 gap-3.5 items-stretch">
              {/* Main Silhouette Column (Left 7 cols): Top directly over Bottom (or Full Dress) */}
              <div className="col-span-12 sm:col-span-7 flex flex-col gap-3.5">
                {hasBottom ? (
                  <>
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
                    <FlatLaySlotTile
                      slot="bawahan"
                      sku={boardItems.bawahan}
                      slotLabel={getSlotLabel("bawahan", gender)}
                      isFocused={pickerSlot === "bawahan"}
                      isLocked={Boolean(lockedSlots.bawahan)}
                      heightClass="h-[205px] sm:h-[225px]"
                      onFocus={() => setPickerSlot("bawahan")}
                      onToggleLock={() => handleToggleLock("bawahan")}
                    />
                  </>
                ) : (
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
                )}
              </div>

              {/* Companion Column (Right 5 cols): Hijab/Outer + Shoes (+ Bag if Dress mode) */}
              <div className="col-span-12 sm:col-span-5 flex flex-col gap-3.5">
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
                <FlatLaySlotTile
                  slot="sepatu"
                  sku={boardItems.sepatu}
                  slotLabel="Sepatu"
                  isFocused={pickerSlot === "sepatu"}
                  isLocked={Boolean(lockedSlots.sepatu)}
                  heightClass={boardItems.aksesoris && !hasBottom ? "h-[140px]" : "h-[205px] sm:h-[225px]"}
                  onFocus={() => setPickerSlot("sepatu")}
                  onToggleLock={() => handleToggleLock("sepatu")}
                />
                {boardItems.aksesoris && !hasBottom && (
                  <FlatLaySlotTile
                    slot="aksesoris"
                    sku={boardItems.aksesoris}
                    slotLabel="Tas"
                    isFocused={pickerSlot === "aksesoris"}
                    isLocked={Boolean(lockedSlots.aksesoris)}
                    heightClass="h-[135px]"
                    onFocus={() => setPickerSlot("aksesoris")}
                    onToggleLock={() => handleToggleLock("aksesoris")}
                  />
                )}
              </div>
            </div>
          </div>

          {/* CLEAN SUMMARY & ACTION STRIP */}
          <div className="rounded-2xl bg-white border border-black/[0.08] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5">
              <div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#8E8A84]">
                  Total ({activeOrderedSkus.length} item)
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-mono text-lg font-semibold text-[#141414]">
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
                className="h-9 px-3.5 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export PNG</span>
              </button>

              <button
                type="button"
                onClick={handleSaveCurrentOutfit}
                className={`h-9 px-3.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  savedFlag
                    ? "border-[#141414] bg-[#141414]/5 text-[#141414]"
                    : "border-black/15 bg-white hover:border-black/40 text-[#141414]"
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
                className="h-9 px-3.5 rounded-lg border border-black/15 bg-white hover:border-black/40 text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#8C5A3C]" />
                <span>Tanya AI</span>
              </Link>
            </div>
          </div>

          {/* B2B BUNDLE INTELLIGENCE PANEL (K-MEANS + HIGH-DEMAND ML) */}
          {activeOrderedSkus.length > 0 && (
            <div className="rounded-2xl bg-[#FAF9F7] border border-black/[0.08] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#66635E]">
                    B2B Bundle Intelligence · K-Means &amp; Stacking ML
                  </div>
                  <div className="text-xs text-[#66635E] mt-0.5">
                    Evaluasi kelayakan paket bundling {activeOrderedSkus.length}-slot sebelum dirilis ke katalog
                  </div>
                </div>
                <Link
                  href={b2bBundleMetrics.compareHref}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium transition-colors"
                >
                  <TrendingUp className="w-3.5 h-3.5 text-[#E6B39A]" />
                  <span>Simulasikan di /analytics</span>
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-white border border-black/[0.06] p-3">
                  <div className="text-[11px] text-[#66635E]">Nilai Paket (USD)</div>
                  <div className="font-mono font-semibold text-base text-[#141414] tabular-nums mt-0.5">
                    ${b2bBundleMetrics.totalUsd.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl bg-white border border-black/[0.06] p-3">
                  <div className="text-[11px] text-[#66635E]">Rata-Rata Rating</div>
                  <div className="font-mono font-semibold text-base text-[#141414] tabular-nums mt-0.5">
                    ★ {b2bBundleMetrics.avgRating.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl bg-white border border-black/[0.06] p-3">
                  <div className="text-[11px] text-[#66635E]">Peluang High-Demand</div>
                  <div
                    className={`font-mono font-semibold text-base tabular-nums mt-0.5 ${
                      b2bBundleMetrics.avgHighDemandPct >= 40
                        ? "text-[#1F5E3B]"
                        : "text-[#B85D3B]"
                    }`}
                  >
                    {b2bBundleMetrics.avgHighDemandPct}%
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#66635E] mr-1">Komposisi Klaster:</span>
                  {b2bBundleMetrics.clusterCounts.map((c) => (
                    <span
                      key={c.label}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                        c.isRisk
                          ? "bg-[#FDF2EE] text-[#B85D3B] border-[#B85D3B]/30"
                          : c.label === "Flagship"
                          ? "bg-[#EDF5F0] text-[#1F5E3B] border-[#1F5E3B]/20"
                          : "bg-white text-[#141414] border-black/10"
                      }`}
                    >
                      {c.count}× {c.label}
                    </span>
                  ))}
                </div>
              </div>

              {b2bBundleMetrics.riskItems.length > 0 && (
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FDF2EE] border border-[#B85D3B]/25 text-xs text-[#9A4929]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <strong>Peringatan Quality-Risk:</strong>{" "}
                    {b2bBundleMetrics.riskItems.map((i) => `${i.brand} ${i.name}`).join(", ")} berada
                    di klaster rating rendah. Disarankan mengganti slot tersebut dengan produk
                    Flagship/Value sebelum merilis bundling.
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECONDARY FEATURE: PERSONAL COLOR DRAPING BAR */}
          <div className="rounded-2xl bg-white border border-black/[0.08] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] uppercase tracking-[0.14em] text-[#66635E] font-medium">
                Personal Color · 5 Rona Kulit Nusantara
              </div>
              <div className="text-xs text-[#141414]">
                Skor Draping <span className="font-mono font-semibold">{skinFitEvaluation.score}%</span>{" "}
                <span className="text-[#66635E]">· {skinFitEvaluation.verdict}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {NUSANTARA_SKIN_TONES.map((tone) => {
                const active = tone.id === skinToneId;
                return (
                  <button
                    key={tone.id}
                    type="button"
                    onClick={() => handleSelectSkinTone(tone.id)}
                    className={`px-3 py-1.5 rounded-full border text-xs inline-flex items-center gap-2 transition-colors cursor-pointer ${
                      active
                        ? "border-[#141414] bg-[#141414] text-white"
                        : "border-black/12 bg-[#FAF9F7] text-[#141414] hover:border-black/35"
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: tone.hex }}
                    />
                    <span>{tone.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Clean Hairline Draping Swatch Strip */}
            <div className="space-y-2">
              <div className="grid grid-cols-5 gap-1.5 h-8 rounded-lg overflow-hidden border border-black/10">
                <div
                  title={`Kulit: ${activeSkinProfile.label}`}
                  className="flex items-center justify-center"
                  style={{ backgroundColor: activeSkinProfile.hex }}
                >
                  <span className="text-[11px] font-mono uppercase px-1.5 py-0.5 rounded bg-black/55 text-white">
                    Kulit
                  </span>
                </div>
                {activeOrderedSkus.slice(0, 4).map((sku) => (
                  <div
                    key={sku.id}
                    title={`${getSlotLabel(sku.category, gender)}: ${sku.colorName}`}
                    className="flex items-center justify-center"
                    style={{ backgroundColor: sku.colorHex }}
                  >
                    <span className="text-[11px] font-mono uppercase px-1.5 py-0.5 rounded bg-black/55 text-white truncate max-w-[90%]">
                      {getSlotLabel(sku.category, gender)}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[#66635E] leading-relaxed">{activeSkinProfile.tip}</p>
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* RIGHT COLUMN (5 cols): COS-STYLE CLEAN PACKSHOT PICKER         */}
        {/* ============================================================== */}
        <aside className="lg:col-span-5 bg-white rounded-2xl border border-black/[0.08] overflow-hidden flex flex-col lg:sticky lg:top-20 lg:max-h-[calc(100vh-100px)]">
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
                    className={`shrink-0 pb-2 text-xs transition-colors cursor-pointer border-b-[1.5px] ${
                      pickerSlot === tab.id
                        ? "text-[#141414] font-medium border-[#141414]"
                        : "text-[#8E8A84] border-transparent hover:text-[#141414]"
                    }`}
                  >
                    {label}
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
                className="h-8 max-w-[130px] px-2.5 rounded-lg bg-[#FAF9F7] border border-black/10 text-xs text-[#141414] outline-none cursor-pointer"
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
