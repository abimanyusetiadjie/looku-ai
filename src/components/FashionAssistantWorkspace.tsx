"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Sparkles,
  Send,
  ImagePlus,
  X,
  RefreshCw,
  ShoppingBag,
  Bookmark,
  Camera,
  CheckCircle2,
  SlidersHorizontal,
  ArrowUpRight,
  RotateCcw,
  Layers,
  ShieldCheck,
  Database,
  Wand2,
} from "lucide-react";
import type { ChatOutfitCard, OutfitItem, OOTDRecommendation } from "@/lib/types";
import type { RagConversationTurn, RagSessionContext, RagTelemetry } from "@/lib/rag-types";
import type { StudioItem } from "@/lib/studio-presets";
import { trackAffiliateClick } from "@/lib/affiliate";

const VirtualTryOnModal = dynamic(() => import("@/components/VirtualTryOnModal"), {
  ssr: false,
});

interface VisionAnalysisPayload {
  mode: "garment" | "undertone";
  category?: string;
  garmentName?: string;
  dominantColor?: string;
  material?: string;
  vibe?: string;
  skinTone?: string;
  recommendedColors?: string[];
}

interface AssistantMessage {
  id: string;
  sender: "user" | "assistant";
  text: string;
  userImage?: string;
  outfitCard?: ChatOutfitCard;
  activeItems?: OutfitItem[];
  slotCursor?: Record<string, number>;
  followUps?: string[];
  ragTelemetry?: RagTelemetry;
  visionAnalysis?: VisionAnalysisPayload | null;
  intentGender?: "pria" | "wanita" | "hijab" | "any";
  inheritedFromMemory?: boolean;
  saved?: boolean;
  timestamp: string;
}

const PROMPT_STARTERS = [
  {
    badge: "Mix & Match · Pria",
    text: "Aku cowok mau wawancara kerja startup, budget 450rb, sudah punya celana chino hitam — atasannya dan sepatunya apa ya?",
  },
  {
    badge: "Kuliah · Hijab",
    text: "Cari outfit kuliah hijab yang rapi warna sage atau warm sand, budget maksimal 450rb",
  },
  {
    badge: "Kondangan · Wanita",
    text: "Rekomendasi outfit kondangan wanita elegan warna dusty rose atau warm sand",
  },
  {
    badge: "Hangout · Streetwear",
    text: "Outfit hangout kafe pria gaya streetwear kasual budget 500rb",
  },
  {
    badge: "Kantor · Sawo Matang",
    text: "Outfit kantor wanita rapi untuk kulit sawo matang budget maksimal 600rb",
  },
  {
    badge: "Mix & Match Lemari",
    text: "Aku sudah punya kemeja putih polos, carikan pasangan bawahan dan sepatu buat kuliah",
  },
];

const CATEGORY_LABELS: Record<string, string> = {
  atasan: "Atasan",
  bawahan: "Bawahan",
  outer_hijab: "Hijab / Outer",
  sepatu: "Sepatu",
  aksesoris: "Aksesoris",
};

function parsePriceRp(priceStr?: string): number {
  if (!priceStr) return 0;
  if (/rp\s*0\b|milik pribadi/i.test(priceStr)) return 0;
  const match = priceStr.match(/\d[\d.]*/);
  if (!match) return 0;
  const num = parseInt(match[0].replace(/\./g, ""), 10);
  return Number.isFinite(num) ? num : 0;
}

function formatRp(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
}

function mapItemsToStudioItems(
  items: OutfitItem[],
  genderMode: "hijab" | "nonhijab" | "pria"
): StudioItem[] {
  const mapped: StudioItem[] = [];
  items.forEach((it, idx) => {
    const cat: StudioItem["category"] =
      it.category === "atasan"
        ? "top"
        : it.category === "bawahan"
        ? "bottom"
        : it.category === "sepatu"
        ? "shoes"
        : "outer";
    const priceNum = parsePriceRp(it.estimatedPrice) || 185000;
    mapped.push({
      id: it.skuId || `rag_slot_${idx}`,
      category: cat,
      categoryLabel: CATEGORY_LABELS[it.category] || it.category,
      categoryOrder: idx + 1,
      pinNumber: idx + 1,
      brand: it.brand || "Official Store",
      dupeBrand: it.brand || "Official Store",
      officialUrl: it.shopeeUrl || it.brandUrl || "https://shopee.co.id",
      officialPriceStr: it.estimatedPrice || formatRp(priceNum),
      name: it.name,
      material: it.material || "Katun Premium",
      breathability: 92,
      colorName: it.color || "Neutral",
      colorHex: it.colorHex || "#D5C7B7",
      price: priceNum,
      priceStr: it.estimatedPrice || formatRp(priceNum),
      imageUrl: it.imageUrl || "/products/prod_real_01.webp",
      shopeeQuery: it.shopeeQuery || `${it.brand || ""} ${it.name}`.trim(),
      tokopediaQuery: it.tokopediaQuery || `${it.brand || ""} ${it.name}`.trim(),
      note: `${it.brand || "LookU"} · ${it.material || "Katun"}`,
      gender: genderMode === "pria" ? "male" : "female",
      modest: genderMode === "hijab",
      isHijab: genderMode === "hijab" && it.category === "outer_hijab",
      suitableWeather: ["hot", "ac", "mild"],
    });
  });
  return mapped;
}

async function compressImageFile(file: File, maxDim = 768): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Format gambar tidak didukung."));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface FashionAssistantWorkspaceProps {
  onNotify?: (toast: { title: string; description?: string; type?: "success" | "info" | "curate" }) => void;
  onOpenQuiz?: () => void;
}

const CHAT_STORAGE_KEY = "looku_rag_chat_session_v1";

export default function FashionAssistantWorkspace({
  onNotify,
  onOpenQuiz,
}: FashionAssistantWorkspaceProps) {
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [sessionContext, setSessionContext] = useState<RagSessionContext | null>(null);
  const [hydratedStorage, setHydratedStorage] = useState(false);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendingStage, setSendingStage] = useState(0);

  // Hydrate persisted multi-turn chat & session memory from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CHAT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.messages) && parsed.messages.length > 0) {
          setMessages(parsed.messages.slice(-24));
        }
        if (parsed?.sessionContext && typeof parsed.sessionContext === "object") {
          setSessionContext(parsed.sessionContext);
        }
      }
    } catch {}
    setHydratedStorage(true);
  }, []);

  // Persist thread & sessionContext automatically (strip heavy base64 user images to stay well under storage quota)
  useEffect(() => {
    if (!hydratedStorage) return;
    try {
      if (messages.length === 0) {
        localStorage.removeItem(CHAT_STORAGE_KEY);
        return;
      }
      const compactMsgs = messages.slice(-20).map((m) => ({
        ...m,
        userImage: m.userImage && m.userImage.length > 50_000 ? undefined : m.userImage,
      }));
      localStorage.setItem(
        CHAT_STORAGE_KEY,
        JSON.stringify({ messages: compactMsgs, sessionContext })
      );
    } catch {}
  }, [messages, sessionContext, hydratedStorage]);

  // Animate 3-stage Hybrid RAG progress label while waiting for API
  useEffect(() => {
    if (!isSending) {
      setSendingStage(0);
      return;
    }
    const t1 = setTimeout(() => setSendingStage(1), 450);
    const t2 = setTimeout(() => setSendingStage(2), 1100);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isSending]);

  // Quick constraint pills (optional user shortcuts)
  const [genderPill, setGenderPill] = useState<"auto" | "hijab" | "wanita" | "pria">("auto");
  const [budgetPill, setBudgetPill] = useState<number | null>(null);

  // Attached photo for Multimodal Vision-to-RAG
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [attachedName, setAttachedName] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);

  // Live catalog stats from /api/catalog
  const [catalogStats, setCatalogStats] = useState<{ total: number; embedded: number }>({
    total: 594,
    embedded: 594,
  });

  // Virtual Try-On modal state
  const [tryOnPayload, setTryOnPayload] = useState<{
    heroImage: string;
    lookTitle: string;
    genderMode: "hijab" | "nonhijab" | "pria";
    items: StudioItem[];
  } | null>(null);

  // Read live catalog stats once & support `/?q=...` deep link from Catalog Explorer
  useEffect(() => {
    fetch("/api/catalog?limit=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.totalCatalog) {
          setCatalogStats({ total: d.totalCatalog, embedded: d.embeddedCount || d.totalCatalog });
        }
      })
      .catch(() => {});
  }, []);

  const sendMessage = useCallback(
    async (customText?: string, customImage?: string | null) => {
      const textToSend = (customText ?? input).trim();
      const imageToSend = customImage !== undefined ? customImage : attachedImage;
      if (!textToSend && !imageToSend) return;
      if (isSending) return;

      // Apply optional quick-constraint modifiers naturally if not already mentioned
      let enrichedQuery = textToSend;
      if (genderPill !== "auto" && !/\b(pria|cowok|wanita|cewek|hijab|modest)\b/i.test(enrichedQuery)) {
        const label = genderPill === "hijab" ? "hijab modest" : genderPill;
        enrichedQuery = enrichedQuery ? `${enrichedQuery} (${label})` : `Rekomendasi outfit ${label}`;
      }
      if (budgetPill && !/\b(\d+\s*(?:rb|ribu|k|jt|juta)|budget|rp)\b/i.test(enrichedQuery)) {
        enrichedQuery = `${enrichedQuery} budget maksimal ${budgetPill / 1000}rb`.trim();
      }

      const historyPayload: RagConversationTurn[] = messages.slice(-6).map((m) => ({
        role: m.sender,
        text: m.text.slice(0, 260),
      }));

      const nowStr = new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      });

      const userMsg: AssistantMessage = {
        id: `u_${Date.now()}`,
        sender: "user",
        text:
          textToSend ||
          "Tolong analisis foto pakaian/selfie ini dan carikan pasangan padu-padan dari katalog.",
        userImage: imageToSend || undefined,
        timestamp: nowStr,
      };

      setMessages((prev) => [...prev, userMsg]);
      if (customText === undefined) setInput("");
      setAttachedImage(null);
      setAttachedName("");
      setIsSending(true);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: enrichedQuery,
            imageBase64: imageToSend || undefined,
            history: historyPayload,
            sessionContext,
          }),
        });
        const data = await res.json();

        const card: ChatOutfitCard | undefined = data.outfitMatch;
        const initialCursor: Record<string, number> = {};
        if (card?.items) {
          card.items.forEach((it) => {
            initialCursor[it.category] = 0;
          });
        }

        if (data.sessionContext) {
          setSessionContext(data.sessionContext as RagSessionContext);
        }

        const assistantMsg: AssistantMessage = {
          id: `a_${Date.now()}`,
          sender: "assistant",
          text: data.reply || "Berikut rekomendasi setelan yang paling sesuai dari katalog LookU.",
          outfitCard: card,
          activeItems: card?.items ? [...card.items] : undefined,
          slotCursor: initialCursor,
          followUps: Array.isArray(data.followUps) ? data.followUps : [],
          ragTelemetry: data.ragTelemetry,
          visionAnalysis: data.visionAnalysis || null,
          intentGender: data.intent?.gender || "any",
          inheritedFromMemory: Boolean(data.intent?.inheritedFromMemory),
          timestamp: new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };

        setMessages((prev) => [...prev, assistantMsg]);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            sender: "assistant",
            text: "Maaf, koneksi ke server RAG sedang terganggu. Silakan coba kirim ulang pesanmu.",
            timestamp: nowStr,
          },
        ]);
      } finally {
        setIsSending(false);
      }
    },
    [input, attachedImage, isSending, genderPill, budgetPill, messages, sessionContext]
  );

  // Auto-trigger prompt when coming from Catalog Explorer (`/?q=...`)
  const autoTriggeredRef = useRef(false);
  useEffect(() => {
    if (typeof window === "undefined" || autoTriggeredRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q");
    if (q && q.trim()) {
      autoTriggeredRef.current = true;
      void sendMessage(q.trim(), null);
      window.history.replaceState({}, "", "/");
    }
  }, [sendMessage]);

  useEffect(() => {
    if (messages.length > 0) {
      bottomAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages.length, isSending]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 768);
      setAttachedImage(compressed);
      setAttachedName(file.name);
      onNotify?.({
        title: "Foto Siap Dianalisis Vision AI",
        description: "Ketik pertanyaan atau langsung klik Kirim untuk Mix & Match otomatis.",
        type: "info",
      });
    } catch {
      onNotify?.({
        title: "Gagal Memuat Foto",
        description: "Pastikan file berupa gambar JPG, PNG, atau WebP.",
        type: "info",
      });
    } finally {
      e.target.value = "";
    }
  };

  // Interactive 1-Click Slot Swapper (cycles RAG top-4 alternatives & updates total Rp live)
  const handleSwapSlot = (msgId: string, itemIdx: number, category: string) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || !m.outfitCard?.slotAlternatives || !m.activeItems) return m;
        const alts = m.outfitCard.slotAlternatives[category];
        if (!alts || alts.length <= 1) return m;

        const currentItem = m.activeItems[itemIdx];
        const currentAltIndex = alts.findIndex(
          (a) => a.skuId && currentItem.skuId && a.skuId === currentItem.skuId
        );
        const nextIdx = ((currentAltIndex >= 0 ? currentAltIndex : (m.slotCursor?.[category] || 0)) + 1) % alts.length;
        const nextItems = [...m.activeItems];
        nextItems[itemIdx] = alts[nextIdx];

        return {
          ...m,
          activeItems: nextItems,
          slotCursor: { ...(m.slotCursor || {}), [category]: nextIdx },
        };
      })
    );
  };

  const handleSaveOutfit = (msg: AssistantMessage) => {
    if (!msg.outfitCard || !msg.activeItems) return;
    const totalRp = msg.activeItems.reduce((sum, it) => sum + parsePriceRp(it.estimatedPrice), 0);
    const rec: OOTDRecommendation = {
      id: msg.outfitCard.id,
      title: msg.outfitCard.title,
      tagline: msg.outfitCard.tagline,
      overallVibe: msg.outfitCard.subtitle,
      comfortRating: 4.9,
      affordabilityRating: 4.9,
      modestFriendly: msg.intentGender === "hijab",
      skinToneMatch: "Dirakit sesuai preferensi & harmoni warna oleh LookU Hybrid RAG.",
      whyItWorks: msg.text,
      stylingTip: `Total estimasi setelan ini ${formatRp(totalRp)}.`,
      colorPalette: msg.outfitCard.swatches || [],
      items: msg.activeItems,
      createdAt: new Date().toISOString(),
      heroImage: msg.activeItems.find((i) => !i.isOwnedItem)?.imageUrl || msg.outfitCard.image,
      shopeeUrl: msg.activeItems.find((i) => i.shopeeUrl)?.shopeeUrl,
    };

    try {
      const existingRaw = localStorage.getItem("looku_saved_outfits");
      const existing: OOTDRecommendation[] = existingRaw ? JSON.parse(existingRaw) : [];
      const deduped = [rec, ...existing.filter((x) => x.id !== rec.id)].slice(0, 40);
      localStorage.setItem("looku_saved_outfits", JSON.stringify(deduped));
      window.dispatchEvent(new Event("looku_saved_updated"));
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, saved: true } : m)));
      onNotify?.({
        title: "Tersimpan di Lemari!",
        description: `${rec.title} (${formatRp(totalRp)}) masuk ke koleksi pribadimu.`,
        type: "success",
      });
    } catch {
      onNotify?.({ title: "Gagal menyimpan", description: "Storage browser penuh.", type: "info" });
    }
  };

  const handleOpenTryOn = (msg: AssistantMessage) => {
    if (!msg.outfitCard || !msg.activeItems) return;
    const genderMode: "hijab" | "nonhijab" | "pria" =
      msg.intentGender === "pria"
        ? "pria"
        : msg.intentGender === "hijab"
        ? "hijab"
        : "nonhijab";
    const defaultHero =
      genderMode === "pria"
        ? "/looks/look_pria_white_resort_chino.webp"
        : genderMode === "hijab"
        ? "/looks/look_hijab_sage_white_pants.webp"
        : "/looks/look_wanita_offwhite_denim.webp";

    const tryOnItems = msg.activeItems.filter((i) => !i.isOwnedItem);
    const mergedItems = tryOnItems.length > 0 ? msg.activeItems : msg.outfitCard.items || [];

    // Prioritize the actual selected real garment packshot (atasan -> outer -> bawahan) for Specialist VTON!
    const primaryGarment =
      tryOnItems.find((i) => i.category === "atasan" && i.imageUrl && !i.imageUrl.includes("fallback")) ||
      tryOnItems.find((i) => i.category === "outer_hijab" && i.imageUrl && !i.imageUrl.includes("fallback")) ||
      tryOnItems.find((i) => i.category === "bawahan" && i.imageUrl && !i.imageUrl.includes("fallback")) ||
      tryOnItems[0];

    setTryOnPayload({
      heroImage: primaryGarment?.imageUrl || defaultHero,
      lookTitle: primaryGarment ? `${primaryGarment.brand || ""} ${primaryGarment.name}`.trim() : msg.outfitCard.title,
      genderMode,
      items: mapItemsToStudioItems(mergedItems, genderMode),
    });
  };

  return (
    <div className="flex-1 flex flex-col w-full max-w-5xl mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6 pb-24 md:pb-10">
      {/* Compact Mobile Brand Header (Desktop uses Navbar) */}
      <div className="flex md:hidden items-center justify-between pb-3 mb-3 border-b border-[#181A18]/10">
        <Link href="/" className="font-serif italic font-bold text-2xl text-[#181A18] leading-none">
          look<span className="text-[#C86D51] not-italic">.</span>u
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/lookbook"
            className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full bg-[#EFECE6] text-[#181A18]"
          >
            {catalogStats.total} SKU
          </Link>
          {onOpenQuiz && (
            <button
              type="button"
              onClick={onOpenQuiz}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#181A18] text-[#FAF8F5]"
            >
              Personal Color
            </button>
          )}
        </div>
      </div>

      {/* ============================================================ */}
      {/* EMPTY / WELCOME STATE (CHAT-FIRST HERO)                      */}
      {/* ============================================================ */}
      {messages.length === 0 ? (
        <div className="flex-1 flex flex-col justify-center py-4 sm:py-8 space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            {/* Live RAG Architecture Status Pill */}
            <div className="inline-flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#181A18]/10 shadow-2xs text-[10px] sm:text-[11px] font-mono text-[#181A18]/80">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Hybrid RAG Aktif
              </span>
              <span className="text-[#181A18]/25">·</span>
              <span>{catalogStats.total} SKU E-Commerce Nyata</span>
              <span className="hidden sm:inline text-[#181A18]/25">·</span>
              <span className="hidden sm:inline">0% Gambar AI · Gemini 256-d Vector</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-5xl font-normal text-[#181A18] tracking-tight leading-[1.12]">
              Asisten Styling Fashion AI <br className="hidden sm:block" />
              <span className="italic text-[#8C5A3C]">Berbasis Katalog Nyata</span>
            </h1>

            <p className="font-sans text-xs sm:text-sm text-[#181A18]/70 leading-relaxed max-w-xl mx-auto">
              Ceritakan acara, gaya, warna kulit, dan batas budget — atau unggah foto baju di lemarimu.
              LookU merakit setelan serasi dari <strong>{catalogStats.total} produk e-commerce nyata</strong> tanpa halusinasi, lengkap dengan tukar item 1-klik &amp; Virtual Try-On.
            </p>
          </div>

          {/* 3 Pillar Quick Feature Cards (Compact, scannable for users & examiners) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-w-3xl mx-auto w-full">
            <div className="p-3.5 rounded-2xl bg-white border border-[#181A18]/10 flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#EFECE6] text-[#8C5A3C] flex items-center justify-center shrink-0">
                <Database className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#181A18]">Zero-Hallucination RAG</div>
                <p className="text-[11px] text-[#181A18]/60 leading-snug mt-0.5">
                  Setiap saran ditarik dari {catalogStats.total} SKU nyata dengan filter gender, hijab &amp; budget.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-3.5 rounded-2xl bg-white hover:border-[#8C5A3C] border border-[#181A18]/10 flex items-start gap-2.5 text-left transition-colors cursor-pointer"
            >
              <div className="w-8 h-8 rounded-xl bg-[#EFECE6] text-[#8C5A3C] flex items-center justify-center shrink-0">
                <Camera className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#181A18]">Vision Mix &amp; Match ↗</div>
                <p className="text-[11px] text-[#181A18]/60 leading-snug mt-0.5">
                  Unggah foto bajumu atau selfie untuk dicocokkan langsung dengan pasangan katalog.
                </p>
              </div>
            </button>

            <Link
              href="/lookbook"
              className="p-3.5 rounded-2xl bg-white hover:border-[#8C5A3C] border border-[#181A18]/10 flex items-start gap-2.5 text-left transition-colors"
            >
              <div className="w-8 h-8 rounded-xl bg-[#EFECE6] text-[#8C5A3C] flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#181A18]">Eksplorasi {catalogStats.total} SKU ↗</div>
                <p className="text-[11px] text-[#181A18]/60 leading-snug mt-0.5">
                  Jelajahi katalog 46 brand lokal &amp; resmi, lalu klik Mix &amp; Match atau Try-On.
                </p>
              </div>
            </Link>
          </div>

          {/* Curated Prompt Starters Grid */}
          <div className="max-w-3xl mx-auto w-full space-y-2">
            <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#181A18]/45 px-1">
              Contoh Konsultasi Cepat (Klik untuk langsung coba):
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PROMPT_STARTERS.map((starter, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => void sendMessage(starter.text, null)}
                  className="group p-3 rounded-2xl bg-white hover:bg-[#EFECE6]/60 border border-[#181A18]/10 hover:border-[#181A18]/30 text-left transition-all flex flex-col gap-1 cursor-pointer"
                >
                  <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-[#8C5A3C]">
                    {starter.badge}
                  </span>
                  <span className="text-xs text-[#181A18]/85 group-hover:text-[#181A18] leading-snug">
                    &ldquo;{starter.text}&rdquo;
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* ============================================================ */
        /* ACTIVE CONVERSATION THREAD                                   */
        /* ============================================================ */
        <div className="flex-1 flex flex-col gap-5 pb-6">
          {/* Top Thread Utility Bar */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#181A18]/10">
            <div className="flex items-center gap-2 text-xs font-mono text-[#181A18]/70">
              <Sparkles className="w-3.5 h-3.5 text-[#8C5A3C]" />
              <span className="font-semibold text-[#181A18]">Sesi Konsultasi AI Fashion</span>
              <span className="hidden sm:inline text-[#181A18]/40">
                · {catalogStats.total} SKU Terindeks
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setSessionContext(null);
              }}
              className="text-[11px] font-mono font-semibold text-[#181A18]/60 hover:text-[#181A18] inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFECE6] hover:bg-[#E5DED4] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Chat Baru</span>
            </button>
          </div>

          {messages.map((msg) => {
            if (msg.sender === "user") {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] sm:max-w-[72%] rounded-2xl rounded-tr-sm bg-[#181A18] text-[#FAF8F5] px-4 py-3 shadow-xs space-y-2">
                    {msg.userImage && (
                      <div className="w-40 aspect-[4/5] rounded-xl overflow-hidden border border-white/15 bg-black/20">
                        <img
                          src={msg.userImage}
                          alt="Foto unggahan pengguna"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                    <div className="text-[10px] font-mono text-white/45 text-right">{msg.timestamp}</div>
                  </div>
                </div>
              );
            }

            // Assistant Turn + Interactive RAG Outfit Card
            const activeItems = msg.activeItems || msg.outfitCard?.items || [];
            const liveTotalRp = activeItems.reduce(
              (sum, it) => sum + parsePriceRp(it.estimatedPrice),
              0
            );
            const tel = msg.ragTelemetry;

            return (
              <div key={msg.id} className="flex flex-col gap-3 max-w-full">
                {/* Stylist Explanation Bubble */}
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#181A18] text-[#FAF8F5] flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-4 h-4 text-[#E6B39A]" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-2.5">
                    <div className="bg-white border border-[#181A18]/10 rounded-2xl rounded-tl-sm px-4 py-3 shadow-2xs space-y-2">
                      {/* Vision Detection Summary if user uploaded a photo */}
                      {msg.visionAnalysis && (
                        <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#8C5A3C]/20 text-[11px] flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold uppercase text-[#8C5A3C]">
                            📸 Vision AI:
                          </span>
                          {msg.visionAnalysis.mode === "garment" ? (
                            <span className="text-[#181A18]">
                              Terdeteksi <strong>{msg.visionAnalysis.garmentName}</strong> (
                              {msg.visionAnalysis.dominantColor || "Netral"} ·{" "}
                              {msg.visionAnalysis.material || "Katun"}) — dijadikan jangkar Mix &amp; Match.
                            </span>
                          ) : (
                            <span className="text-[#181A18]">
                              Skin tone <strong>{msg.visionAnalysis.skinTone || "medium"}</strong> ·
                              Rekomendasi warna:{" "}
                              {(msg.visionAnalysis.recommendedColors || []).join(", ")}.
                            </span>
                          )}
                        </div>
                      )}

                      <p className="text-xs sm:text-sm text-[#181A18] leading-relaxed">{msg.text}</p>

                      {/* Transparent Hybrid RAG Telemetry Strip */}
                      {tel && (
                        <div className="pt-2 border-t border-[#181A18]/8 flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-[#181A18]/65">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                            <ShieldCheck className="w-3 h-3" />
                            <span>0% Halusinasi · {tel.groundedSkuIds.length} SKU Nyata</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#EFECE6] text-[#181A18]/80">
                            {tel.embeddingUsed ? `Vector ${tel.embeddingDims}d + BM25` : "BM25 Hybrid"}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#EFECE6] text-[#181A18]/80">
                            Pool {tel.filteredPoolSize}/{tel.catalogSize} SKU
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#EFECE6] text-[#181A18]/80">
                            {tel.retrievalLatencyMs} ms
                          </span>
                          {tel.budgetConstraintSatisfied && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                              ✓ Budget Fit
                            </span>
                          )}
                          {tel.genderConstraintSatisfied && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                              ✓ Filter Sesuai
                            </span>
                          )}
                          {msg.inheritedFromMemory && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                              ↺ Memori Multi-Turn
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* INTERACTIVE RAG OUTFIT CARD + 1-CLICK SLOT SWAPPER */}
                    {msg.outfitCard && activeItems.length > 0 && (
                      <div className="bg-white border border-[#181A18]/15 rounded-2xl overflow-hidden shadow-xs">
                        {/* Card Header */}
                        <div className="px-4 py-3 bg-[#FAF8F5] border-b border-[#181A18]/10 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8C5A3C]">
                              {msg.outfitCard.subtitle}
                            </div>
                            <h3 className="font-serif text-base sm:text-lg font-semibold text-[#181A18] leading-snug">
                              {msg.outfitCard.title}
                            </h3>
                          </div>
                          <div className="text-right">
                            <div className="text-[10px] font-mono uppercase text-[#181A18]/50">
                              Total Belanja Aktif
                            </div>
                            <div className="font-mono text-base font-bold text-[#181A18]">
                              {formatRp(liveTotalRp)}
                            </div>
                          </div>
                        </div>

                        {/* Interactive Slot List */}
                        <div className="divide-y divide-[#181A18]/8">
                          {activeItems.map((item, idx) => {
                            const alts = msg.outfitCard?.slotAlternatives?.[item.category] || [];
                            const canSwap = !item.isOwnedItem && alts.length > 1;
                            const altPos =
                              (alts.findIndex((a) => a.skuId && a.skuId === item.skuId) + 1) || 1;

                            return (
                              <div
                                key={`${item.category}_${idx}`}
                                className="p-3 sm:px-4 flex items-center gap-3 hover:bg-[#FAF8F5]/60 transition-colors"
                              >
                                {/* Packshot Thumbnail */}
                                <div
                                  className={`w-14 h-16 rounded-xl bg-white border border-[#181A18]/12 overflow-hidden shrink-0 flex items-center justify-center ${
                                    item.category === "sepatu" || item.category === "aksesoris" ? "p-1" : ""
                                  }`}
                                >
                                  <img
                                    src={item.imageUrl || "/fallback-garment.svg"}
                                    alt={item.name}
                                    loading="lazy"
                                    decoding="async"
                                    className={`w-full h-full ${
                                      item.category === "sepatu" || item.category === "aksesoris"
                                        ? "object-contain"
                                        : "object-cover object-top"
                                    }`}
                                    onError={(e) => {
                                      e.currentTarget.onerror = null;
                                      e.currentTarget.src = "/fallback-garment.svg";
                                    }}
                                  />
                                </div>

                                {/* SKU Details */}
                                <div className="flex-1 min-w-0 space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8C5A3C]">
                                      {CATEGORY_LABELS[item.category] || item.category}
                                    </span>
                                    {item.brand && (
                                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[#EFECE6] text-[#181A18]/80 font-semibold">
                                        {item.brand}
                                      </span>
                                    )}
                                    {item.isOwnedItem && (
                                      <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold uppercase">
                                        Milik Pribadi
                                      </span>
                                    )}
                                  </div>

                                  <div className="text-xs sm:text-sm font-semibold text-[#181A18] line-clamp-1">
                                    {item.name}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#181A18]/60">
                                    <span className="inline-flex items-center gap-1">
                                      <span
                                        className="w-2.5 h-2.5 rounded-full ring-1 ring-black/15 shrink-0"
                                        style={{ backgroundColor: item.colorHex || "#D5C7B7" }}
                                      />
                                      <span>{item.color}</span>
                                    </span>
                                    <span>·</span>
                                    <span className="truncate max-w-[180px] sm:max-w-[260px]">
                                      {item.material}
                                    </span>
                                  </div>
                                </div>

                                {/* Price + Swap + Shopee Link */}
                                <div className="flex flex-col items-end gap-1.5 shrink-0">
                                  <span className="font-mono text-xs font-bold text-[#181A18]">
                                    {item.estimatedPrice}
                                  </span>

                                  <div className="flex items-center gap-1.5">
                                    {canSwap && (
                                      <button
                                        type="button"
                                        onClick={() => handleSwapSlot(msg.id, idx, item.category)}
                                        title="Tukar ke alternatif SKU lain dari hasil Hybrid RAG"
                                        className="px-2 py-1 rounded-lg bg-[#EFECE6] hover:bg-[#181A18] hover:text-white text-[#181A18] text-[10px] font-mono font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                      >
                                        <RefreshCw className="w-3 h-3" />
                                        <span>
                                          Tukar ({altPos}/{alts.length})
                                        </span>
                                      </button>
                                    )}

                                    {!item.isOwnedItem && item.brandUrl && !item.brandUrl.includes("shopee.co.id") && (
                                      <a
                                        href={item.brandUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="px-2 py-1 rounded-lg bg-[#181A18] hover:bg-[#8C5A3C] text-[#FAF8F5] text-[10px] font-mono font-bold inline-flex items-center gap-0.5 transition-colors"
                                      >
                                        <span>Toko</span>
                                        <ArrowUpRight className="w-3 h-3" />
                                      </a>
                                    )}

                                    {!item.isOwnedItem && item.shopeeUrl && (
                                      <a
                                        href={item.shopeeUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() =>
                                          trackAffiliateClick(
                                            "shopee",
                                            item.shopeeQuery || item.name,
                                            "outfit_card"
                                          )
                                        }
                                        className="px-2 py-1 rounded-lg bg-orange-50 hover:bg-[#EE4D2D] text-[#EE4D2D] hover:text-white border border-orange-200 text-[10px] font-mono font-bold inline-flex items-center gap-0.5 transition-colors"
                                      >
                                        <span>Shopee</span>
                                        <ArrowUpRight className="w-3 h-3" />
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Action Bar: Try-On + Save to Wardrobe + Studio */}
                        <div className="p-3 sm:px-4 bg-[#FAF8F5] border-t border-[#181A18]/10 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenTryOn(msg)}
                            className="flex-1 min-w-[160px] h-10 px-4 rounded-xl bg-[#181A18] hover:bg-[#8C5A3C] text-[#FAF8F5] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                          >
                            <Wand2 className="w-4 h-4" />
                            <span>Coba Virtual Try-On</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSaveOutfit(msg)}
                            className={`h-10 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                              msg.saved
                                ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                                : "bg-white hover:bg-[#EFECE6] border-[#181A18]/20 text-[#181A18]"
                            }`}
                          >
                            {msg.saved ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Tersimpan</span>
                              </>
                            ) : (
                              <>
                                <Bookmark className="w-3.5 h-3.5" />
                                <span>Simpan Lemari</span>
                              </>
                            )}
                          </button>

                          <Link
                            href="/lookbook"
                            className="h-10 px-3.5 rounded-xl bg-white hover:bg-[#EFECE6] border border-[#181A18]/20 text-[#181A18] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Katalog {catalogStats.total} SKU</span>
                            <span className="sm:hidden">Katalog</span>
                          </Link>
                        </div>
                      </div>
                    )}

                    {/* Follow-Up Suggestion Chips */}
                    {msg.followUps && msg.followUps.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {msg.followUps.map((fu, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => void sendMessage(fu, null)}
                            className="px-3 py-1.5 rounded-full bg-white hover:bg-[#181A18] hover:text-white border border-[#181A18]/15 text-[11px] font-medium text-[#181A18]/80 transition-colors cursor-pointer"
                          >
                            {fu}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {isSending && (
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#181A18] text-[#FAF8F5] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-[#E6B39A] animate-pulse" />
              </div>
              <div className="bg-white border border-[#181A18]/10 rounded-2xl rounded-tl-sm px-4 py-3 text-xs text-[#181A18]/75 flex items-center gap-2.5 shadow-2xs">
                <span className="w-3.5 h-3.5 border-2 border-[#181A18]/20 border-t-[#8C5A3C] rounded-full animate-spin shrink-0" />
                <span>
                  {sendingStage === 0 &&
                    "1/3 · Mengekstrak intent, filter gender/hijab & memori multi-turn..."}
                  {sendingStage === 1 &&
                    `2/3 · Mencari padanan dari ${catalogStats.total} SKU nyata (Vector 256-d + BM25)...`}
                  {sendingStage >= 2 &&
                    "3/3 · Mengoptimasi batas budget Rupiah & harmoni kontras warna..."}
                </span>
              </div>
            </div>
          )}

          <div ref={bottomAnchorRef} />
        </div>
      )}

      {/* ============================================================ */}
      {/* STICKY PROMPT COMPOSER + QUICK CONSTRAINTS + VISION UPLOAD   */}
      {/* ============================================================ */}
      <div className="sticky bottom-[60px] md:bottom-4 z-30 mt-auto pt-2 bg-gradient-to-t from-[#FAF8F5] via-[#FAF8F5] to-transparent">
        <div className="max-w-3xl mx-auto w-full bg-white border border-[#181A18]/18 rounded-2xl shadow-lg p-2.5 sm:p-3 space-y-2">
          {/* Active Multi-Turn Session Memory Strip */}
          {messages.length > 0 && sessionContext && (
            <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#181A18]/10 text-[10px] font-mono text-[#181A18]/75">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold uppercase tracking-wider text-[#8C5A3C]">
                  Memori Aktif:
                </span>
                {sessionContext.gender && sessionContext.gender !== "any" && (
                  <span className="px-2 py-0.5 rounded-full bg-white border border-[#181A18]/12 font-semibold capitalize">
                    {sessionContext.gender === "hijab" ? "Hijab Modest" : sessionContext.gender}
                  </span>
                )}
                {sessionContext.occasions && sessionContext.occasions.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-white border border-[#181A18]/12 capitalize">
                    {sessionContext.occasions[0].replace(/_/g, " ")}
                  </span>
                )}
                {sessionContext.maxTotalBudgetRp && (
                  <span className="px-2 py-0.5 rounded-full bg-white border border-[#181A18]/12">
                    ≤ {formatRp(sessionContext.maxTotalBudgetRp)}
                  </span>
                )}
                {sessionContext.ownedItem && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 max-w-[180px] truncate">
                    Punya: {sessionContext.ownedItem.name}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSessionContext(null)}
                className="text-[10px] font-semibold text-[#181A18]/55 hover:text-[#181A18] underline underline-offset-2 cursor-pointer"
              >
                Reset Konteks
              </button>
            </div>
          )}

          {/* Optional Quick Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px]">
            <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase text-[#181A18]/45 shrink-0 mr-1">
              <SlidersHorizontal className="w-3 h-3" />
              <span>Filter:</span>
            </span>

            {(
              [
                { id: "auto", label: "Auto" },
                { id: "hijab", label: "Hijab" },
                { id: "wanita", label: "Wanita" },
                { id: "pria", label: "Pria" },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGenderPill(g.id)}
                className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                  genderPill === g.id
                    ? "bg-[#181A18] text-white border-[#181A18]"
                    : "bg-[#FAF8F5] text-[#181A18]/75 border-[#181A18]/15 hover:border-[#181A18]"
                }`}
              >
                {g.label}
              </button>
            ))}

            <span className="text-[#181A18]/20 mx-0.5">|</span>

            {[
              { val: null, label: "Budget Bebas" },
              { val: 350000, label: "≤ 350rb" },
              { val: 500000, label: "≤ 500rb" },
              { val: 800000, label: "≤ 800rb" },
            ].map((b) => (
              <button
                key={String(b.val)}
                type="button"
                onClick={() => setBudgetPill(b.val)}
                className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-mono border transition-colors cursor-pointer ${
                  budgetPill === b.val
                    ? "bg-[#8C5A3C] text-white border-[#8C5A3C]"
                    : "bg-[#FAF8F5] text-[#181A18]/75 border-[#181A18]/15 hover:border-[#181A18]"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          {/* Attached Vision Photo Preview */}
          {attachedImage && (
            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#FAF8F5] border border-[#8C5A3C]/25">
              <img
                src={attachedImage}
                alt="Preview unggahan"
                className="w-10 h-12 rounded-lg object-cover border border-[#181A18]/15 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-bold text-[#181A18] truncate">
                  📸 {attachedName || "Foto siap dianalisis Vision AI"}
                </div>
                <div className="text-[10px] text-[#181A18]/60">
                  Klik Kirim untuk Mix &amp; Match otomatis ke katalog {catalogStats.total} SKU
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAttachedImage(null);
                  setAttachedName("");
                }}
                aria-label="Hapus foto"
                className="w-7 h-7 rounded-full bg-white border border-[#181A18]/15 flex items-center justify-center text-[#181A18] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Main Input Row */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-center gap-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Unggah foto baju (Mix & Match) atau selfie (Personal Color)"
              aria-label="Unggah foto untuk Vision AI"
              className="w-10 h-10 rounded-xl bg-[#EFECE6] hover:bg-[#E2DBD0] text-[#181A18] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" />
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tanya outfit kuliah, kantor, budget, atau mix & match baju punyamu..."
              className="flex-1 h-10 px-3 text-xs sm:text-sm text-[#181A18] placeholder:text-[#181A18]/45 bg-transparent outline-none"
            />

            <button
              type="submit"
              disabled={isSending || (!input.trim() && !attachedImage)}
              aria-label="Kirim pesan"
              className="h-10 px-4 rounded-xl bg-[#181A18] hover:bg-[#8C5A3C] disabled:opacity-40 text-[#FAF8F5] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kirim</span>
            </button>
          </form>
        </div>
      </div>

      {/* On-Demand Virtual Try-On Modal */}
      {tryOnPayload && (
        <VirtualTryOnModal
          isOpen={true}
          onClose={() => setTryOnPayload(null)}
          heroImage={tryOnPayload.heroImage}
          lookTitle={tryOnPayload.lookTitle}
          genderMode={tryOnPayload.genderMode}
          items={tryOnPayload.items}
        />
      )}
    </div>
  );
}
