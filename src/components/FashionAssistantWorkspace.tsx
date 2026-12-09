"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Sparkles,
  Send,
  ImagePlus,
  X,
  RefreshCw,
  ShoppingBag,
  Bookmark,
  CheckCircle2,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  Shuffle,
  ShieldCheck,
  Layers,
  Scale,
} from "lucide-react";
import Footer from "@/components/Footer";
import type { ChatOutfitCard, OutfitItem, OOTDRecommendation } from "@/lib/types";
import type {
  RagCatalogSku,
  RagConversationTurn,
  RagSessionContext,
  RagSkuCategory,
  RagTelemetry,
} from "@/lib/rag-types";
import { trackAffiliateClick } from "@/lib/affiliate";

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
  isError?: boolean;
  retryPrompt?: string;
  timestamp: string;
}

const PROMPT_STARTERS = [
  {
    short: "Smart office pria ≤ 1,2jt",
    text: "Rancang setelan outfit kantor pria yang rapi dari katalog nyata, budget total maksimal 1,2 juta",
  },
  {
    short: "Earth tone wanita ≤ 1jt",
    text: "Kurasi outfit kasual wanita warna earth tone dari katalog produk nyata, budget maksimal 1 juta",
  },
  {
    short: "Padukan kemeja putihku",
    text: "Aku sudah punya kemeja putih polos, carikan pasangan bawahan dan sepatu dari katalog budget 850rb",
  },
];

const HERO_OUTFIT_SETS = [
  {
    code: "01",
    title: "Quiet Luxury · Pria",
    vibe: "Smart Editorial",
    tiles: [
      {
        id: "B0BCKNM33Q",
        slot: "Outer",
        brand: "PJ PAUL JONES",
        name: "Herringbone Tweed Suit Vest",
        priceRp: 560000,
        img: "https://m.media-amazon.com/images/I/81hPy7URNdL._AC_UL1500_.jpg",
      },
      {
        id: "B09YS58TBD",
        slot: "Atasan",
        brand: "Utopia Wear",
        name: "Cotton Interlock Turtleneck",
        priceRp: 240000,
        img: "https://m.media-amazon.com/images/I/81GBc8CpCaS._AC_UL1500_.jpg",
      },
      {
        id: "B07BJL5XPL",
        slot: "Bawahan",
        brand: "Amazon Essentials",
        name: "Relaxed-Fit Stretch Khaki",
        priceRp: 381000,
        img: "https://m.media-amazon.com/images/I/71QZ7oZPeWL._AC_UL1500_.jpg",
      },
      {
        id: "B097RFZQGY",
        slot: "Sepatu",
        brand: "Skechers",
        name: "Braver-Rayland Slip-On Loafer",
        priceRp: 1279000,
        img: "https://m.media-amazon.com/images/I/61jiwQ7b+vL._AC_UL1500_.jpg",
      },
    ],
  },
  {
    code: "02",
    title: "Editorial Autumn · Wanita",
    vibe: "Smart Casual & Runway",
    tiles: [
      {
        id: "B0184YPMAG",
        slot: "Outer",
        brand: "Wantdo",
        name: "Double Breasted Pea Coat",
        priceRp: 1280000,
        img: "https://m.media-amazon.com/images/I/71HNkjZM1EL._AC_UL1500_.jpg",
      },
      {
        id: "B09M8QN7HR",
        slot: "Atasan",
        brand: "ANRABESS",
        name: "Oversized Turtleneck Knit",
        priceRp: 560000,
        img: "https://m.media-amazon.com/images/I/81HlzGyXBJL._AC_UL1500_.jpg",
      },
      {
        id: "B0C51KLTS6",
        slot: "Bawahan",
        brand: "v28",
        name: "Pleated Retro Maxi Skirt",
        priceRp: 494000,
        img: "https://m.media-amazon.com/images/I/61qmUNgmtqL._AC_UL1500_.jpg",
      },
      {
        id: "B07MM2D6YP",
        slot: "Sepatu",
        brand: "DREAM PAIRS",
        name: "Lace-Up Mid Ankle Boot",
        priceRp: 784000,
        img: "https://m.media-amazon.com/images/I/71aACiV4jtL._AC_UL1500_.jpg",
      },
    ],
  },
  {
    code: "03",
    title: "Casual Clean · Pria",
    vibe: "Kuliah & Hangout",
    tiles: [
      {
        id: "B09LKNT3H7",
        slot: "Outer",
        brand: "Amazon Essentials",
        name: "Polar Fleece Shirt Jacket",
        priceRp: 383000,
        img: "https://m.media-amazon.com/images/I/91LHqRHgyRL._AC_UL1500_.jpg",
      },
      {
        id: "B09GLJH6VG",
        slot: "Atasan",
        brand: "Goodthreads",
        name: "Slim-Fit Long-Sleeve Oxford",
        priceRp: 332000,
        img: "https://m.media-amazon.com/images/I/A1LGFg7Ic3L._AC_UL1500_.jpg",
      },
      {
        id: "B0BGRHX51N",
        slot: "Bawahan",
        brand: "Levi's",
        name: "501 Original Fit Jeans",
        priceRp: 846000,
        img: "https://m.media-amazon.com/images/I/61KZWAUBVbL._AC_UL1000_.jpg",
      },
      {
        id: "B01N6HBJEB",
        slot: "Sepatu",
        brand: "PUMA",
        name: "Smash v2 NBK Sneaker",
        priceRp: 800000,
        img: "https://m.media-amazon.com/images/I/71w9th-HHmL._AC_UL1500_.jpg",
      },
    ],
  },
];

const CATEGORY_LABELS: Record<string, string> = {
  atasan: "Atasan",
  bawahan: "Bawahan",
  outer_hijab: "Outer & Knitwear",
  sepatu: "Sepatu",
  aksesoris: "Tas & Aksesoris",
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
}

const CHAT_STORAGE_KEY = "looku_rag_chat_session_v1";

export default function FashionAssistantWorkspace({
  onNotify,
}: FashionAssistantWorkspaceProps) {
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [sessionContext, setSessionContext] = useState<RagSessionContext | null>(null);
  const [hydratedStorage, setHydratedStorage] = useState(false);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendingStage, setSendingStage] = useState(0);
  const promptInputRef = useRef<HTMLInputElement | null>(null);

  // Global '/' keyboard shortcut to focus AI prompt composer + hydrate optional ?prompt= handoff from Catalog Compare
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const prefill = params.get("prompt");
      if (prefill && prefill.trim()) {
        setInput(prefill.trim());
        setTimeout(() => promptInputRef.current?.focus(), 120);
      }
    } catch {}
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        e.preventDefault();
        promptInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Hydrate persisted multi-turn chat & session memory from localStorage on mount (with strict schema guard)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CHAT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.messages) && parsed.messages.length > 0) {
          const validMsgs = parsed.messages
            .filter(
              (m: any) =>
                m &&
                typeof m === "object" &&
                (m.sender === "user" || m.sender === "assistant") &&
                typeof m.text === "string"
            )
            .slice(-24);
          if (validMsgs.length > 0) {
            setMessages(validMsgs);
          }
        }
        if (parsed?.sessionContext && typeof parsed.sessionContext === "object") {
          setSessionContext(parsed.sessionContext);
        }
      }
    } catch {
      try {
        localStorage.removeItem(CHAT_STORAGE_KEY);
      } catch {}
    }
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
  const [genderPill, setGenderPill] = useState<"auto" | "wanita" | "pria">("auto");
  const [budgetPill, setBudgetPill] = useState<number | null>(null);

  // Attached photo for Multimodal Vision-to-RAG
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [attachedName, setAttachedName] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);

  // Live catalog stats & single-SKU showcase pieces
  const [catalogStats, setCatalogStats] = useState<{ total: number; embedded: number }>({
    total: 1000,
    embedded: 1000,
  });
  const [previewSkus, setPreviewSkus] = useState<RagCatalogSku[]>([]);
  const [previewCat, setPreviewCat] = useState<RagSkuCategory>("atasan");
  const [heroLookIdx, setHeroLookIdx] = useState<number>(0);

  // Read live catalog stats once & fetch single-SKU showcase pieces by category
  useEffect(() => {
    fetch(`/api/catalog?category=${previewCat}&limit=8`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.totalCatalog) {
          setCatalogStats({ total: d.totalCatalog, embedded: d.embeddedCount || d.totalCatalog });
        }
        if (Array.isArray(d?.items)) setPreviewSkus(d.items);
      })
      .catch(() => {});
  }, [previewCat]);

  const sendMessage = useCallback(
    async (customText?: string, customImage?: string | null) => {
      const textToSend = (customText ?? input).trim();
      const imageToSend = customImage !== undefined ? customImage : attachedImage;
      if (!textToSend && !imageToSend) return;
      if (isSending) return;

      // Apply optional quick-constraint modifiers naturally if not already mentioned
      let enrichedQuery = textToSend;
      if (genderPill !== "auto" && !/\b(pria|cowok|wanita|cewek)\b/i.test(enrichedQuery)) {
        enrichedQuery = enrichedQuery ? `${enrichedQuery} (${genderPill})` : `Rekomendasi outfit ${genderPill}`;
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
          "Tolong analisis foto pakaian ini dan carikan pasangan outfitnya dari katalog.",
        userImage: imageToSend || undefined,
        timestamp: nowStr,
      };

      setMessages((prev) => [...prev, userMsg]);
      if (customText === undefined) setInput("");
      setAttachedImage(null);
      setAttachedName("");
      setIsSending(true);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 22000);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            message: enrichedQuery,
            imageBase64: imageToSend || undefined,
            history: historyPayload,
            sessionContext,
          }),
        });
        const contentType = res.headers.get("content-type") || "";
        const data = contentType.includes("application/json") ? await res.json() : null;

        if (!res.ok || !data) {
          const errText =
            data?.reply ||
            data?.error ||
            (res.status === 429
              ? "Permintaan terlalu cepat. Tunggu sebentar lalu coba kirim ulang."
              : "Server RAG sedang sibuk atau baru selesai deploy. Silakan klik Coba Ulang.");
          setMessages((prev) => [
            ...prev,
            {
              id: `err_${Date.now()}`,
              sender: "assistant",
              text: errText,
              isError: true,
              retryPrompt: textToSend,
              timestamp: new Date().toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
              }),
            },
          ]);
          return;
        }

        const card: ChatOutfitCard | undefined = data.outfitMatch;
        const initialCursor: Record<string, number> = {};
        if (Array.isArray(card?.items)) {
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
          activeItems: Array.isArray(card?.items) ? [...card.items] : undefined,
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
      } catch (err: any) {
        const isTimeout = err?.name === "AbortError";
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            sender: "assistant",
            text: isTimeout
              ? "Respon AI melebihi batas waktu koneksi. Klik Coba Ulang di bawah agar server RAG langsung merakit rekomendasi."
              : "Maaf, koneksi ke server RAG sedang terganggu. Klik Coba Ulang untuk mengirim ulang pesanmu.",
            isError: true,
            retryPrompt: textToSend,
            timestamp: nowStr,
          },
        ]);
      } finally {
        clearTimeout(timeoutId);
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

  const activeHeroLook = HERO_OUTFIT_SETS[heroLookIdx % HERO_OUTFIT_SETS.length];
  const activeHeroTotalRp = activeHeroLook.tiles.reduce((sum, t) => sum + t.priceRp, 0);
  const activeHeroStudioUrl = `/studio?skus=${encodeURIComponent(
    activeHeroLook.tiles.map((t) => t.id).join(",")
  )}`;
  const activeFocalTile = activeHeroLook.tiles[0];
  const activePairedTiles = activeHeroLook.tiles.slice(1);

  const composerCard = (
    <div className="w-full bg-white border border-[#181A18]/20 focus-within:border-[#181A18] focus-within:shadow-[0_14px_34px_rgba(24,26,24,0.08)] rounded-none transition-all">
      {/* Active Multi-Turn Session Memory Strip */}
      {messages.length > 0 && sessionContext && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 px-4 py-2 bg-[#FAF9F7] border-b border-[#E8DFD1] text-[11px] text-[#66635E]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="uppercase tracking-wider text-[10px] text-[#8E8A84]">Konteks:</span>
            {sessionContext.gender && sessionContext.gender !== "any" && (
              <span className="text-[#181A18] font-medium capitalize">
                {sessionContext.gender === "hijab" ? "Wanita" : sessionContext.gender}
              </span>
            )}
            {sessionContext.occasions && sessionContext.occasions.length > 0 && (
              <span className="capitalize">· {sessionContext.occasions[0].replace(/_/g, " ")}</span>
            )}
            {sessionContext.maxTotalBudgetRp && (
              <span className="font-mono">· ≤ {formatRp(sessionContext.maxTotalBudgetRp)}</span>
            )}
            {sessionContext.ownedItem && (
              <span className="truncate max-w-[180px]">· Punya: {sessionContext.ownedItem.name}</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSessionContext(null)}
            className="text-[11px] text-[#8E8A84] hover:text-[#181A18] underline underline-offset-2 cursor-pointer"
          >
            Reset
          </button>
        </div>
      )}

      {/* Attached Vision Photo Preview */}
      {attachedImage && (
        <div className="flex items-center gap-3 mx-3.5 mt-3 p-2.5 bg-[#FAF9F7] border border-[#E8DFD1]">
          <img
            src={attachedImage}
            alt="Preview unggahan"
            className="w-10 h-12 object-cover border border-[#E8DFD1] shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium text-[#181A18] truncate">
              {attachedName || "Foto siap dianalisis Vision AI"}
            </div>
            <div className="text-[11px] text-[#66635E]">
              Klik Racik OOTD untuk mencocokkan dengan {catalogStats.total} produk
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setAttachedImage(null);
              setAttachedName("");
            }}
            aria-label="Hapus foto"
            className="w-7 h-7 border border-[#E8DFD1] bg-white flex items-center justify-center text-[#66635E] hover:text-[#181A18] hover:border-[#181A18] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Clean Editorial Prompt Row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!input.trim() && !attachedImage) {
            promptInputRef.current?.focus();
            return;
          }
          void sendMessage();
        }}
        className="flex items-center gap-2 p-2 sm:p-2.5"
      >
        <input
          ref={promptInputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Tanya outfit kantor, kasual, budget, atau padukan bajumu..."
          aria-label="Ketik permintaan outfit ke AI Stylist (tekan garis miring untuk fokus)"
          className="flex-1 h-11 px-2.5 text-sm text-[#181A18] placeholder:text-[#968E84] bg-transparent outline-none"
        />

        {!input && (
          <kbd
            aria-hidden="true"
            title="Tekan / untuk langsung mengetik prompt"
            className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 bg-[#FAF9F7] border border-[#E5DDD0] text-[10px] font-mono text-[#8A7A68] shrink-0"
          >
            /
          </kbd>
        )}

        <button
          type="submit"
          disabled={isSending}
          aria-label="Kirim pesan"
          className="h-11 px-5 sm:px-6 rounded-none bg-[#181A18] hover:bg-[#BA5D38] disabled:opacity-50 text-white text-[11px] font-semibold uppercase tracking-[0.15em] inline-flex items-center gap-2 shrink-0 transition-colors cursor-pointer"
        >
          <span className="hidden sm:inline">Racik OOTD</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </form>

      {/* Whisper-Quiet Editorial Toolbar: Upload + Gender + Budget */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#FCFBF9] border-t border-[#ECE5D9] text-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Unggah foto pakaian untuk Mix & Match otomatis dari katalog 1.000 SKU"
            aria-label="Unggah foto produk untuk Vision AI"
            className="inline-flex items-center gap-1.5 text-[11.5px] text-[#66635E] hover:text-[#BA5D38] transition-colors cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>Unggah Foto</span>
          </button>

          <span className="text-[#DDD5C7]">|</span>

          <div className="flex items-center gap-3">
            {(
              [
                { id: "auto", label: "Auto" },
                { id: "wanita", label: "Wanita" },
                { id: "pria", label: "Pria" },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGenderPill(g.id)}
                className={`text-[11.5px] transition-colors cursor-pointer ${
                  genderPill === g.id
                    ? "text-[#181A18] font-semibold underline underline-offset-4 decoration-[#BA5D38]"
                    : "text-[#8A8279] hover:text-[#181A18]"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <select
          value={budgetPill ?? 0}
          onChange={(e) => {
            const v = Number(e.target.value);
            setBudgetPill(v > 0 ? v : null);
          }}
          aria-label="Batas budget"
          className="h-7 px-1.5 bg-transparent text-[11.5px] text-[#66635E] hover:text-[#181A18] outline-none cursor-pointer"
        >
          <option value={0}>Budget Bebas</option>
          <option value={600000}>≤ Rp 600rb</option>
          <option value={1000000}>≤ Rp 1jt</option>
          <option value={1500000}>≤ Rp 1,5jt</option>
        </select>
      </div>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col w-full bg-[#FAF9F7]">
      {/* Shared Hidden File Input for Vision Mix & Match */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoUpload}
        className="hidden"
      />

      {/* ============================================================ */}
      {/* LANDING: LUXURY EDITORIAL FASHION HOUSE (AMAZON 2023 + RAG)  */}
      {/* ============================================================ */}
      {messages.length === 0 ? (
        <div className="flex-1 flex flex-col">
          {/* 1. LUXURY EDITORIAL SPLIT HERO + ASYMMETRIC LOOKBOOK STAGE (OPTION 1) */}
          <section className="w-full max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-10 pt-8 sm:pt-12 lg:pt-14 pb-12 sm:pb-16 lg:pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              {/* LEFT COLUMN: Breathable Vogue-Weight Serif + Sharp Editorial AI Stylist Bar */}
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex items-center gap-2.5 text-[11px] font-sans font-medium uppercase tracking-[0.2em] text-[#7A7267]">
                  <span className="w-2 h-2 rounded-full bg-[#445C42]" />
                  <span>
                    Curated Fashion Intelligence · {catalogStats.total.toLocaleString("id-ID")} Real SKUs
                  </span>
                </div>

                <div className="space-y-4">
                  <h1 className="font-serif text-[40px] sm:text-[50px] lg:text-[48px] xl:text-[54px] font-normal text-[#181A18] tracking-[-0.025em] leading-[1.08]">
                    Personal Stylist AI.
                    <br />
                    <span className="italic font-normal text-[#2B2620] lg:whitespace-nowrap">
                      Padu Padan Produk Nyata.
                    </span>
                  </h1>

                  <p className="text-[14.5px] sm:text-[15.5px] text-[#66635E] leading-[1.65] max-w-[520px]">
                    Kurasi outfit otomatis dari 1.000 produk resmi lintas 732 merek Amazon Reviews
                    2023—ketik gayamu, unggah foto pakaian, atau bandingkan produk secara{" "}
                    <span className="text-[#181A18] font-medium">apple-to-apple</span>.
                  </p>
                </div>

                {/* Sharp Editorial AI Stylist Command Bar (2-Click KLM-GOMS Preserved) */}
                <div className="pt-1 max-w-[560px]">{composerCard}</div>

                {/* Concise Single-Row Editorial Prompt Starters */}
                <div className="flex flex-wrap items-center gap-2 max-w-[560px]">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#8A7A68] mr-1">
                    Coba:
                  </span>
                  {PROMPT_STARTERS.map((starter, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => void sendMessage(starter.text, null)}
                      className="px-3 py-1.5 rounded-none bg-transparent hover:bg-white border border-[#E4DCD0] hover:border-[#181A18] text-[11.5px] text-[#4A453E] hover:text-[#181A18] transition-colors cursor-pointer"
                    >
                      {starter.short}
                    </button>
                  ))}
                </div>

                {/* Signature Underlined Editorial Links (Breathable YouTube Luxury Rhythm) */}
                <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-[#66635E]">
                  <Link
                    href="/lookbook"
                    className="text-[#181A18] font-medium underline underline-offset-[6px] decoration-[#181A18]/45 hover:decoration-[#BA5D38] hover:text-[#BA5D38] transition-colors"
                  >
                    Jelajahi Katalog ({catalogStats.total.toLocaleString("id-ID")} SKU)
                  </Link>
                  <span className="text-[#D4CABD]" aria-hidden="true">
                    |
                  </span>
                  <Link
                    href="/studio"
                    className="text-[#4A453E] hover:text-[#181A18] underline underline-offset-[6px] decoration-transparent hover:decoration-[#181A18]/45 transition-colors"
                  >
                    Buka Studio 4-Slot
                  </Link>
                  <span className="text-[#D4CABD] hidden sm:inline" aria-hidden="true">
                    |
                  </span>
                  <span className="text-[11px] uppercase tracking-[0.12em] text-[#8A7A68] hidden sm:inline">
                    0% Halusinasi · Hybrid RAG
                  </span>
                </div>
              </div>

              {/* RIGHT COLUMN: Asymmetric Warm-Sand Editorial Lookbook Stage */}
              <div className="lg:col-span-6">
                <div className="space-y-3">
                  {/* Top Editorial Look Index Switcher */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-3" role="tablist" aria-label="Pilihan tampilan editorial">
                        {HERO_OUTFIT_SETS.map((set, idx) => {
                          const active = idx === heroLookIdx % HERO_OUTFIT_SETS.length;
                          return (
                            <button
                              key={set.code}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => setHeroLookIdx(idx)}
                              className={`pb-1 text-[11px] font-mono tracking-[0.12em] border-b transition-colors cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#181A18] ${
                                active
                                  ? "border-[#181A18] text-[#181A18] font-semibold"
                                  : "border-transparent text-[#9A9186] hover:text-[#181A18]"
                              }`}
                            >
                              {set.code}
                            </button>
                          );
                        })}
                      </div>
                      <span className="text-[11px] uppercase tracking-[0.16em] text-[#8A7A68] hidden sm:inline">
                        {activeHeroLook.title}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setHeroLookIdx((i) => (i + 1) % HERO_OUTFIT_SETS.length)}
                      aria-label="Acak tampilan set outfit editorial"
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#66635E] hover:text-[#BA5D38] transition-colors cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#181A18]"
                    >
                      <Shuffle className="w-3.5 h-3.5 text-[#BA5D38]" aria-hidden="true" />
                      <span>Acak Look</span>
                    </button>
                  </div>

                  {/* Asymmetric Magazine Spread: 1 Tall Focal Portrait + 3 Stacked Pairings */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    {/* Focal Hero Piece on Warm Alabaster/Sand Canvas (Zero Box-in-Box, Pure Multiply Blend) */}
                    <Link
                      href={`/studio?sku=${encodeURIComponent(activeFocalTile.id)}`}
                      className="group sm:col-span-7 bg-[#EFEAE0] border border-[#E5DDD0] hover:border-[#181A18]/40 p-5 sm:p-6 flex flex-col justify-between min-h-[340px] sm:min-h-[420px] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7D7265]">
                        <span className="whitespace-nowrap">Hero · {activeFocalTile.slot}</span>
                        <span className="text-[#BA5D38] whitespace-nowrap">{activeHeroLook.vibe}</span>
                      </div>

                      <div className="relative flex-1 flex items-center justify-center py-4 min-h-[240px]">
                        <img
                          src={activeFocalTile.img}
                          alt={activeFocalTile.name}
                          className="max-h-[275px] w-auto object-contain mix-blend-multiply group-hover:scale-[1.03] transition-transform duration-500"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = "/fallback-garment.svg";
                          }}
                        />
                      </div>

                      <div className="pt-3 border-t border-[#DED5C6] flex items-end justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A7A68] truncate">
                            {activeFocalTile.brand}
                          </div>
                          <div className="font-serif text-[15px] text-[#181A18] group-hover:text-[#BA5D38] truncate transition-colors">
                            {activeFocalTile.name}
                          </div>
                        </div>
                        <div className="font-mono text-xs font-semibold text-[#181A18] tabular-nums shrink-0">
                          {formatRp(activeFocalTile.priceRp)}
                        </div>
                      </div>
                    </Link>

                    {/* Right Vertical Column: 3 Harmonious Paired Pieces */}
                    <div className="sm:col-span-5 grid grid-cols-1 gap-3">
                      {activePairedTiles.map((tile) => (
                        <Link
                          key={tile.id}
                          href={`/studio?sku=${encodeURIComponent(tile.id)}`}
                          className="group bg-[#F4F0E8] hover:bg-[#ECE5D9] border border-[#E6DFD3] hover:border-[#181A18]/40 p-3 flex items-center gap-3.5 transition-colors"
                        >
                          <div className="w-[74px] h-[86px] shrink-0 flex items-center justify-center overflow-hidden">
                            <img
                              src={tile.img}
                              alt={tile.name}
                              className="max-h-full max-w-full object-contain mix-blend-multiply group-hover:scale-[1.06] transition-transform duration-500"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = "/fallback-garment.svg";
                              }}
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#8A7A68] truncate">
                              {tile.slot} · {tile.brand}
                            </div>
                            <div className="font-serif text-[14px] leading-snug text-[#181A18] group-hover:text-[#BA5D38] line-clamp-2 transition-colors">
                              {tile.name}
                            </div>
                            <div className="font-mono text-[11px] font-semibold text-[#5E5850] tabular-nums">
                              {formatRp(tile.priceRp)}
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>

                  {/* Signature Matte-Charcoal Editorial Concierge Bar (Inspired by Video Look.u Concierge) */}
                  <div className="bg-[#181A18] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Sparkles className="w-4 h-4 text-[#D99B78] shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#D99B78]">
                          Look.u Editorial Set · 4 SKU Nyata
                        </div>
                        <div className="text-xs sm:text-[13px] text-white/90 truncate">
                          {activeHeroLook.title} ·{" "}
                          <span className="font-mono font-semibold text-white tabular-nums">
                            {formatRp(activeHeroTotalRp)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <Link
                      href={activeHeroStudioUrl}
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white hover:text-[#D99B78] transition-colors shrink-0"
                    >
                      <span>Buka di Studio</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2. REAL AMAZON 2023 OFFICIAL BRAND MARQUEE (EXACT EDITORIAL RIBBON) */}
          <section
            aria-label="Merek resmi dalam katalog Amazon Reviews 2023"
            className="w-full bg-white border-y border-[#E8DFD1] py-4 overflow-hidden select-none"
          >
            <div className="animate-looku-marquee items-center gap-10">
              {[0, 1].map((dup) => (
                <div key={dup} className="flex items-center gap-10 pr-10 shrink-0">
                  {[
                    "SKECHERS",
                    "AMAZON ESSENTIALS",
                    "COLUMBIA",
                    "ASICS",
                    "NEW BALANCE",
                    "ADIDAS",
                    "REEBOK",
                    "CLARKS",
                    "LEVI'S",
                    "WRANGLER",
                    "HAGGAR",
                    "LEE",
                    "PUMA",
                    "PRETTYGARDEN",
                  ].map((brand) => (
                    <span
                      key={`${dup}-${brand}`}
                      className="inline-flex items-center gap-10 text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-[#66635E]"
                    >
                      <span>{brand}</span>
                      <span className="text-[#BA5D38]" aria-hidden="true">•</span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </section>

          {/* 3. "THE LOGIC BEHIND THE LOOKS" — 3 EDITORIAL CAPABILITY CARDS */}
          <section className="w-full bg-[#FAF9F7]">
            <div className="max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-20 space-y-10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E8DFD1] pb-5">
                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#BA5D38]">
                    Hybrid RAG · Compare Pintar · Flat-Lay Studio
                  </div>
                  <h2 className="font-serif font-medium text-3xl sm:text-4xl text-[#181A18] tracking-tight">
                    The Logic Behind the <span className="italic">Looks</span>
                  </h2>
                </div>
                <Link
                  href="/about"
                  className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#181A18] hover:text-[#BA5D38] inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Tentang Riset &amp; Arsitektur</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Link
                  href="/lookbook"
                  className="group rounded-2xl bg-white border border-[#E8DFD1] hover:border-[#181A18] p-7 flex flex-col justify-between gap-6 transition-all shadow-[0_2px_12px_rgba(24,26,24,0.03)]"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#BA5D38]">
                        01 · Katalog &amp; Compare
                      </span>
                      <Scale className="w-4 h-4 text-[#181A18]" />
                    </div>
                    <h3 className="font-serif font-medium text-xl sm:text-2xl text-[#181A18] group-hover:text-[#BA5D38] transition-colors">
                      Compare Pintar Apple-to-Apple
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[#66635E] leading-relaxed">
                      Saring 1.000 packshot murni dari 732 merek menurut 16 sub-kategori spesifik lalu bandingkan 2–3 produk sejenis lengkap dengan Indeks Nilai Bayesian.
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-[#F0EBE1] text-[11px] font-semibold uppercase tracking-[0.14em] text-[#181A18] group-hover:text-[#BA5D38]">
                    <span>Buka Lookbook Katalog</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>

                <Link
                  href="/studio"
                  className="group rounded-2xl bg-white border border-[#E8DFD1] hover:border-[#181A18] p-7 flex flex-col justify-between gap-6 transition-all shadow-[0_2px_12px_rgba(24,26,24,0.03)]"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#BA5D38]">
                        02 · Studio 4-Slot
                      </span>
                      <Layers className="w-4 h-4 text-[#181A18]" />
                    </div>
                    <h3 className="font-serif font-medium text-xl sm:text-2xl text-[#181A18] group-hover:text-[#BA5D38] transition-colors">
                      Flat-Lay Studio &amp; Acak Serasi AI
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[#66635E] leading-relaxed">
                      Kunci pakaian favorit lalu biarkan AI melengkapi sisa slot sesuai harmoni warna dan batas anggaran, simpan ke Wardrobe, atau ekspor kartu PNG.
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-[#F0EBE1] text-[11px] font-semibold uppercase tracking-[0.14em] text-[#181A18] group-hover:text-[#BA5D38]">
                    <span>Masuk ke Studio 4-Slot</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>

                <Link
                  href="/about"
                  className="group rounded-2xl bg-white border border-[#E8DFD1] hover:border-[#181A18] p-7 flex flex-col justify-between gap-6 transition-all shadow-[0_2px_12px_rgba(24,26,24,0.03)]"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#BA5D38]">
                        03 · Transparansi AI &amp; ML
                      </span>
                      <ShieldCheck className="w-4 h-4 text-[#181A18]" />
                    </div>
                    <h3 className="font-serif font-medium text-xl sm:text-2xl text-[#181A18] group-hover:text-[#BA5D38] transition-colors">
                      3-Stage Hybrid RAG &amp; 15 Model ML
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[#66635E] leading-relaxed">
                      Reciprocal Rank Fusion (0,0% halusinasi, retrieval indeks lokal ~1,6 ms) berpadu prediksi ML pra-peluncuran bebas leakage atas 8.156 SKU Amazon 2023.
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-[#F0EBE1] text-[11px] font-semibold uppercase tracking-[0.14em] text-[#181A18] group-hover:text-[#BA5D38]">
                    <span>Pelajari Metodologi</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>
              </div>
            </div>
          </section>

          {/* 4. CURATED COLLECTION — 1.000 REAL PACKSHOTS PREVIEW */}
          <section className="w-full border-t border-[#E8DFD1] bg-white">
            <div className="max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-20 space-y-9">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#BA5D38]">
                    McAuley-Lab/Amazon-Reviews-2023 · 732 Brand Resmi
                  </div>
                  <h2 className="font-serif font-medium text-3xl sm:text-4xl text-[#181A18] tracking-tight">
                    Curated Collection
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                  {(
                    [
                      { id: "atasan", label: "Atasan & Baju" },
                      { id: "bawahan", label: "Celana & Rok" },
                      { id: "outer_hijab", label: "Jaket & Outer" },
                      { id: "sepatu", label: "Sepatu" },
                      { id: "aksesoris", label: "Tas & Akses." },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPreviewCat(tab.id)}
                      className={`pb-1.5 text-[11px] uppercase tracking-[0.12em] transition-colors cursor-pointer border-b-[1.5px] ${
                        previewCat === tab.id
                          ? "text-[#181A18] font-semibold border-[#181A18]"
                          : "text-[#8A7A68] border-transparent hover:text-[#BA5D38]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                  <Link
                    href={`/lookbook?category=${previewCat}`}
                    className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#BA5D38] hover:text-[#181A18] inline-flex items-center gap-1 ml-1 transition-colors"
                  >
                    <span>Lihat Semua</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {previewSkus.length === 0 ? (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="space-y-2.5 animate-pulse">
                      <div className="aspect-[4/5] rounded-xl bg-[#F4EFE6]" />
                      <div className="h-3 w-1/2 bg-[#F4EFE6] rounded" />
                      <div className="h-3.5 w-3/4 bg-[#F4EFE6] rounded" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-9">
                  {previewSkus.slice(0, 4).map((sku) => (
                    <article key={sku.id} className="group flex flex-col justify-between space-y-3">
                      <Link href={`/studio?sku=${encodeURIComponent(sku.id)}`} className="space-y-3">
                        <div className="relative aspect-[4/5] w-full rounded-xl bg-white border border-[#E8DFD1] group-hover:border-[#181A18] overflow-hidden transition-colors">
                          <img
                            src={sku.imageUrl}
                            alt={sku.name}
                            loading="lazy"
                            className="absolute inset-0 w-full h-full object-contain p-4 bg-white group-hover:scale-[1.04] transition-transform duration-500"
                          />
                        </div>
                        <div className="space-y-1 px-0.5">
                          <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.12em] text-[#8A7A68]">
                            <span className="truncate font-semibold">{sku.brand}</span>
                            <span className="shrink-0 text-[#66635E]">★ {sku.rating}</span>
                          </div>
                          <h3 className="font-serif text-[15px] font-medium text-[#181A18] group-hover:text-[#BA5D38] line-clamp-1 transition-colors">
                            {sku.name}
                          </h3>
                          <div className="flex items-center justify-between text-xs font-mono text-[#181A18] tabular-nums">
                            <span className="font-semibold">
                              {sku.priceUsd ? `$${sku.priceUsd.toFixed(2)}` : formatRp(sku.priceRp)}
                            </span>
                            <span className="text-[11px] text-[#8A7A68]">
                              {sku.soldCount.toLocaleString("id-ID")} ulasan
                            </span>
                          </div>
                        </div>
                      </Link>

                      <div className="flex items-center justify-between px-0.5 pt-2 border-t border-[#F0EBE1] text-[11px]">
                        <Link
                          href={`/studio?sku=${encodeURIComponent(sku.id)}`}
                          className="font-semibold text-[#181A18] hover:text-[#BA5D38] transition-colors"
                        >
                          Pasang di Studio →
                        </Link>
                        {sku.productUrl && (
                          <a
                            href={sku.productUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#8A7A68] hover:text-[#181A18] inline-flex items-center gap-0.5 transition-colors"
                          >
                            <span>Amazon</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 5. "ELEVATE YOUR EVERYDAY." — SIGNATURE WARM SAND EDITORIAL CTA BANNER */}
          <section className="w-full bg-[#EFEAE0] border-t border-[#DFD5C5] text-[#181A18]">
            <div className="max-w-3xl mx-auto px-6 sm:px-8 py-20 sm:py-24 text-center space-y-6">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#BA5D38]">
                Look.u Fashion Intelligence
              </div>
              <h2 className="font-serif text-4xl sm:text-5xl font-medium tracking-tight text-[#181A18]">
                Elevate Your <span className="italic">Everyday.</span>
              </h2>
              <p className="text-sm sm:text-[15px] text-[#57534E] max-w-xl mx-auto leading-relaxed">
                Susun padu padan nyata dari 1.000 SKU terkurasi Amazon Reviews 2023 dengan kepatuhan anggaran 100%, harmoni warna 94,4%, dan 0% halusinasi.
              </p>
              <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                <Link
                  href="/studio"
                  className="w-full sm:w-auto px-9 py-3.5 bg-[#181A18] hover:bg-[#BA5D38] text-white text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors text-center"
                >
                  Enter Studio
                </Link>
                <Link
                  href="/lookbook"
                  className="w-full sm:w-auto px-9 py-3.5 border border-[#181A18] text-[#181A18] hover:bg-[#181A18] hover:text-white text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors text-center"
                >
                  Explore Lookbook
                </Link>
              </div>
            </div>
          </section>

          <Footer />
        </div>
      ) : (
        /* ============================================================ */
        /* ACTIVE CONVERSATION THREAD                                   */
        /* ============================================================ */
        <div className="flex-1 flex flex-col w-full max-w-4xl mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6 pb-24 md:pb-10">
        <div className="flex-1 flex flex-col gap-5 pb-6">
          {/* Top Thread Utility Bar */}
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#181A18]/10">
            <div className="flex items-center gap-2 text-xs font-mono text-[#181A18]/70">
              <Sparkles className="w-3.5 h-3.5 text-[#8C5A3C]" />
              <span className="font-semibold text-[#181A18]">Sesi Konsultasi AI Fashion</span>
              <span className="hidden sm:inline text-[#181A18]/40">
                · {catalogStats.total.toLocaleString("id-ID")} SKU Terkurasi Amazon 2023
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setSessionContext(null);
              }}
              className="text-[11px] font-mono font-semibold text-[#181A18]/75 hover:text-[#181A18] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFECE6] hover:bg-[#E5DED4] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Kembali ke Beranda</span>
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
            const isSingleList = msg.outfitCard?.displayMode === "single_item_list";
            const liveTotalRp = isSingleList
              ? activeItems.reduce(
                  (min, it) => {
                    const p = parsePriceRp(it.estimatedPrice);
                    return p > 0 && p < min ? p : min;
                  },
                  Infinity
                )
              : activeItems.reduce(
                  (sum, it) => sum + parsePriceRp(it.estimatedPrice),
                  0
                );
            const displayPriceRp = Number.isFinite(liveTotalRp) ? liveTotalRp : 0;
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

                      {msg.isError && msg.retryPrompt && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => void sendMessage(msg.retryPrompt, null)}
                            className="px-3 py-1.5 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Coba Kirim Ulang</span>
                          </button>
                        </div>
                      )}

                      {/* Transparent Hybrid RAG Telemetry Strip */}
                      {tel && (
                        <div className="pt-2 border-t border-[#181A18]/8 flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-[#181A18]/65">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                            <ShieldCheck className="w-3 h-3" />
                            <span>0% Halusinasi · {(tel.groundedSkuIds || []).length} SKU Nyata</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#EFECE6] text-[#181A18]/80">
                            {tel.embeddingUsed ? `RRF k=60 · ${tel.embeddingDims || 256}-d + BM25` : "BM25 Hybrid"}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#EFECE6] text-[#181A18]/80">
                            Pool {tel.filteredPoolSize ?? 0}/{tel.catalogSize ?? 1000} SKU
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#EFECE6] text-[#181A18]/80">
                            {tel.retrievalLatencyMs ?? 0} ms
                          </span>
                          {tel.budgetConstraintSatisfied ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                              ✓ Budget Fit
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                              ⚠ Min. Katalog
                            </span>
                          )}
                          {tel.genderConstraintSatisfied && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                              ✓ Filter Sesuai
                            </span>
                          )}
                          {tel.proseFactualityVerified && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                              ✓ Prosa &amp; Harga Sinkron
                            </span>
                          )}
                          {typeof tel.coherenceScore === "number" && tel.coherenceScore > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-[#EFECE6] text-[#181A18]/80 font-semibold">
                              Koherensi {tel.coherenceScore}%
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
                            <h3 className="font-semibold tracking-tight text-base sm:text-lg text-[#181A18] leading-snug">
                              {msg.outfitCard.title}
                            </h3>
                          </div>
                          <div className="text-right">
                            <div className="text-[10px] font-mono uppercase text-[#181A18]/50">
                              {isSingleList ? "Harga Mulai" : "Total Belanja Aktif"}
                            </div>
                            <div className="font-mono text-base font-bold text-[#181A18]">
                              {formatRp(displayPriceRp)}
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
                                <div className="w-14 h-16 rounded-xl bg-white border border-[#181A18]/12 overflow-hidden shrink-0 flex items-center justify-center p-1">
                                  <img
                                    src={item.imageUrl || "/fallback-garment.svg"}
                                    alt={item.name}
                                    loading="lazy"
                                    decoding="async"
                                    className="w-full h-full object-contain bg-white"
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
                                      <span className="text-[11px] font-mono px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold uppercase">
                                        Milik Pribadi
                                      </span>
                                    )}
                                  </div>

                                  <div className="text-xs sm:text-sm font-semibold text-[#181A18] line-clamp-1">
                                    {item.name}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#181A18]/60">
                                    <span className="inline-flex items-center gap-1">
                                      {item.color !== "Sesuai Foto Produk" && item.color !== "Sesuai Item Kamu" && (
                                        <span
                                          className="w-2.5 h-2.5 rounded-full ring-1 ring-black/15 shrink-0"
                                          style={{ backgroundColor: item.colorHex || "#94A3B8" }}
                                        />
                                      )}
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

                                    {!item.isOwnedItem && item.skuId && (
                                      <Link
                                        href={`/studio?sku=${encodeURIComponent(item.skuId)}`}
                                        className="px-2 py-1 rounded-lg bg-[#FAF9F7] hover:bg-[#141414] text-[#141414] hover:text-white border border-black/12 text-[10px] font-medium inline-flex items-center gap-0.5 transition-colors"
                                      >
                                        <span>Studio</span>
                                      </Link>
                                    )}

                                    {!item.isOwnedItem && item.brandUrl && !item.brandUrl.includes("shopee.co.id") && (
                                      <a
                                        href={item.brandUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() =>
                                          trackAffiliateClick(
                                            "amazon",
                                            item.shopeeQuery || item.name,
                                            "outfit_card"
                                          )
                                        }
                                        className="px-2 py-1 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-[10px] font-medium inline-flex items-center gap-0.5 transition-colors"
                                      >
                                        <span>Amazon</span>
                                        <ArrowUpRight className="w-3 h-3" />
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Action Bar: Open Full Outfit in Studio + Save to Wardrobe + Catalog */}
                        <div className="p-3 sm:px-4 bg-[#FAF8F5] border-t border-[#181A18]/10 flex flex-wrap items-center gap-2">
                          <Link
                            href={(() => {
                              const ids = activeItems
                                .filter((i) => !i.isOwnedItem && Boolean(i.skuId))
                                .map((i) => i.skuId as string);
                              if (!isSingleList && ids.length > 1) {
                                const g = msg.intentGender === "pria" ? "&gender=pria" : "";
                                return `/studio?skus=${encodeURIComponent(ids.join(","))}${g}`;
                              }
                              return ids[0]
                                ? `/studio?sku=${encodeURIComponent(ids[0])}`
                                : "/studio";
                            })()}
                            className="flex-1 min-w-[160px] h-10 px-4 rounded-xl bg-[#181A18] hover:bg-[#8C5A3C] text-[#FAF8F5] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
                          >
                            <Shuffle className="w-4 h-4 text-[#E6B39A]" aria-hidden="true" />
                            <span>{isSingleList ? "Coba di Studio Mix & Match" : "Rakit Setelan di Studio"}</span>
                          </Link>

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
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Tersimpan</span>
                              </>
                            ) : (
                              <>
                                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Simpan Lemari</span>
                              </>
                            )}
                          </button>

                          <Link
                            href="/lookbook"
                            className="h-10 px-3.5 rounded-xl bg-white hover:bg-[#EFECE6] border border-[#181A18]/20 text-[#181A18] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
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
            <div role="status" aria-live="polite" className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#181A18] text-[#FAF8F5] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-[#E6B39A] animate-pulse" aria-hidden="true" />
              </div>
              <div className="bg-white border border-[#181A18]/10 rounded-2xl rounded-tl-sm px-4 py-3 text-xs text-[#181A18]/80 space-y-2 shadow-2xs max-w-lg w-full">
                {/* Visual 3-Stage Hybrid RAG Progress Stepper */}
                <div className="flex items-center gap-1.5 text-[10px] font-mono">
                  {[
                    { idx: 0, label: "1. Intent & Filter" },
                    { idx: 1, label: "2. RRF k=60" },
                    { idx: 2, label: "3. Budget & Grounding" },
                  ].map((st) => {
                    const done = sendingStage > st.idx;
                    const active = sendingStage === st.idx;
                    return (
                      <span
                        key={st.idx}
                        className={`px-2 py-0.5 rounded-full border transition-colors ${
                          done
                            ? "bg-[#EDF5F0] text-[#1F5E3B] border-[#1F5E3B]/25 font-semibold"
                            : active
                            ? "bg-[#141414] text-white border-[#141414] font-semibold"
                            : "bg-[#FAF9F7] text-[#8E8A84] border-black/10"
                        }`}
                      >
                        {done ? "✓ " : ""}
                        {st.label}
                      </span>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="w-3.5 h-3.5 border-2 border-[#181A18]/20 border-t-[#B85D3B] rounded-full animate-spin shrink-0" aria-hidden="true" />
                  <span>
                    {sendingStage === 0 &&
                      "Memahami gaya, gender, warna & batas budget dari prompt Anda..."}
                    {sendingStage === 1 &&
                      `Menyaring ${catalogStats.total} SKU nyata via Reciprocal Rank Fusion (256-d + BM25)...`}
                    {sendingStage >= 2 &&
                      "Mengoptimasi kombinasi Budget Knapsack, harmoni warna & verifikasi ASIN..."}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div ref={bottomAnchorRef} />
        </div>

        {/* Sticky Prompt Composer for Active Chat Mode */}
        <div className="sticky bottom-[60px] md:bottom-4 z-30 mt-auto pt-2 bg-gradient-to-t from-[#FAF8F5] via-[#FAF8F5] to-transparent">
          {composerCard}
        </div>
        </div>
      )}
    </div>
  );
}
