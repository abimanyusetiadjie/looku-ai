"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  X,
  RefreshCw,
  ShoppingBag,
  Bookmark,
  CheckCircle2,
  ArrowUpRight,
  ArrowRight,
  ArrowUp,
  ArrowLeft,
  RotateCcw,
  Shuffle,
  ShieldCheck,
  Layers,
  Scale,
  Copy,
  Check,
  Square,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
} from "lucide-react";
import Footer from "@/components/Footer";
import BrandLogoMarquee from "@/components/BrandLogoMarquee";
import ChatMarkdown from "@/components/ChatMarkdown";
import type { ChatOutfitCard, OutfitItem, OOTDRecommendation } from "@/lib/types";
import type {
  RagCatalogSku,
  RagClarifyingOption,
  RagConversationTurn,
  RagSessionContext,
  RagSkuCategory,
  RagTelemetry,
} from "@/lib/rag-types";
import { trackAffiliateClick } from "@/lib/affiliate";
import {
  getUserTasteSummary,
  recordSavedOutfitTaste,
  recordSwapTaste,
  resetUserTasteProfile,
} from "@/lib/user-taste-profile";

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

interface RagReasoningStage {
  step: number;
  title: string;
  detail: string;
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
  clarifyingOptions?: RagClarifyingOption[];
  ragTelemetry?: RagTelemetry;
  visionAnalysis?: VisionAnalysisPayload | null;
  intentGender?: "pria" | "wanita" | "hijab" | "any";
  inheritedFromMemory?: boolean;
  reasoningStages?: RagReasoningStage[];
  isStreaming?: boolean;
  sourcePrompt?: string;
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
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [expandedReasoning, setExpandedReasoning] = useState<Record<string, boolean>>({});
  const promptInputRef = useRef<HTMLTextAreaElement | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const userStoppedRef = useRef<boolean>(false);

  // Auto-resize multi-line editorial textarea like ChatGPT / Claude
  useEffect(() => {
    const el = promptInputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  }, [input, messages.length]);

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
      const compactMsgs = messages
        .filter((m) => !m.isStreaming)
        .slice(-20)
        .map((m) => ({
          ...m,
          isStreaming: false,
          userImage: m.userImage && m.userImage.length > 50_000 ? undefined : m.userImage,
        }));
      localStorage.setItem(
        CHAT_STORAGE_KEY,
        JSON.stringify({ messages: compactMsgs, sessionContext })
      );
    } catch {}
  }, [messages, sessionContext, hydratedStorage]);

  const stopStreaming = useCallback(() => {
    userStoppedRef.current = true;
    streamAbortRef.current?.abort();
  }, []);

  const handleCopyReply = useCallback(
    async (msgId: string, text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedMsgId(msgId);
        setTimeout(() => setCopiedMsgId((curr) => (curr === msgId ? null : curr)), 1800);
      } catch {
        onNotify?.({
          title: "Gagal menyalin",
          description: "Browser membatasi akses clipboard otomatis.",
          type: "info",
        });
      }
    },
    [onNotify]
  );

  const handleEditPrompt = useCallback((promptText: string) => {
    setInput(promptText);
    setTimeout(() => {
      const el = promptInputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(promptText.length, promptText.length);
      }
    }, 60);
  }, []);

  // Quick constraint pills (optional user shortcuts)
  const [genderPill, setGenderPill] = useState<"auto" | "wanita" | "pria">("auto");
  const [budgetPill, setBudgetPill] = useState<number | null>(null);
  const [filterMenuOpen, setFilterMenuOpen] = useState<boolean>(false);
  const filterMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!filterMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target as Node)) {
        setFilterMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFilterMenuOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, [filterMenuOpen]);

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

      const historyPayload: RagConversationTurn[] = messages
        .filter((m) => !m.isStreaming && !m.isError)
        .slice(-8)
        .map((m) => ({
          role: m.sender,
          text: m.text.slice(0, 620),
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

      const assistantId = `a_${Date.now() + 1}`;
      const streamingPlaceholder: AssistantMessage = {
        id: assistantId,
        sender: "assistant",
        text: "",
        isStreaming: true,
        sourcePrompt: textToSend,
        reasoningStages: [
          {
            step: 1,
            title: "Memahami niat & konteks percakapan",
            detail: "Menganalisis gaya, acara, memori sesi & batasan budget...",
          },
        ],
        timestamp: nowStr,
      };

      setMessages((prev) => [...prev, userMsg, streamingPlaceholder]);
      if (customText === undefined) setInput("");
      setAttachedImage(null);
      setAttachedName("");
      setIsSending(true);
      userStoppedRef.current = false;

      const controller = new AbortController();
      streamAbortRef.current = controller;
      const timeoutId = setTimeout(() => controller.abort(), 28000);

      const updateAssistant = (updater: (msg: AssistantMessage) => AssistantMessage) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? updater(m) : m))
        );
      };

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
            userTasteProfile: getUserTasteSummary(),
            stream: true,
          }),
        });

        const contentType = res.headers.get("content-type") || "";

        if (!res.ok) {
          const errData = contentType.includes("application/json")
            ? await res.json().catch(() => null)
            : null;
          const errText =
            errData?.reply ||
            errData?.error ||
            (res.status === 429
              ? "Permintaan terlalu cepat. Tunggu sebentar lalu coba kirim ulang."
              : "Server RAG sedang sibuk atau baru selesai deploy. Silakan klik Coba Ulang.");
          updateAssistant((m) => ({
            ...m,
            text: errText,
            isStreaming: false,
            isError: true,
            retryPrompt: textToSend,
          }));
          return;
        }

        // Branch 1: True Real-Time SSE Streaming (ChatGPT / Claude / Gemini mode)
        if (contentType.includes("text/event-stream") && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder("utf-8");
          let sseBuffer = "";
          let receivedDone = false;

          const processBlock = (rawBlock: string) => {
            const lines = rawBlock.split("\n");
            let eventName = "message";
            const dataLines: string[] = [];
            for (const line of lines) {
              if (line.startsWith("event:")) eventName = line.slice(6).trim();
              else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
            }
            if (dataLines.length === 0) return;
            let payload: any = null;
            try {
              payload = JSON.parse(dataLines.join("\n"));
            } catch {
              return;
            }

            if (eventName === "stage") {
              updateAssistant((m) => {
                const existing = m.reasoningStages || [];
                const filtered = existing.filter((s) => s.step !== payload.step);
                return {
                  ...m,
                  reasoningStages: [...filtered, payload].sort((a, b) => a.step - b.step),
                };
              });
            } else if (eventName === "card") {
              const card: ChatOutfitCard | undefined = payload.outfitMatch || undefined;
              const initialCursor: Record<string, number> = {};
              if (Array.isArray(card?.items)) {
                card.items.forEach((it) => {
                  initialCursor[it.category] = 0;
                });
              }
              updateAssistant((m) => ({
                ...m,
                outfitCard: card,
                activeItems: Array.isArray(card?.items) ? [...card.items] : undefined,
                slotCursor: initialCursor,
                visionAnalysis: payload.visionAnalysis || null,
                ragTelemetry: payload.ragTelemetry || m.ragTelemetry,
                intentGender: payload.intent?.gender || "any",
                inheritedFromMemory: Boolean(payload.intent?.inheritedFromMemory),
              }));
            } else if (eventName === "delta") {
              const chunk = typeof payload?.text === "string" ? payload.text : "";
              if (chunk) {
                updateAssistant((m) => ({
                  ...m,
                  text: (m.text || "") + chunk,
                }));
              }
            } else if (eventName === "done") {
              receivedDone = true;
              const card: ChatOutfitCard | undefined = payload.outfitMatch || undefined;
              const initialCursor: Record<string, number> = {};
              if (Array.isArray(card?.items)) {
                card.items.forEach((it) => {
                  initialCursor[it.category] = 0;
                });
              }
              if (payload.sessionContext) {
                setSessionContext(payload.sessionContext as RagSessionContext);
              }
              updateAssistant((m) => ({
                ...m,
                text:
                  payload.reply ||
                  m.text ||
                  "Berikut rekomendasi yang paling sesuai dari katalog Look.u.",
                outfitCard: card ?? m.outfitCard,
                activeItems: Array.isArray(card?.items) ? [...card.items] : m.activeItems,
                slotCursor: Array.isArray(card?.items) ? initialCursor : m.slotCursor,
                followUps: Array.isArray(payload.followUps) ? payload.followUps : [],
                clarifyingOptions: Array.isArray(payload.clarifyingOptions)
                  ? payload.clarifyingOptions
                  : [],
                ragTelemetry: payload.ragTelemetry ?? m.ragTelemetry,
                visionAnalysis: payload.visionAnalysis ?? m.visionAnalysis ?? null,
                intentGender: payload.intent?.gender || m.intentGender || "any",
                inheritedFromMemory: Boolean(payload.intent?.inheritedFromMemory),
                isStreaming: false,
                timestamp: new Date().toLocaleTimeString("id-ID", {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              }));
            } else if (eventName === "error") {
              receivedDone = true;
              updateAssistant((m) => ({
                ...m,
                text:
                  payload?.reply ||
                  "Maaf, sistem asisten fashion sedang memproses ulang. Klik Coba Ulang ya.",
                isStreaming: false,
                isError: true,
                retryPrompt: textToSend,
              }));
            }
          };

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            sseBuffer += decoder.decode(value, { stream: true });
            const blocks = sseBuffer.split("\n\n");
            sseBuffer = blocks.pop() ?? "";
            for (const blk of blocks) {
              if (blk.trim()) processBlock(blk);
            }
          }
          if (sseBuffer.trim()) processBlock(sseBuffer);

          if (!receivedDone) {
            updateAssistant((m) => ({
              ...m,
              isStreaming: false,
              text: m.text || "Sesi respons selesai.",
            }));
          }
          return;
        }

        // Branch 2: Graceful JSON fallback
        const data = contentType.includes("application/json") ? await res.json() : null;
        if (!data) {
          updateAssistant((m) => ({
            ...m,
            text: "Server RAG sedang sibuk. Silakan klik Coba Ulang.",
            isStreaming: false,
            isError: true,
            retryPrompt: textToSend,
          }));
          return;
        }

        const card: ChatOutfitCard | undefined = data.outfitMatch || undefined;
        const initialCursor: Record<string, number> = {};
        if (Array.isArray(card?.items)) {
          card.items.forEach((it) => {
            initialCursor[it.category] = 0;
          });
        }
        if (data.sessionContext) {
          setSessionContext(data.sessionContext as RagSessionContext);
        }
        updateAssistant((m) => ({
          ...m,
          text: data.reply || "Berikut rekomendasi yang paling sesuai dari katalog Look.u.",
          outfitCard: card,
          activeItems: Array.isArray(card?.items) ? [...card.items] : undefined,
          slotCursor: initialCursor,
          followUps: Array.isArray(data.followUps) ? data.followUps : [],
          clarifyingOptions: Array.isArray(data.clarifyingOptions) ? data.clarifyingOptions : [],
          ragTelemetry: data.ragTelemetry,
          visionAnalysis: data.visionAnalysis || null,
          intentGender: data.intent?.gender || "any",
          inheritedFromMemory: Boolean(data.intent?.inheritedFromMemory),
          isStreaming: false,
        }));
      } catch (err: any) {
        const isAbort = err?.name === "AbortError";
        if (isAbort && userStoppedRef.current) {
          updateAssistant((m) => ({
            ...m,
            isStreaming: false,
            text: m.text
              ? `${m.text}\n\n*(Generasi dihentikan oleh pengguna)*`
              : "Generasi dihentikan. Silakan ketik atau ubah pertanyaanmu.",
          }));
        } else {
          updateAssistant((m) => ({
            ...m,
            text: isAbort
              ? "Respon AI melebihi batas waktu koneksi. Klik Coba Ulang di bawah agar server RAG langsung merakit rekomendasi."
              : "Maaf, koneksi ke server RAG sedang terganggu. Klik Coba Ulang untuk mengirim ulang pesanmu.",
            isStreaming: false,
            isError: true,
            retryPrompt: textToSend,
          }));
        }
      } finally {
        clearTimeout(timeoutId);
        streamAbortRef.current = null;
        setIsSending(false);
      }
    },
    [input, attachedImage, isSending, genderPill, budgetPill, messages, sessionContext]
  );

  const handleRegenerate = useCallback(
    (sourcePrompt?: string) => {
      if (!sourcePrompt || isSending) return;
      const altPrompt = /\b(opsi lain|alternatif)\b/i.test(sourcePrompt)
        ? sourcePrompt
        : `${sourcePrompt} (carikan opsi alternatif lain)`;
      void sendMessage(altPrompt, null);
    },
    [isSending, sendMessage]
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

        // P3: Privacy-safe implicit feedback (learns user's color/brand taste locally on swap)
        recordSwapTaste(
          { skuId: currentItem.skuId, brand: currentItem.brand, color: currentItem.color },
          {
            skuId: alts[nextIdx].skuId,
            brand: alts[nextIdx].brand,
            color: alts[nextIdx].color,
            priceRp: parsePriceRp(alts[nextIdx].estimatedPrice),
          }
        );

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
      recordSavedOutfitTaste(
        msg.activeItems
          .filter((i) => !i.isOwnedItem)
          .map((i) => ({
            brand: i.brand,
            color: i.color,
            priceRp: parsePriceRp(i.estimatedPrice),
          }))
      );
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
  const nextHeroLook = HERO_OUTFIT_SETS[(heroLookIdx + 1) % HERO_OUTFIT_SETS.length];
  const thirdHeroLook = HERO_OUTFIT_SETS[(heroLookIdx + 2) % HERO_OUTFIT_SETS.length];
  const activeHeroTotalRp = activeHeroLook.tiles.reduce((sum, t) => sum + t.priceRp, 0);
  const activeHeroStudioUrl = `/studio?skus=${encodeURIComponent(
    activeHeroLook.tiles.map((t) => t.id).join(",")
  )}`;
  const activeFocalTile = activeHeroLook.tiles[0];
  const activePairedTiles = activeHeroLook.tiles.slice(1);

  const filterSummaryLabel =
    genderPill === "auto" && !budgetPill
      ? "Auto"
      : [
          genderPill === "auto" ? null : genderPill === "wanita" ? "Wanita" : "Pria",
          budgetPill ? `≤${budgetPill >= 1000000 ? `${budgetPill / 1000000}jt` : `${budgetPill / 1000}rb`}` : null,
        ]
          .filter(Boolean)
          .join(" · ");

  const hasExpandedComposer = Boolean(
    attachedImage || (messages.length > 0 && sessionContext) || input.includes("\n") || input.length > 58
  );

  const composerCard = (
    <div
      className={`relative w-full bg-white border border-black/[0.07] shadow-[0_8px_32px_rgba(17,17,17,0.07),0_1px_3px_rgba(17,17,17,0.04)] focus-within:border-black/[0.16] focus-within:shadow-[0_14px_40px_rgba(17,17,17,0.10)] transition-all ${
        hasExpandedComposer ? "rounded-[28px]" : "rounded-full"
      }`}
    >
      {/* Active Multi-Turn Session Memory Strip */}
      {messages.length > 0 && sessionContext && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 px-5 py-2 bg-[#FAF9F7] border-b border-black/[0.06] rounded-t-[28px] text-[11px] text-[#6B6864]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="uppercase tracking-wider text-[10px] text-[#8E8A84]">Konteks:</span>
            {sessionContext.gender && sessionContext.gender !== "any" && (
              <span className="text-[#111111] font-medium capitalize">
                {sessionContext.gender === "hijab" ? "Wanita" : sessionContext.gender}
              </span>
            )}
            {sessionContext.occasions && sessionContext.occasions.length > 0 && (
              <span className="capitalize">· {sessionContext.occasions[0].replace(/_/g, " ")}</span>
            )}
            {sessionContext.maxTotalBudgetRp && (
              <span className="tabular-nums">· ≤ {formatRp(sessionContext.maxTotalBudgetRp)}</span>
            )}
            {sessionContext.ownedItem && (
              <span className="truncate max-w-[180px]">· Punya: {sessionContext.ownedItem.name}</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setSessionContext(null);
              resetUserTasteProfile();
            }}
            className="text-[11px] text-[#8E8A84] hover:text-[#111111] underline underline-offset-2 cursor-pointer"
          >
            Reset
          </button>
        </div>
      )}

      {/* Attached Vision Photo Preview */}
      {attachedImage && (
        <div className="flex items-center gap-3 mx-4 mt-3 p-2.5 rounded-2xl bg-[#F7F6F3] border border-black/[0.06] text-left">
          <img
            src={attachedImage}
            alt="Preview unggahan"
            className="w-10 h-12 rounded-lg object-cover border border-black/[0.08] shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium text-[#111111] truncate">
              {attachedName || "Foto siap dianalisis"}
            </div>
            <div className="text-[11px] text-[#6B6864]">
              Tekan kirim untuk mencocokkan dengan {catalogStats.total.toLocaleString("id-ID")} produk
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setAttachedImage(null);
              setAttachedName("");
            }}
            aria-label="Hapus foto"
            className="w-7 h-7 rounded-full border border-black/[0.08] bg-white flex items-center justify-center text-[#6B6864] hover:text-[#111111] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Clean Floating Pill Prompt Row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isSending) {
            stopStreaming();
            return;
          }
          if (!input.trim() && !attachedImage) {
            promptInputRef.current?.focus();
            return;
          }
          void sendMessage();
        }}
        className="flex items-center gap-1 sm:gap-2 px-2 sm:px-3.5 py-2"
      >
        {/* Left '+' Upload Photo Trigger (Exact Minimal Floating Pill Icon) */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Unggah foto pakaian untuk dipadukan otomatis"
          aria-label="Unggah foto produk untuk Vision AI"
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full hover:bg-black/[0.05] text-[#4A3E36] hover:text-[#2A211C] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <Plus className="w-[18px] h-[18px] stroke-[1.75]" aria-hidden="true" />
        </button>

        {/* Center Single-Line Auto-Grow Input */}
        <textarea
          ref={promptInputRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (!isSending && (input.trim() || attachedImage)) {
                void sendMessage();
              }
            }
          }}
          placeholder="Tanya Look.u..."
          aria-label="Ketik pertanyaan fashion atau permintaan outfit ke Look.u Stylist (tekan garis miring untuk fokus)"
          className="flex-1 min-h-[36px] max-h-[140px] py-1.5 px-1 sm:px-1.5 text-[14px] sm:text-[15px] text-[#2A211C] placeholder:text-[#8E837A] bg-transparent outline-none resize-none leading-[1.45] text-left"
        />

        {/* Right Compact Mode/Filter Popover (Gender + Budget — Like 'Neon ▾') */}
        <div ref={filterMenuRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setFilterMenuOpen((v) => !v)}
            aria-expanded={filterMenuOpen}
            aria-label="Atur preferensi gender dan batas budget"
            className={`h-8 px-2 sm:px-2.5 rounded-full text-[12.5px] sm:text-[13px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
              genderPill !== "auto" || budgetPill
                ? "bg-[#EFE7DA] text-[#2A211C]"
                : "text-[#5C4E44] hover:bg-black/[0.04] hover:text-[#2A211C]"
            }`}
          >
            <span className="max-w-[90px] sm:max-w-[110px] truncate">{filterSummaryLabel}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#7A6A5E] transition-transform ${
                filterMenuOpen ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </button>

          {filterMenuOpen && (
            <div className="absolute right-0 top-full mt-2.5 w-[240px] rounded-2xl bg-[#FDFBF8] border border-[#DFD3C1] shadow-[0_18px_48px_rgba(42,33,28,0.14)] p-3.5 z-50 text-left space-y-3">
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[#7A6A5E]">Gaya / Gender</div>
                <div className="grid grid-cols-3 gap-1">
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
                      className={`py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                        genderPill === g.id
                          ? "bg-[#2A211C] text-white"
                          : "bg-[#EFE7DA]/70 text-[#5C4E44] hover:text-[#2A211C]"
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[#EFE7DA]">
                <div className="text-[11px] font-medium text-[#7A6A5E]">Batas Budget</div>
                <div className="grid grid-cols-2 gap-1">
                  {[
                    { value: null, label: "Bebas" },
                    { value: 600000, label: "≤ 600rb" },
                    { value: 1000000, label: "≤ 1jt" },
                    { value: 1500000, label: "≤ 1,5jt" },
                  ].map((opt) => (
                    <button
                      key={String(opt.value)}
                      type="button"
                      onClick={() => {
                        setBudgetPill(opt.value);
                        setFilterMenuOpen(false);
                      }}
                      className={`py-1.5 px-2 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                        budgetPill === opt.value
                          ? "bg-[#2A211C] text-white"
                          : "bg-[#EFE7DA]/70 text-[#5C4E44] hover:text-[#2A211C]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Circular Submit / Stop Action */}
        {isSending ? (
          <button
            type="button"
            onClick={stopStreaming}
            aria-label="Hentikan generasi respons"
            className="w-9 h-9 rounded-full bg-[#B8542F] hover:bg-[#2A211C] text-white inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <Square className="w-3 h-3 fill-current" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="submit"
            aria-label="Kirim pesan ke Look.u"
            className={`w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 transition-all cursor-pointer ${
              input.trim() || attachedImage
                ? "bg-[#2A211C] hover:bg-[#B8542F] text-white shadow-sm"
                : "bg-[#EFE7DA] hover:bg-[#2A211C] text-[#3D322B] hover:text-white"
            }`}
          >
            <ArrowUp className="w-4 h-4 stroke-[2]" aria-hidden="true" />
          </button>
        )}
      </form>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col w-full bg-white">
      {/* Shared Hidden File Input for Vision Mix & Match */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoUpload}
        className="hidden"
      />

      {/* ============================================================ */}
      {/* LANDING: LUMINOUS FLOATING-COLLAGE CENTERED AI STYLIST HERO  */}
      {/* ============================================================ */}
      {messages.length === 0 ? (
        <div className="flex-1 flex flex-col">
          {/* 1. AIRY CENTERED HERO WITH FLOATING CURATED FASHION COLLAGES */}
          <section className="relative w-full overflow-hidden bg-white min-h-[calc(100svh-124px)] lg:min-h-[620px] flex flex-col lg:flex-row items-center justify-center pt-4 pb-10 sm:py-14 lg:py-24">
            {/* Opsi 1: Warm Champagne-Apricot Center Aura Behind Prompt Capsule (100% Look.u Editorial Identity) */}
            <div
              aria-hidden="true"
              className="pointer-events-none hidden lg:block absolute inset-0"
              style={{
                background:
                  "radial-gradient(ellipse 46% 36% at 50% 62%, rgba(242, 198, 160, 0.54) 0%, rgba(247, 217, 189, 0.34) 42%, rgba(255, 255, 255, 0) 72%), radial-gradient(ellipse 68% 58% at 50% 56%, rgba(246, 212, 181, 0.50) 0%, rgba(250, 232, 212, 0.34) 38%, rgba(253, 244, 234, 0.16) 60%, rgba(255, 255, 255, 0) 80%)",
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none lg:hidden absolute inset-0"
              style={{
                background:
                  "radial-gradient(ellipse 96% 48% at 50% 74%, rgba(243, 200, 163, 0.60) 0%, rgba(249, 224, 199, 0.40) 42%, rgba(253, 242, 230, 0.18) 66%, rgba(255, 255, 255, 0) 84%)",
              }}
            />

            {/* CARA B: Whisper-Subtle Amazon Smile Arc + Corner Micro-Stamps (3-7% opacity, zero headline clutter) */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-0 overflow-hidden"
            >
              <svg
                viewBox="0 0 1200 320"
                fill="none"
                preserveAspectRatio="none"
                className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[108%] max-w-[1160px] h-[160px] sm:h-[220px] opacity-[0.075]"
              >
                <path
                  d="M140 120 C 420 265, 780 265, 1045 112"
                  stroke="#C77A3B"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <path
                  d="M1018 106 L 1052 109 L 1039 141"
                  stroke="#C77A3B"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              <span className="hidden sm:flex absolute top-5 left-6 lg:left-10 text-[10px] font-medium uppercase tracking-[0.28em] text-[#2A211C]/[0.06]">
                Look.u × Amazon Fashion
              </span>
              <span className="hidden sm:flex absolute bottom-5 right-6 lg:right-10 text-[10px] font-medium uppercase tracking-[0.28em] text-[#2A211C]/[0.06]">
                Look.u × Amazon Fashion
              </span>
            </div>

            {/* MOBILE & TABLET FLOATING TOP COLLAGE (Matching Mobile Reference Layout) */}
            <div
              aria-label="Koleksi inspirasi mengambang"
              className="lg:hidden relative w-full max-w-[440px] mx-auto h-[196px] sm:h-[224px] mb-5 sm:mb-7 z-20"
            >
              {/* Far-Left Peeking Card */}
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Padukan ${activeHeroLook.tiles[0].brand} ${activeHeroLook.tiles[0].name} ini jadi setelan lengkap`,
                    null
                  )
                }
                title={`Padukan ${activeHeroLook.tiles[0].brand} ${activeHeroLook.tiles[0].name}`}
                className="absolute -left-2 sm:left-0 top-6 w-[88px] sm:w-[104px] h-[112px] sm:h-[132px] rounded-[18px] bg-[#F5F2EB] border border-black/[0.05] shadow-[0_12px_28px_rgba(42,33,28,0.11)] -rotate-[8deg] active:scale-95 transition-transform p-2 flex items-center justify-center overflow-hidden z-10 cursor-pointer"
              >
                <img
                  src={activeHeroLook.tiles[0].img}
                  alt={activeHeroLook.tiles[0].name}
                  className="max-h-full max-w-full object-contain mix-blend-multiply"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/fallback-garment.svg";
                  }}
                />
              </button>

              {/* Inner-Left Lower Card */}
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Buatkan outfit dengan ${activeHeroLook.tiles[2].brand} ${activeHeroLook.tiles[2].name} ini`,
                    null
                  )
                }
                title={`Padukan ${activeHeroLook.tiles[2].brand} ${activeHeroLook.tiles[2].name}`}
                className="absolute left-[66px] sm:left-[84px] top-[58px] w-[78px] sm:w-[92px] h-[98px] sm:h-[114px] rounded-[18px] bg-[#EFECE5] border border-black/[0.05] shadow-[0_12px_28px_rgba(42,33,28,0.11)] rotate-[5deg] active:scale-95 transition-transform p-2 flex items-center justify-center overflow-hidden z-20 cursor-pointer"
              >
                <img
                  src={activeHeroLook.tiles[2].img}
                  alt={activeHeroLook.tiles[2].name}
                  className="max-h-full max-w-full object-contain mix-blend-multiply"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/fallback-garment.svg";
                  }}
                />
              </button>

              {/* Center-Top Focal Card */}
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Padukan ${nextHeroLook.tiles[0].brand} ${nextHeroLook.tiles[0].name} ini jadi setelan elegan`,
                    null
                  )
                }
                title={`Padukan ${nextHeroLook.tiles[0].brand} ${nextHeroLook.tiles[0].name}`}
                className="absolute left-1/2 -translate-x-1/2 top-1 w-[90px] sm:w-[106px] h-[114px] sm:h-[132px] rounded-[18px] bg-[#F7F4ED] border border-black/[0.05] shadow-[0_14px_32px_rgba(42,33,28,0.12)] -rotate-[3deg] active:scale-95 transition-transform p-2 flex items-center justify-center overflow-hidden z-20 cursor-pointer"
              >
                <img
                  src={nextHeroLook.tiles[0].img}
                  alt={nextHeroLook.tiles[0].name}
                  className="max-h-full max-w-full object-contain mix-blend-multiply"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/fallback-garment.svg";
                  }}
                />
              </button>

              {/* Inner-Right Lower Card */}
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Padukan ${thirdHeroLook.tiles[1].brand} ${thirdHeroLook.tiles[1].name} ini untuk gaya kasual rapi`,
                    null
                  )
                }
                title={`Padukan ${thirdHeroLook.tiles[1].brand} ${thirdHeroLook.tiles[1].name}`}
                className="absolute right-[64px] sm:right-[82px] top-[52px] w-[80px] sm:w-[94px] h-[100px] sm:h-[116px] rounded-[18px] bg-[#EFEBE3] border border-black/[0.05] shadow-[0_12px_28px_rgba(42,33,28,0.11)] rotate-[7deg] active:scale-95 transition-transform p-2 flex items-center justify-center overflow-hidden z-20 cursor-pointer"
              >
                <img
                  src={thirdHeroLook.tiles[1].img}
                  alt={thirdHeroLook.tiles[1].name}
                  className="max-h-full max-w-full object-contain mix-blend-multiply"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/fallback-garment.svg";
                  }}
                />
              </button>

              {/* Far-Right Peeking Card */}
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Carikan setelan yang cocok dipasangkan dengan ${activeHeroLook.tiles[3].brand} ${activeHeroLook.tiles[3].name}`,
                    null
                  )
                }
                title={`Padukan ${activeHeroLook.tiles[3].brand} ${activeHeroLook.tiles[3].name}`}
                className="absolute -right-2 sm:right-0 top-7 w-[86px] sm:w-[100px] h-[108px] sm:h-[126px] rounded-[18px] bg-[#F5F2EB] border border-black/[0.05] shadow-[0_12px_28px_rgba(42,33,28,0.11)] -rotate-[6deg] active:scale-95 transition-transform p-2 flex items-center justify-center overflow-hidden z-10 cursor-pointer"
              >
                <img
                  src={activeHeroLook.tiles[3].img}
                  alt={activeHeroLook.tiles[3].name}
                  className="max-h-full max-w-full object-contain mix-blend-multiply"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/fallback-garment.svg";
                  }}
                />
              </button>

              {/* Mobile Floating Tactile Swatch Pill */}
              <button
                type="button"
                onClick={() => setHeroLookIdx((i) => (i + 1) % HERO_OUTFIT_SETS.length)}
                title="Ganti palet & inspirasi outfit"
                className="absolute bottom-2 left-3 z-30 -rotate-[3deg] px-2.5 py-1.5 rounded-full bg-white border border-black/[0.06] shadow-[0_8px_18px_rgba(42,33,28,0.10)] inline-flex items-center gap-1 cursor-pointer"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-[#6B5B45] border border-black/10" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#1E2226] border border-black/10" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#D8CFC0] border border-black/10" />
                <span className="text-[10px] font-medium text-[#5C4E44] ml-0.5">
                  {activeHeroLook.code}
                </span>
              </button>

              {/* Mobile Floating Shuffle Pill */}
              <button
                type="button"
                onClick={() => setHeroLookIdx((i) => (i + 1) % HERO_OUTFIT_SETS.length)}
                title="Acak inspirasi kartu gaya"
                className="absolute bottom-2 right-3 z-30 rotate-[3deg] px-2.5 py-1 rounded-full bg-white border border-black/[0.06] shadow-[0_8px_18px_rgba(42,33,28,0.10)] inline-flex items-center gap-1 text-[10.5px] font-medium text-[#2A211C] cursor-pointer"
              >
                <Shuffle className="w-2.5 h-2.5 text-[#B8542F]" aria-hidden="true" />
                <span>Acak</span>
              </button>
            </div>

            {/* LEFT FLOATING TILTED FASHION COLLAGE (Desktop >= 1024px) */}
            <div
              aria-label="Koleksi inspirasi sebelah kiri"
              className="hidden lg:block absolute left-3 xl:left-10 2xl:left-16 top-1/2 -translate-y-1/2 w-[250px] xl:w-[296px] h-[390px] z-20"
            >
              {/* L2: Mid-Right Background Garment */}
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Padukan ${activeHeroLook.tiles[1].brand} ${activeHeroLook.tiles[1].name} ini jadi outfit harian yang rapi`,
                    null
                  )
                }
                title={`Padukan ${activeHeroLook.tiles[1].brand} ${activeHeroLook.tiles[1].name}`}
                className="group absolute top-[62px] right-0 w-[122px] xl:w-[138px] h-[156px] xl:h-[172px] rounded-[22px] bg-[#EFECE5] border border-black/[0.05] shadow-[0_14px_34px_rgba(17,17,17,0.09)] rotate-[5deg] hover:rotate-0 hover:-translate-y-1.5 hover:scale-[1.04] hover:z-30 transition-all duration-300 p-3 flex items-center justify-center overflow-hidden cursor-pointer"
              >
                <img
                  src={activeHeroLook.tiles[1].img}
                  alt={activeHeroLook.tiles[1].name}
                  className="max-h-full max-w-full object-contain mix-blend-multiply"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/fallback-garment.svg";
                  }}
                />
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 absolute inset-x-2 bottom-2 px-2 py-1 rounded-full bg-[#111111]/85 text-white text-[10px] font-medium truncate transition-opacity">
                  {activeHeroLook.tiles[1].brand}
                </span>
              </button>

              {/* L1: Top-Left Focal Hero Garment */}
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Padukan ${activeHeroLook.tiles[0].brand} ${activeHeroLook.tiles[0].name} ini jadi setelan lengkap`,
                    null
                  )
                }
                title={`Padukan ${activeHeroLook.tiles[0].brand} ${activeHeroLook.tiles[0].name}`}
                className="group absolute top-[6px] left-2 w-[144px] xl:w-[164px] h-[188px] xl:h-[210px] rounded-[24px] bg-[#F5F2EB] border border-black/[0.05] shadow-[0_20px_46px_rgba(17,17,17,0.12)] -rotate-[7deg] hover:rotate-0 hover:-translate-y-1.5 hover:scale-[1.04] hover:z-30 transition-all duration-300 p-3.5 flex items-center justify-center overflow-hidden z-20 cursor-pointer"
              >
                <img
                  src={activeHeroLook.tiles[0].img}
                  alt={activeHeroLook.tiles[0].name}
                  className="max-h-full max-w-full object-contain mix-blend-multiply"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/fallback-garment.svg";
                  }}
                />
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 absolute inset-x-2.5 bottom-2.5 px-2.5 py-1 rounded-full bg-[#111111]/85 text-white text-[10px] font-medium truncate transition-opacity">
                  {activeHeroLook.tiles[0].brand}
                </span>
              </button>

              {/* L3: Bottom-Left Paired Pants / Skirt */}
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Buatkan outfit dengan ${activeHeroLook.tiles[2].brand} ${activeHeroLook.tiles[2].name} ini`,
                    null
                  )
                }
                title={`Padukan ${activeHeroLook.tiles[2].brand} ${activeHeroLook.tiles[2].name}`}
                className="group absolute bottom-[12px] left-0 w-[132px] xl:w-[148px] h-[164px] xl:h-[182px] rounded-[22px] bg-[#F7F5F0] border border-black/[0.05] shadow-[0_14px_34px_rgba(17,17,17,0.10)] -rotate-[4deg] hover:rotate-0 hover:-translate-y-1.5 hover:scale-[1.04] hover:z-30 transition-all duration-300 p-3 flex items-center justify-center overflow-hidden z-10 cursor-pointer"
              >
                <img
                  src={activeHeroLook.tiles[2].img}
                  alt={activeHeroLook.tiles[2].name}
                  className="max-h-full max-w-full object-contain mix-blend-multiply"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/fallback-garment.svg";
                  }}
                />
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 absolute inset-x-2 bottom-2 px-2 py-1 rounded-full bg-[#111111]/85 text-white text-[10px] font-medium truncate transition-opacity">
                  {activeHeroLook.tiles[2].brand}
                </span>
              </button>

              {/* Tactile Floating Color Harmony Swatch Sticker */}
              <button
                type="button"
                onClick={() => setHeroLookIdx((i) => (i + 1) % HERO_OUTFIT_SETS.length)}
                title="Ganti palet & inspirasi outfit"
                className="absolute bottom-[4px] left-[106px] xl:left-[124px] z-30 -rotate-[3deg] hover:rotate-0 hover:-translate-y-0.5 transition-all px-3 py-2 rounded-full bg-white border border-black/[0.06] shadow-[0_10px_24px_rgba(17,17,17,0.10)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span className="w-3 h-3 rounded-full bg-[#6B5B45] border border-black/10" />
                <span className="w-3 h-3 rounded-full bg-[#1E2226] border border-black/10" />
                <span className="w-3 h-3 rounded-full bg-[#D8CFC0] border border-black/10" />
                <span className="text-[10.5px] font-medium text-[#5F5D59] ml-0.5">
                  {activeHeroLook.code}
                </span>
              </button>
            </div>

            {/* RIGHT FLOATING TILTED FASHION COLLAGE (Desktop >= 1024px) */}
            <div
              aria-label="Koleksi inspirasi sebelah kanan"
              className="hidden lg:block absolute right-3 xl:right-10 2xl:right-16 top-1/2 -translate-y-1/2 w-[250px] xl:w-[296px] h-[390px] z-20"
            >
              {/* R2: Mid-Left Background Footwear */}
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Carikan setelan yang cocok dipasangkan dengan ${activeHeroLook.tiles[3].brand} ${activeHeroLook.tiles[3].name}`,
                    null
                  )
                }
                title={`Padukan ${activeHeroLook.tiles[3].brand} ${activeHeroLook.tiles[3].name}`}
                className="group absolute top-[72px] left-0 w-[124px] xl:w-[138px] h-[152px] xl:h-[168px] rounded-[22px] bg-[#F6F4EE] border border-black/[0.05] shadow-[0_14px_32px_rgba(17,17,17,0.09)] -rotate-[6deg] hover:rotate-0 hover:-translate-y-1.5 hover:scale-[1.04] hover:z-30 transition-all duration-300 p-3 flex items-center justify-center overflow-hidden cursor-pointer"
              >
                <img
                  src={activeHeroLook.tiles[3].img}
                  alt={activeHeroLook.tiles[3].name}
                  className="max-h-full max-w-full object-contain mix-blend-multiply"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/fallback-garment.svg";
                  }}
                />
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 absolute inset-x-2 bottom-2 px-2 py-1 rounded-full bg-[#111111]/85 text-white text-[10px] font-medium truncate transition-opacity">
                  {activeHeroLook.tiles[3].brand}
                </span>
              </button>

              {/* R1: Top-Right Cross-Gender Focal Garment */}
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Padukan ${nextHeroLook.tiles[0].brand} ${nextHeroLook.tiles[0].name} ini jadi setelan elegan`,
                    null
                  )
                }
                title={`Padukan ${nextHeroLook.tiles[0].brand} ${nextHeroLook.tiles[0].name}`}
                className="group absolute top-[4px] right-2 w-[144px] xl:w-[164px] h-[186px] xl:h-[208px] rounded-[24px] bg-[#F2EFE8] border border-black/[0.05] shadow-[0_18px_42px_rgba(17,17,17,0.11)] rotate-[6deg] hover:rotate-0 hover:-translate-y-1.5 hover:scale-[1.04] hover:z-30 transition-all duration-300 p-3.5 flex items-center justify-center overflow-hidden z-10 cursor-pointer"
              >
                <img
                  src={nextHeroLook.tiles[0].img}
                  alt={nextHeroLook.tiles[0].name}
                  className="max-h-full max-w-full object-contain mix-blend-multiply"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/fallback-garment.svg";
                  }}
                />
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 absolute inset-x-2.5 bottom-2.5 px-2.5 py-1 rounded-full bg-[#111111]/85 text-white text-[10px] font-medium truncate transition-opacity">
                  {nextHeroLook.tiles[0].brand}
                </span>
              </button>

              {/* R3: Bottom-Right Foreground Garment */}
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Padukan ${thirdHeroLook.tiles[1].brand} ${thirdHeroLook.tiles[1].name} ini untuk gaya kasual rapi`,
                    null
                  )
                }
                title={`Padukan ${thirdHeroLook.tiles[1].brand} ${thirdHeroLook.tiles[1].name}`}
                className="group absolute bottom-[10px] right-0 w-[138px] xl:w-[156px] h-[172px] xl:h-[192px] rounded-[24px] bg-[#EFEBE3] border border-black/[0.05] shadow-[0_20px_44px_rgba(17,17,17,0.12)] rotate-[4deg] hover:rotate-0 hover:-translate-y-1.5 hover:scale-[1.04] hover:z-30 transition-all duration-300 p-3 flex items-center justify-center overflow-hidden z-20 cursor-pointer"
              >
                <img
                  src={thirdHeroLook.tiles[1].img}
                  alt={thirdHeroLook.tiles[1].name}
                  className="max-h-full max-w-full object-contain mix-blend-multiply"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/fallback-garment.svg";
                  }}
                />
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 absolute inset-x-2.5 bottom-2.5 px-2.5 py-1 rounded-full bg-[#111111]/85 text-white text-[10px] font-medium truncate transition-opacity">
                  {thirdHeroLook.tiles[1].brand}
                </span>
              </button>

              {/* Tactile Floating Shuffle Action Pill */}
              <button
                type="button"
                onClick={() => setHeroLookIdx((i) => (i + 1) % HERO_OUTFIT_SETS.length)}
                title="Acak inspirasi kartu gaya"
                className="absolute bottom-[28px] left-[22px] xl:left-[34px] z-30 -rotate-[6deg] hover:rotate-0 hover:-translate-y-0.5 transition-all px-3 py-1.5 rounded-full bg-white border border-black/[0.06] shadow-[0_10px_24px_rgba(17,17,17,0.10)] inline-flex items-center gap-1.5 text-[11px] font-medium text-[#111111] hover:text-[#BA5D38] cursor-pointer"
              >
                <Shuffle className="w-3 h-3 text-[#BA5D38]" aria-hidden="true" />
                <span>Acak</span>
              </button>
            </div>

            {/* AIRY CENTER COLUMN — PURE BREATHING SPACE & STRUCTURED SECTION BARS */}
            <div className="relative z-30 w-full max-w-[660px] mx-auto px-4 sm:px-6 text-center">
              <h1 className="font-sans text-[28px] sm:text-[42px] lg:text-[48px] font-normal tracking-[-0.035em] text-[#2A211C] leading-[1.12]">
                Gaya personalmu dimulai di sini
              </h1>

              <p className="mt-3 text-[13.5px] sm:text-[15.5px] font-normal text-[#5C524A] leading-[1.6] max-w-[540px] mx-auto">
                Racik OOTD impianmu dari koleksi resmi{" "}
                <span className="font-semibold text-[#2A211C] underline decoration-[#FF9900] decoration-2 underline-offset-[5px]">
                  Amazon Fashion
                </span>
                <br className="hidden sm:inline" />{" "}
                — tanya asisten gaya, unggah foto bajumu, atau susun di studio.
              </p>

              {/* Unified Warm Champagne Section Mode Switcher Bar */}
              <nav
                aria-label="Pilih fitur utama Look.u"
                className="mt-5 sm:mt-6 inline-flex items-center justify-center p-1 rounded-full bg-[#EFE7DA]/85 border border-[#DFD3C1] shadow-[0_2px_10px_rgba(42,33,28,0.05)]"
              >
                <button
                  type="button"
                  onClick={() => promptInputRef.current?.focus()}
                  className="px-3 sm:px-4 py-1.5 rounded-full bg-[#2A211C] text-[#FAF6EE] text-[11.5px] sm:text-[12.5px] font-medium shadow-xs whitespace-nowrap cursor-pointer"
                >
                  AI Stylist
                </button>
                <Link
                  href="/studio"
                  className="px-3 sm:px-4 py-1.5 rounded-full text-[11.5px] sm:text-[12.5px] font-medium text-[#5C4E44] hover:text-[#2A211C] hover:bg-white/85 whitespace-nowrap transition-all"
                >
                  Studio 4-Slot
                </Link>
                <Link
                  href="/lookbook"
                  className="px-3 sm:px-4 py-1.5 rounded-full text-[11.5px] sm:text-[12.5px] font-medium text-[#5C4E44] hover:text-[#B8542F] hover:bg-white/85 whitespace-nowrap transition-all"
                >
                  Katalog Amazon
                </Link>
              </nav>

              {/* Signature Floating White Pill Input Bar */}
              <div className="mt-4">{composerCard}</div>

              {/* Neat Structured Starter Prompts Bar (Horizontal Single-Row Scroll on Mobile) */}
              <div className="mt-4 sm:mt-5 flex sm:flex-wrap items-center sm:justify-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
                <span className="text-[11px] font-medium text-[#7A6A5E] mr-0.5 shrink-0">Coba:</span>
                {PROMPT_STARTERS.map((starter, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => void sendMessage(starter.text, null)}
                    className="shrink-0 px-3.5 py-1.5 rounded-full bg-white/95 hover:bg-[#2A211C] border border-[#DFD3C1] hover:border-[#2A211C] text-[11.5px] sm:text-[12px] font-medium text-[#3D322B] hover:text-white shadow-[0_2px_8px_rgba(42,33,28,0.04)] transition-all cursor-pointer"
                  >
                    {starter.short}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 2. COLORFUL ANIMATED AMAZON BRAND LOGO TICKER */}
          <BrandLogoMarquee />

          {/* 3. CURATED SETELAN PILIHAN (CLEAN BELOW-THE-FOLD LOOKBOOK) */}
          <section className="w-full bg-[#FAF9F7]">
            <div className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-16 sm:py-20 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-black/[0.06] pb-5">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B8542F]">
                    Setelan Pilihan Amazon · {activeHeroLook.vibe}
                  </div>
                  <h2 className="font-sans font-normal text-2xl sm:text-[32px] text-[#2A211C] tracking-[-0.03em]">
                    {activeHeroLook.title}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div
                    className="inline-flex items-center p-1 rounded-full bg-white border border-[#DFD3C1] shadow-2xs"
                    role="tablist"
                    aria-label="Pilihan setelan"
                  >
                    {HERO_OUTFIT_SETS.map((set, idx) => {
                      const active = idx === heroLookIdx % HERO_OUTFIT_SETS.length;
                      return (
                        <button
                          key={set.code}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setHeroLookIdx(idx)}
                          className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium tabular-nums transition-all cursor-pointer ${
                            active
                              ? "bg-[#B8542F] text-white shadow-xs"
                              : "text-[#6E5D52] hover:text-[#2A211C]"
                          }`}
                        >
                          Look {set.code}
                        </button>
                      );
                    })}
                  </div>

                  <Link
                    href={activeHeroStudioUrl}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2A211C] hover:bg-[#B8542F] text-white text-[12px] font-medium transition-colors"
                  >
                    <span>Buka di Studio ({formatRp(activeHeroTotalRp)})</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
                {[activeFocalTile, ...activePairedTiles].map((tile) => (
                  <Link
                    key={tile.id}
                    href={`/studio?sku=${encodeURIComponent(tile.id)}`}
                    className="group bg-white rounded-2xl border border-black/[0.06] hover:border-black/[0.16] hover:shadow-[0_10px_28px_rgba(17,17,17,0.06)] p-4 flex flex-col justify-between gap-4 transition-all"
                  >
                    <div className="aspect-[4/5] w-full rounded-xl bg-[#F5F2EC] flex items-center justify-center p-5 overflow-hidden">
                      <img
                        src={tile.img}
                        alt={tile.name}
                        loading="lazy"
                        className="max-h-full max-w-full object-contain mix-blend-multiply group-hover:scale-[1.04] transition-transform duration-500"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = "/fallback-garment.svg";
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[10.5px] uppercase tracking-[0.12em] text-[#8E8A84]">
                        <span className="truncate font-medium">{tile.brand}</span>
                        <span className="shrink-0">{tile.slot}</span>
                      </div>
                      <div className="text-[14px] font-medium text-[#111111] group-hover:text-[#BA5D38] truncate transition-colors">
                        {tile.name}
                      </div>
                      <div className="text-[13px] font-medium text-[#5F5D59] tabular-nums">
                        {formatRp(tile.priceRp)}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>

          {/* 4. "THE LOGIC BEHIND THE LOOKS" — 3 CLEAN CAPABILITY CARDS */}
          <section className="w-full bg-white border-t border-black/[0.06]">
            <div className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-16 sm:py-20 space-y-10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#BA5D38]">
                    Pengalaman Look.u
                  </div>
                  <h2 className="font-sans font-normal text-2xl sm:text-[32px] text-[#2A211C] tracking-[-0.03em]">
                    Dirancang agar memilih gaya terasa ringan
                  </h2>
                </div>
                <Link
                  href="/about"
                  className="text-[13px] font-medium text-[#111111] hover:text-[#BA5D38] inline-flex items-center gap-1 transition-colors"
                >
                  <span>Tentang Look.u</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Link
                  href="/lookbook"
                  className="group bg-[#FAF9F7] rounded-2xl border border-black/[0.05] hover:border-black/[0.14] hover:bg-white hover:shadow-[0_10px_28px_rgba(17,17,17,0.05)] p-7 flex flex-col justify-between gap-6 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[#BA5D38]">
                        01 · Katalog &amp; Perbandingan
                      </span>
                      <Scale className="w-4 h-4 text-[#111111]" />
                    </div>
                    <h3 className="font-sans font-medium text-[19px] tracking-[-0.02em] text-[#111111] group-hover:text-[#BA5D38] transition-colors">
                      Bandingkan Produk Sejenis
                    </h3>
                    <p className="text-[13.5px] text-[#5F5D59] leading-relaxed">
                      Saring koleksi resmi Amazon Fashion dari 732 merek menurut kategori spesifik lalu bandingkan 2–3 pilihan secara setara berdasarkan harga, bahan, dan ulasan pembeli.
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-black/[0.06] text-[12.5px] font-medium text-[#111111] group-hover:text-[#BA5D38]">
                    <span>Buka Lookbook</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>

                <Link
                  href="/studio"
                  className="group bg-[#FAF9F7] rounded-2xl border border-black/[0.05] hover:border-black/[0.14] hover:bg-white hover:shadow-[0_10px_28px_rgba(17,17,17,0.05)] p-7 flex flex-col justify-between gap-6 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[#BA5D38]">
                        02 · Studio 4-Slot
                      </span>
                      <Layers className="w-4 h-4 text-[#111111]" />
                    </div>
                    <h3 className="font-sans font-medium text-[19px] tracking-[-0.02em] text-[#111111] group-hover:text-[#BA5D38] transition-colors">
                      Studio Padu Padan Flat-Lay
                    </h3>
                    <p className="text-[13.5px] text-[#5F5D59] leading-relaxed">
                      Kunci pakaian favoritmu lalu biarkan asisten melengkapi sisa slot sesuai harmoni warna dan batas anggaran, simpan ke Lemari, atau ekspor kartu PNG.
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-black/[0.06] text-[12.5px] font-medium text-[#111111] group-hover:text-[#BA5D38]">
                    <span>Masuk ke Studio</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>

                <Link
                  href="/about"
                  className="group bg-[#FAF9F7] rounded-2xl border border-black/[0.05] hover:border-black/[0.14] hover:bg-white hover:shadow-[0_10px_28px_rgba(17,17,17,0.05)] p-7 flex flex-col justify-between gap-6 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[#BA5D38]">
                        03 · Kurasi Terverifikasi
                      </span>
                      <ShieldCheck className="w-4 h-4 text-[#111111]" />
                    </div>
                    <h3 className="font-sans font-medium text-[19px] tracking-[-0.02em] text-[#111111] group-hover:text-[#BA5D38] transition-colors">
                      Rekomendasi Nyata &amp; Jujur
                    </h3>
                    <p className="text-[13.5px] text-[#5F5D59] leading-relaxed">
                      Setiap rekomendasi diracik dari produk katalog nyata yang selaras warna, acara, dan batas anggaran—lengkap dengan harga asli tanpa produk fiktif.
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-black/[0.06] text-[12.5px] font-medium text-[#111111] group-hover:text-[#BA5D38]">
                    <span>Pelajari Lebih Lanjut</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>
              </div>
            </div>
          </section>

          {/* 5. CURATED COLLECTION — AMAZON FASHION PACKSHOTS PREVIEW */}
          <section className="w-full border-t border-black/[0.06] bg-[#FAF9F7]">
            <div className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-16 sm:py-20 space-y-9">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-black/[0.06] pb-5">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B8542F]">
                    Koleksi Pilihan Amazon Fashion · 732 Merek Resmi
                  </div>
                  <h2 className="font-sans font-normal text-2xl sm:text-[32px] text-[#2A211C] tracking-[-0.03em]">
                    Curated Collection
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div
                    role="tablist"
                    aria-label="Filter kategori koleksi"
                    className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-white border border-[#DFD3C1] shadow-2xs"
                  >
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
                        role="tab"
                        aria-selected={previewCat === tab.id}
                        onClick={() => setPreviewCat(tab.id)}
                        className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer ${
                          previewCat === tab.id
                            ? "bg-[#2A211C] text-white shadow-xs"
                            : "text-[#6E5D52] hover:text-[#2A211C]"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <Link
                    href={`/lookbook?category=${previewCat}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#B8542F]/35 bg-[#FFF8F5] hover:bg-[#B8542F] text-[12px] font-medium text-[#B8542F] hover:text-white transition-colors"
                  >
                    <span>Katalog Amazon</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {previewSkus.length === 0 ? (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="space-y-2.5 animate-pulse">
                      <div className="aspect-[4/5] rounded-2xl bg-[#EFECE5]" />
                      <div className="h-3 w-1/2 bg-[#EFECE5] rounded" />
                      <div className="h-3.5 w-3/4 bg-[#EFECE5] rounded" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
                  {previewSkus.slice(0, 4).map((sku) => (
                    <article
                      key={sku.id}
                      className="group bg-white rounded-2xl border border-black/[0.06] hover:border-black/[0.15] hover:shadow-[0_10px_28px_rgba(17,17,17,0.05)] p-3.5 flex flex-col justify-between space-y-3 transition-all"
                    >
                      <Link href={`/studio?sku=${encodeURIComponent(sku.id)}`} className="space-y-3">
                        <div className="relative aspect-[4/5] w-full rounded-xl bg-[#F5F2EC] overflow-hidden">
                          <img
                            src={sku.imageUrl}
                            alt={sku.name}
                            loading="lazy"
                            className="absolute inset-0 w-full h-full object-contain p-5 mix-blend-multiply group-hover:scale-[1.04] transition-transform duration-500"
                          />
                        </div>
                        <div className="space-y-1 px-0.5">
                          <div className="flex items-center justify-between gap-2 text-[10.5px] uppercase tracking-[0.1em] text-[#8E8A84]">
                            <span className="truncate font-medium">{sku.brand}</span>
                            <span className="shrink-0 text-[#5F5D59] tabular-nums">★ {sku.rating}</span>
                          </div>
                          <h3 className="font-sans text-[14px] font-medium text-[#111111] group-hover:text-[#BA5D38] line-clamp-1 transition-colors">
                            {sku.name}
                          </h3>
                          <div className="flex items-center justify-between text-[13px] text-[#111111] tabular-nums">
                            <span className="font-semibold">
                              {sku.priceUsd ? `$${sku.priceUsd.toFixed(2)}` : formatRp(sku.priceRp)}
                            </span>
                            <span className="text-[11.5px] text-[#8E8A84]">
                              {sku.soldCount.toLocaleString("id-ID")} ulasan
                            </span>
                          </div>
                        </div>
                      </Link>

                      <div className="flex items-center justify-between px-0.5 pt-2.5 border-t border-black/[0.06] text-[12px]">
                        <Link
                          href={`/studio?sku=${encodeURIComponent(sku.id)}`}
                          className="font-medium text-[#111111] hover:text-[#BA5D38] transition-colors"
                        >
                          Pasang di Studio →
                        </Link>
                        {sku.productUrl && (
                          <a
                            href={sku.productUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#8E8A84] hover:text-[#111111] inline-flex items-center gap-0.5 transition-colors"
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

          {/* 6. "ELEVATE YOUR EVERYDAY." — AIRY MODERN CTA BANNER */}
          <section className="w-full bg-white border-t border-black/[0.06] text-[#111111]">
            <div className="max-w-2xl mx-auto px-6 sm:px-8 py-20 sm:py-24 text-center space-y-5">
              <h2 className="font-sans text-3xl sm:text-[40px] font-normal tracking-[-0.035em] text-[#2A211C]">
                Temukan setelan terbaikmu hari ini
              </h2>
              <p className="text-[15px] text-[#5C524A] max-w-lg mx-auto leading-relaxed">
                Padukan gaya harianmu dari koleksi terkurasi Amazon Fashion—selaras warna, proporsi rapi, dan pas dengan anggaranmu.
              </p>
              <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  href="/studio"
                  className="w-full sm:w-auto px-7 py-3 rounded-full bg-[#2A211C] hover:bg-[#B8542F] text-white text-[13px] font-medium transition-colors text-center"
                >
                  Buka Studio 4-Slot
                </Link>
                <Link
                  href="/lookbook"
                  className="w-full sm:w-auto px-7 py-3 rounded-full border border-[#DFD3C1] text-[#2A211C] hover:bg-[#EFE7DA]/50 text-[13px] font-medium transition-colors text-center"
                >
                  Katalog Amazon
                </Link>
              </div>
            </div>
          </section>

          <Footer />
        </div>
      ) : (
        /* ============================================================ */
        /* ACTIVE CONVERSATION THREAD — CLAUDE / CHATGPT EDITORIAL UX   */
        /* ============================================================ */
        <div className="flex-1 flex flex-col w-full max-w-3xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-24 md:pb-10">
          <div className="flex-1 flex flex-col gap-6 pb-8">
            {/* Top Thread Utility Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/[0.06]">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="w-7 h-7 rounded-full bg-[#111111] text-white font-sans font-semibold text-[12px] tracking-tight flex items-center justify-center shrink-0"
                >
                  L.
                </span>
                <div>
                  <span className="font-sans text-[15px] font-semibold tracking-tight text-[#111111]">
                    Look.u Stylist
                  </span>
                  <span className="hidden sm:inline text-[12px] text-[#8E8A84] ml-2">
                    · Asisten Gaya Pribadi
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    stopStreaming();
                    setMessages([]);
                    setSessionContext(null);
                    setExpandedReasoning({});
                  }}
                  className="text-[12px] font-medium text-[#111111] hover:bg-[#F5F4F1] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-black/[0.08] transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Obrolan Baru</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopStreaming();
                    setMessages([]);
                    setSessionContext(null);
                  }}
                  className="text-[12px] font-medium text-[#5F5D59] hover:text-[#111111] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F5F4F1] hover:bg-[#EAE8E2] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Beranda</span>
                </button>
              </div>
            </div>

            {messages.map((msg, msgIdx) => {
              if (msg.sender === "user") {
                return (
                  <div key={msg.id} className="group flex justify-end">
                    <div className="flex flex-col items-end gap-1.5 max-w-[88%] sm:max-w-[78%]">
                      <div className="bg-[#111111] text-white rounded-2xl rounded-tr-sm px-4 py-3 space-y-2">
                        {msg.userImage && (
                          <div className="w-40 aspect-[4/5] overflow-hidden border border-white/15 bg-black/20">
                            <img
                              src={msg.userImage}
                              alt="Foto unggahan pengguna"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <p className="text-[13.5px] sm:text-sm leading-relaxed whitespace-pre-wrap">
                          {msg.text}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 px-0.5 text-[10.5px] font-mono text-[#968E84]">
                        <span>{msg.timestamp}</span>
                        {!isSending && (
                          <button
                            type="button"
                            onClick={() => handleEditPrompt(msg.text)}
                            title="Sunting & kirim ulang prompt ini"
                            className="inline-flex items-center gap-1 text-[#8A7A68] hover:text-[#181A18] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              }

              // Assistant Turn (Claude / ChatGPT Editorial Style + Collapsible RAG Reasoning + Grounded Card)
              const activeItems = msg.activeItems || msg.outfitCard?.items || [];
              const isSingleList = msg.outfitCard?.displayMode === "single_item_list";
              const liveTotalRp = isSingleList
                ? activeItems.reduce((min, it) => {
                    const p = parsePriceRp(it.estimatedPrice);
                    return p > 0 && p < min ? p : min;
                  }, Infinity)
                : activeItems.reduce((sum, it) => sum + parsePriceRp(it.estimatedPrice), 0);
              const displayPriceRp = Number.isFinite(liveTotalRp) ? liveTotalRp : 0;
              const tel = msg.ragTelemetry;
              const isLatestAssistant = msgIdx === messages.length - 1;
              const stages = msg.reasoningStages || [];
              const showReasoningOpen = Boolean(msg.isStreaming || expandedReasoning[msg.id]);
              const isAdvisory = tel?.domainGuardClass === "fashion_advisory";

              return (
                <div key={msg.id} className="flex items-start gap-3 max-w-full">
                  <div
                    aria-hidden="true"
                    className={`w-8 h-8 rounded-full bg-[#111111] text-white font-sans font-semibold text-[12px] tracking-tight flex items-center justify-center shrink-0 mt-0.5 ${
                      msg.isStreaming ? "animate-pulse" : ""
                    }`}
                  >
                    L.
                  </div>

                  <div className="flex-1 min-w-0 space-y-3.5">
                    {/* Collapsible Calm Editorial Verification & Reasoning Drawer */}
                    {(stages.length > 0 || tel) && (
                      <div className="rounded-2xl overflow-hidden border border-black/[0.06] bg-[#FAF9F7]">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedReasoning((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }))
                          }
                          aria-expanded={showReasoningOpen}
                          className="w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#F3EEE5] transition-colors cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[#5E5850]">
                            {msg.isStreaming ? (
                              <>
                                <span className="w-3 h-3 border-2 border-[#181A18]/20 border-t-[#BA5D38] rounded-full animate-spin shrink-0" />
                                <span className="font-medium text-[#181A18]">
                                  {stages[stages.length - 1]?.title || "Menyusun rekomendasi..."}
                                </span>
                              </>
                            ) : isAdvisory ? (
                              <>
                                <ShieldCheck className="w-3.5 h-3.5 text-[#445C42] shrink-0" />
                                <span className="font-medium text-[#181A18]">
                                  Konsultasi Gaya
                                </span>
                                <span className="text-[#8A7A68]">
                                  ·{" "}
                                  {(tel?.groundedSkuIds || []).length > 0
                                    ? `Merujuk ${tel!.groundedSkuIds.length} produk sesi ini`
                                    : "Tips & Perawatan"}
                                </span>
                              </>
                            ) : tel ? (
                              <>
                                <ShieldCheck className="w-3.5 h-3.5 text-[#445C42] shrink-0" />
                                <span className="font-medium text-[#181A18]">
                                  Terverifikasi · {(tel.groundedSkuIds || []).length} produk nyata
                                </span>
                                <span className="text-[#8A7A68]">
                                  · {tel.budgetConstraintSatisfied ? "Sesuai budget" : "Opsi termurah katalog"}
                                </span>
                              </>
                            ) : (
                              <span className="font-medium text-[#181A18]">
                                Detail Pencarian
                              </span>
                            )}
                          </div>
                          {showReasoningOpen ? (
                            <ChevronUp className="w-3.5 h-3.5 text-[#8A7A68] shrink-0" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-[#8A7A68] shrink-0" />
                          )}
                        </button>

                        {showReasoningOpen && (
                          <div className="px-3.5 py-2.5 border-t border-[#E8DFD1] space-y-2 text-[11px] text-[#5E5850]">
                            {stages.map((st) => (
                              <div key={st.step} className="flex items-start gap-2.5">
                                <span className="text-[#BA5D38] font-semibold tabular-nums shrink-0">0{st.step}</span>
                                <div className="min-w-0">
                                  <div className="font-medium text-[#181A18]">{st.title}</div>
                                  <div className="text-[11px] text-[#7A7267]">{st.detail}</div>
                                </div>
                              </div>
                            ))}

                            {tel && !isAdvisory && (
                              <div className="pt-2 border-t border-[#EAE2D6] flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-[#66635E] tabular-nums">
                                <span>
                                  {tel.embeddingUsed ? "Hybrid RRF 256-d + BM25" : "BM25 Hybrid"} ({tel.retrievalLatencyMs ?? 0} ms)
                                </span>
                                <span>·</span>
                                <span>
                                  Kandidat {tel.filteredPoolSize ?? 0}/{tel.catalogSize ?? 1000} SKU
                                </span>
                                {typeof tel.coherenceScore === "number" && tel.coherenceScore > 0 && (
                                  <>
                                    <span>·</span>
                                    <span>Harmoni {tel.coherenceScore}%</span>
                                  </>
                                )}
                                {tel.proseFactualityVerified && (
                                  <>
                                    <span>·</span>
                                    <span className="text-[#1F5E3B] font-medium">Harga &amp; Fakta Sinkron</span>
                                  </>
                                )}
                                {msg.inheritedFromMemory && (
                                  <>
                                    <span>·</span>
                                    <span className="text-[#BA5D38] font-medium">Konteks Multi-Turn</span>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Vision AI Detection Banner */}
                    {msg.visionAnalysis && (
                      <div className="p-3 bg-[#F4F0E8] border border-[#E4DCD0] text-[12px] flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold uppercase text-[#BA5D38] text-[10.5px] tracking-wider">
                          Vision AI:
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

                    {/* Rich Editorial Markdown Assistant Prose (Live Streaming!) */}
                    <div className="bg-white border border-[#E5DDD0] px-5 py-4 space-y-2.5">
                      {msg.text ? (
                        <ChatMarkdown content={msg.text} isStreaming={Boolean(msg.isStreaming)} />
                      ) : msg.isStreaming ? (
                        <div className="flex items-center gap-2 text-xs text-[#8A7A68] py-1">
                          <span className="w-2 h-2 rounded-full bg-[#BA5D38] animate-pulse" />
                          <span>Menulis rekomendasi gaya personal untukmu...</span>
                        </div>
                      ) : null}

                      {msg.isError && msg.retryPrompt && (
                        <div className="pt-1.5">
                          <button
                            type="button"
                            onClick={() => void sendMessage(msg.retryPrompt, null)}
                            className="px-4 py-2 bg-[#181A18] hover:bg-[#BA5D38] text-white text-[11px] font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Coba Kirim Ulang</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* INTERACTIVE GROUNDED OUTFIT CARD (Luxury Editorial Style) */}
                    {msg.outfitCard && activeItems.length > 0 && (
                      <div className="bg-white border border-[#DED5C6] overflow-hidden">
                        {/* Card Header */}
                        <div className="px-5 py-3.5 bg-[#FAF8F4] border-b border-[#E5DDD0] flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#BA5D38]">
                              {isSingleList ? "Pilihan Terkurasi" : "Rekomendasi Setelan"}
                            </div>
                            <h3 className="font-serif font-normal text-[18px] sm:text-[20px] text-[#181A18] leading-snug mt-0.5">
                              {msg.outfitCard.title}
                            </h3>
                          </div>
                          <div className="text-right">
                            <div className="text-[10px] uppercase tracking-[0.12em] text-[#8A7A68]">
                              {isSingleList ? "Harga Mulai" : "Total Belanja Aktif"}
                            </div>
                            <div className="text-base font-semibold text-[#181A18] tabular-nums">
                              {formatRp(displayPriceRp)}
                            </div>
                          </div>
                        </div>

                        {/* Interactive Slot List */}
                        <div className="divide-y divide-[#ECE5D9]">
                          {activeItems.map((item, idx) => {
                            const alts = msg.outfitCard?.slotAlternatives?.[item.category] || [];
                            const canSwap = !item.isOwnedItem && alts.length > 1;
                            const altPos =
                              alts.findIndex((a) => a.skuId && a.skuId === item.skuId) + 1 || 1;

                            return (
                              <div
                                key={`${item.category}_${idx}`}
                                className="p-3.5 sm:px-5 flex items-center gap-3.5 hover:bg-[#FAF8F4]/70 transition-colors"
                              >
                                {/* Zero-Overlay Packshot Thumbnail blended on warm parchment */}
                                <div className="w-16 h-[74px] bg-[#F4F0E8] border border-[#E6DFD3] overflow-hidden shrink-0 flex items-center justify-center p-1.5">
                                  <img
                                    src={item.imageUrl || "/fallback-garment.svg"}
                                    alt={item.name}
                                    loading="lazy"
                                    decoding="async"
                                    className="max-w-full max-h-full object-contain mix-blend-multiply"
                                    onError={(e) => {
                                      e.currentTarget.onerror = null;
                                      e.currentTarget.src = "/fallback-garment.svg";
                                    }}
                                  />
                                </div>

                                {/* SKU Details — Calm Inline Editorial Metadata (Zero Badge Clutter) */}
                                <div className="flex-1 min-w-0 space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-[0.14em]">
                                    <span className="font-semibold text-[#BA5D38]">
                                      {CATEGORY_LABELS[item.category] || item.category}
                                    </span>
                                    {item.brand && (
                                      <>
                                        <span className="text-[#CFC6B8]">·</span>
                                        <span className="font-semibold text-[#5E5850]">
                                          {item.brand}
                                        </span>
                                      </>
                                    )}
                                    {item.isOwnedItem && (
                                      <>
                                        <span className="text-[#CFC6B8]">·</span>
                                        <span className="font-semibold text-[#445C42]">
                                          Milik Pribadi
                                        </span>
                                      </>
                                    )}
                                  </div>

                                  <div className="font-serif text-[14.5px] sm:text-[15.5px] font-normal text-[#181A18] line-clamp-1">
                                    {item.name}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[#7A7267]">
                                    <span className="inline-flex items-center gap-1.5">
                                      {item.color !== "Sesuai Foto Produk" &&
                                        item.color !== "Sesuai Item Kamu" && (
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

                                {/* Price + Swap + Studio + Amazon */}
                                <div className="flex flex-col items-end gap-1.5 shrink-0">
                                  <span className="text-xs font-semibold text-[#181A18] tabular-nums">
                                    {item.estimatedPrice}
                                  </span>

                                  <div className="flex items-center gap-1.5">
                                    {canSwap && (
                                      <button
                                        type="button"
                                        onClick={() => handleSwapSlot(msg.id, idx, item.category)}
                                        title="Tukar ke alternatif produk lain"
                                        className="px-2 py-1 bg-[#F4F0E8] hover:bg-[#181A18] hover:text-white text-[#181A18] border border-[#E4DCD0] text-[10.5px] font-medium tabular-nums inline-flex items-center gap-1 transition-colors cursor-pointer"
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
                                        className="px-2 py-1 bg-white hover:bg-[#181A18] text-[#181A18] hover:text-white border border-[#DED5C6] text-[10px] font-semibold uppercase tracking-wider inline-flex items-center transition-colors"
                                      >
                                        <span>Studio</span>
                                      </Link>
                                    )}

                                    {!item.isOwnedItem &&
                                      item.brandUrl &&
                                      !item.brandUrl.includes("shopee.co.id") && (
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
                                          className="px-2 py-1 bg-[#181A18] hover:bg-[#BA5D38] text-white text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-0.5 transition-colors"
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

                        {/* Action Bar: Studio + Save Wardrobe + Catalog */}
                        <div className="p-3.5 sm:px-5 bg-[#FAF8F4] border-t border-[#E5DDD0] flex flex-wrap items-center gap-2">
                          <Link
                            href={(() => {
                              const ids = activeItems
                                .filter((i) => !i.isOwnedItem && Boolean(i.skuId))
                                .map((i) => i.skuId as string);
                              if (!isSingleList && ids.length > 1) {
                                const g =
                                  msg.intentGender === "pria"
                                    ? "&gender=pria"
                                    : msg.intentGender === "hijab"
                                    ? "&gender=hijab"
                                    : "";
                                return `/studio?skus=${encodeURIComponent(ids.join(","))}${g}`;
                              }
                              return ids[0]
                                ? `/studio?sku=${encodeURIComponent(ids[0])}`
                                : "/studio";
                            })()}
                            className="flex-1 min-w-[160px] h-10 px-4 bg-[#181A18] hover:bg-[#BA5D38] text-white text-[11px] font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 transition-colors"
                          >
                            <Shuffle className="w-3.5 h-3.5 text-[#D99B78]" aria-hidden="true" />
                            <span>
                              {isSingleList ? "Coba di Studio Mix & Match" : "Rakit Setelan di Studio"}
                            </span>
                          </Link>

                          <button
                            type="button"
                            onClick={() => handleSaveOutfit(msg)}
                            className={`h-10 px-4 border text-[11px] font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                              msg.saved
                                ? "bg-[#EDF5F0] border-[#1F5E3B]/30 text-[#1F5E3B]"
                                : "bg-white hover:bg-[#F4F0E8] border-[#DED5C6] text-[#181A18]"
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
                            className="h-10 px-4 bg-white hover:bg-[#F4F0E8] border border-[#DED5C6] text-[#181A18] text-[11px] font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 transition-colors"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                            <span className="hidden sm:inline">Katalog {catalogStats.total}</span>
                            <span className="sm:hidden">Katalog</span>
                          </Link>
                        </div>
                      </div>
                    )}

                    {/* ChatGPT / Claude-Style Message Action Row (Copy + Regenerate + Timestamp) */}
                    {!msg.isStreaming && msg.text && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-[#8A7A68]">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => void handleCopyReply(msg.id, msg.text)}
                            className="inline-flex items-center gap-1.5 hover:text-[#181A18] transition-colors cursor-pointer"
                          >
                            {copiedMsgId === msg.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#1F5E3B]" />
                                <span className="text-[#1F5E3B] font-medium">Tersalin</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Salin</span>
                              </>
                            )}
                          </button>

                          {isLatestAssistant && msg.sourcePrompt && !msg.isError && (
                            <button
                              type="button"
                              onClick={() => handleRegenerate(msg.sourcePrompt)}
                              disabled={isSending}
                              className="inline-flex items-center gap-1.5 hover:text-[#181A18] disabled:opacity-40 transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Racik Ulang</span>
                            </button>
                          )}
                        </div>
                        <span className="font-mono text-[10px] text-[#9A9186]">{msg.timestamp}</span>
                      </div>
                    )}

                    {/* P6: Smart Interactive Clarifier Chips (for broad/underspecified queries like "rekomen baju merah") */}
                    {!msg.isStreaming &&
                      isLatestAssistant &&
                      msg.clarifyingOptions &&
                      msg.clarifyingOptions.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span className="text-[10.5px] font-medium uppercase tracking-[0.1em] text-[#8A7A68] mr-1">
                            Persempit cepat:
                          </span>
                          {msg.clarifyingOptions.map((opt, idx) => (
                            <button
                              key={`${opt.dimension}_${idx}`}
                              type="button"
                              onClick={() => void sendMessage(opt.prompt, null)}
                              className="px-3 py-1 rounded-full bg-[#FBF4EC] hover:bg-[#B8542F] text-[#863E21] hover:text-white border border-[#E7CFC0] hover:border-[#B8542F] text-[11.5px] font-medium transition-colors cursor-pointer"
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      )}

                    {/* Contextual Follow-Up Suggestion Chips */}
                    {!msg.isStreaming && msg.followUps && msg.followUps.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        {msg.followUps.map((fu, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => void sendMessage(fu, null)}
                            className="px-3.5 py-1.5 bg-white hover:bg-[#181A18] hover:text-white border border-[#E4DCD0] hover:border-[#181A18] text-[11.5px] text-[#4A453E] transition-colors cursor-pointer"
                          >
                            {fu}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            <div ref={bottomAnchorRef} />
          </div>

          {/* Sticky Prompt Composer for Active Chat Mode (flush bottom mask like ChatGPT / Claude) */}
          <div className="sticky bottom-[56px] md:bottom-0 z-30 mt-auto pt-3 pb-4 bg-[#FAF9F7] shadow-[0_-14px_24px_#FAF9F7]">
            {composerCard}
          </div>
        </div>
      )}
    </div>
  );
}
