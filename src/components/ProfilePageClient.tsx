"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Bookmark,
  Search,
  Trash2,
  Share2,
  Scale,
  Download,
  Upload,
  ArrowUpRight,
  Layers,
  TrendingUp,
  Edit3,
  Check,
  X,
  Package,
  Settings,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Toast, { ToastMessage } from "@/components/Toast";
import type { OOTDRecommendation, OutfitItem } from "@/lib/types";

const StoryShareModal = dynamic(() => import("@/components/StoryShareModal"), { ssr: false });
const OutfitCompareModal = dynamic(() => import("@/components/OutfitCompareModal"), { ssr: false });

const STORAGE_KEY = "looku_saved_outfits";

function readSaved(): OOTDRecommendation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parsePriceRp(priceStr?: string): number {
  if (!priceStr) return 0;
  const m = priceStr.match(/\d[\d.]*/);
  if (!m) return 0;
  const n = parseInt(m[0].replace(/\./g, ""), 10);
  return Number.isFinite(n) ? n : 0;
}

function formatRp(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
}

type ProfileTab = "bundles" | "items" | "settings";

function ProfileContent() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ProfileTab>("bundles");
  const [savedOutfits, setSavedOutfits] = useState<OOTDRecommendation[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [storyOutfit, setStoryOutfit] = useState<OOTDRecommendation | null>(null);
  const [isCompareOpen, setIsCompareOpen] = useState(false);

  // Notes editor
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNotes, setEditNotes] = useState("");

  const addToast = (t: Omit<ToastMessage, "id">) =>
    setToasts((prev) => [...prev, { ...t, id: Math.random().toString(36).slice(2, 9) }]);

  useEffect(() => {
    const sync = () => setSavedOutfits(readSaved());
    sync();
    window.addEventListener("looku_saved_updated", sync);
    window.addEventListener("looku_saved_outfits_updated", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("looku_saved_updated", sync);
      window.removeEventListener("looku_saved_outfits_updated", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const persistOutfits = (next: OOTDRecommendation[]) => {
    setSavedOutfits(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event("looku_saved_updated"));
      window.dispatchEvent(new Event("looku_saved_outfits_updated"));
    } catch {}
  };

  const uniqueItems = useMemo(() => {
    const map = new Map<string, OutfitItem>();
    for (const o of savedOutfits) {
      for (const item of o.items ?? []) {
        const key = item.skuId || `${item.brand || ""}|${item.name}`;
        if (!map.has(key)) map.set(key, item);
      }
    }
    return Array.from(map.values());
  }, [savedOutfits]);

  const totalPortfolioRp = useMemo(
    () => uniqueItems.reduce((sum, item) => sum + parsePriceRp(item.estimatedPrice), 0),
    [uniqueItems]
  );

  const filteredOutfits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return savedOutfits;
    return savedOutfits.filter(
      (o) =>
        (o.title || "").toLowerCase().includes(q) ||
        (o.overallVibe || "").toLowerCase().includes(q) ||
        (o.whyItWorks || "").toLowerCase().includes(q) ||
        (o.items ?? []).some(
          (i) =>
            (i.name || "").toLowerCase().includes(q) ||
            (i.brand || "").toLowerCase().includes(q) ||
            (i.skuId || "").toLowerCase().includes(q)
        )
    );
  }, [savedOutfits, searchQuery]);

  const handleDeleteOutfit = (id: string) => {
    const next = savedOutfits.filter((o) => o.id !== id);
    persistOutfits(next);
    addToast({ title: "Paket dihapus dari shortlist", type: "info" });
  };

  const handleSaveNotes = (id: string) => {
    const next = savedOutfits.map((o) =>
      o.id === id ? { ...o, whyItWorks: editNotes.trim() || o.whyItWorks } : o
    );
    persistOutfits(next);
    setEditingId(null);
    addToast({ title: "Catatan merchandising diperbarui", type: "success" });
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      source: "look.u B2B Shortlist Workspace",
      count: savedOutfits.length,
      bundles: savedOutfits,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `looku-b2b-shortlist-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addToast({ title: "Shortlist JSON berhasil diunduh", type: "success" });
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const incoming: OOTDRecommendation[] = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.bundles)
          ? parsed.bundles
          : [];
        if (incoming.length === 0) {
          addToast({ title: "Format JSON kosong atau tidak valid", type: "info" });
          return;
        }
        const existingIds = new Set(savedOutfits.map((o) => o.id));
        const merged = [...incoming.filter((i) => !existingIds.has(i.id)), ...savedOutfits];
        persistOutfits(merged);
        addToast({
          title: "Impor shortlist berhasil",
          description: `${incoming.length} paket dimuat ke workspace lokal.`,
          type: "success",
        });
      } catch {
        addToast({ title: "Gagal membaca berkas JSON", type: "info" });
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F7] text-[#141414]">
      <Navbar />

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-8 sm:py-10 space-y-8">
        {/* Header & B2B Shortlist KPI Strip */}
        <header className="space-y-6 pb-6 border-b border-black/[0.08]">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#66635E]">
                Workspace Penyimpanan Lokal · Sinkron Studio &amp; Hybrid RAG
              </div>
              <h1 className="font-semibold tracking-[-0.025em] text-3xl sm:text-4xl text-[#141414]">
                Shortlist &amp; Koleksi Bundling B2B
              </h1>
              <p className="text-xs sm:text-sm text-[#66635E] max-w-2xl">
                Kelola paket bundling 4-slot dan rekomendasi Hybrid RAG yang Anda simpan, bandingkan
                kombinasi secara berdampingan, atau ekspor cadangan JSON untuk tim merchandising.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {savedOutfits.length >= 2 && (
                <button
                  type="button"
                  onClick={() => setIsCompareOpen(true)}
                  className="h-9 px-3.5 rounded-lg border border-black/15 bg-white hover:border-[#141414] text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>Bandingkan Paket</span>
                </button>
              )}
              <button
                type="button"
                disabled={savedOutfits.length === 0}
                onClick={handleExportJson}
                className="h-9 px-3.5 rounded-lg border border-black/15 bg-white hover:border-[#141414] disabled:opacity-40 text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Ekspor JSON</span>
              </button>
              <Link
                href="/studio"
                className="h-9 px-4 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Buat Bundling Baru</span>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-white border border-black/[0.08] p-4">
              <div className="text-xs text-[#66635E]">Paket Bundling Tersimpan</div>
              <div className="font-mono font-semibold text-2xl text-[#141414] tabular-nums mt-1">
                {savedOutfits.length}
              </div>
              <div className="text-[11px] text-[#8E8A84] mt-0.5">
                Tersimpan otomatis dari Studio &amp; Hybrid RAG
              </div>
            </div>
            <div className="rounded-xl bg-white border border-black/[0.08] p-4">
              <div className="text-xs text-[#66635E]">Total SKU Unik dalam Shortlist</div>
              <div className="font-mono font-semibold text-2xl text-[#1F5E3B] tabular-nums mt-1">
                {uniqueItems.length}
              </div>
              <div className="text-[11px] text-[#8E8A84] mt-0.5">
                Siap diuji pada Simulator Permintaan ML
              </div>
            </div>
            <div className="rounded-xl bg-white border border-black/[0.08] p-4">
              <div className="text-xs text-[#66635E]">Estimasi Nilai Portofolio Unik</div>
              <div className="font-mono font-semibold text-2xl text-[#141414] tabular-nums mt-1">
                ${(totalPortfolioRp / 16000).toFixed(2)}
              </div>
              <div className="text-[11px] font-mono text-[#8E8A84] tabular-nums mt-0.5">
                ≈ {formatRp(totalPortfolioRp)}
              </div>
            </div>
          </div>
        </header>

        {/* Clean Underline Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-black/[0.08] pb-3">
          <div className="flex items-center gap-6">
            {(
              [
                { id: "bundles", label: `Paket Tersimpan (${savedOutfits.length})`, icon: Bookmark },
                { id: "items", label: `Daftar SKU Unik (${uniqueItems.length})`, icon: Package },
                { id: "settings", label: "Cadangan & Reset", icon: Settings },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 pb-2 -mb-[13px] text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                    active
                      ? "border-[#141414] text-[#141414] font-semibold"
                      : "border-transparent text-[#66635E] hover:text-[#141414]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeTab === "bundles" && savedOutfits.length > 0 && (
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#8E8A84] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari paket, brand, SKU..."
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-white border border-black/12 focus:border-[#141414] text-xs outline-none"
              />
            </div>
          )}
        </div>

        {/* TAB 1: SAVED BUNDLES */}
        {activeTab === "bundles" && (
          <>
            {filteredOutfits.length === 0 ? (
              <div className="rounded-2xl bg-white border border-black/[0.08] p-12 text-center space-y-4">
                <div className="w-11 h-11 rounded-xl bg-[#FAF9F7] border border-black/[0.08] flex items-center justify-center mx-auto text-[#66635E]">
                  <Bookmark className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-semibold text-lg text-[#141414]">
                    {savedOutfits.length === 0
                      ? "Belum ada paket bundling tersimpan"
                      : "Tidak ada paket yang cocok dengan pencarian"}
                  </h2>
                  <p className="text-xs text-[#66635E] max-w-md mx-auto">
                    Susun paket 4-slot di Studio Bundling atau simpan hasil rekomendasi dari Asisten
                    Hybrid RAG untuk muncul di workspace ini.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <Link
                    href="/studio"
                    className="h-9 px-4 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Buka Studio Bundling</span>
                  </Link>
                  <Link
                    href="/lookbook"
                    className="h-9 px-4 rounded-lg border border-black/15 bg-white hover:border-[#141414] text-xs font-medium text-[#141414] inline-flex items-center gap-1.5"
                  >
                    <span>Jelajahi 1.000 SKU</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {filteredOutfits.map((outfit) => {
                  const bundleTotalRp = (outfit.items ?? []).reduce(
                    (s, i) => s + parsePriceRp(i.estimatedPrice),
                    0
                  );
                  const skuIds = (outfit.items ?? []).map((i) => i.skuId).filter(Boolean) as string[];
                  const simHref =
                    skuIds.length >= 2
                      ? `/analytics?skuA=${encodeURIComponent(skuIds[0])}&skuB=${encodeURIComponent(skuIds[1])}`
                      : skuIds.length === 1
                      ? `/analytics?skuA=${encodeURIComponent(skuIds[0])}`
                      : "/analytics";

                  return (
                    <article
                      key={outfit.id}
                      className="rounded-2xl bg-white border border-black/[0.08] p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-4">
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[11px] font-medium text-[#8E8A84]">
                              {outfit.overallVibe || "Bundling 4-Slot"} · {(outfit.items ?? []).length} SKU
                            </div>
                            <h2 className="font-semibold text-base text-[#141414] leading-snug mt-0.5">
                              {outfit.title}
                            </h2>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono font-semibold text-sm text-[#141414] tabular-nums">
                              ${(bundleTotalRp / 16000).toFixed(2)}
                            </div>
                            <div className="font-mono text-[11px] text-[#8E8A84] tabular-nums">
                              {formatRp(bundleTotalRp)}
                            </div>
                          </div>
                        </div>

                        {/* Packshot Strip (Zero Overlay) */}
                        <div className="grid grid-cols-4 gap-2">
                          {(outfit.items ?? []).slice(0, 4).map((item, idx) => (
                            <div key={idx} className="space-y-1">
                              <div className="aspect-[4/5] rounded-lg bg-[#FAF9F7] border border-black/[0.06] overflow-hidden p-1.5 flex items-center justify-center">
                                <img
                                  src={item.imageUrl || "/fallback-garment.svg"}
                                  alt={item.name}
                                  loading="lazy"
                                  className="w-full h-full object-contain"
                                />
                              </div>
                              <div className="text-[10px] text-[#66635E] truncate">{item.brand || item.category}</div>
                            </div>
                          ))}
                        </div>

                        {/* Merchandising Notes */}
                        {editingId === outfit.id ? (
                          <div className="space-y-2">
                            <textarea
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value)}
                              rows={2}
                              className="w-full p-2.5 rounded-lg border border-black/15 text-xs outline-none focus:border-[#141414]"
                              placeholder="Tulis catatan strategi stok, diskon, atau target kanal..."
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveNotes(outfit.id)}
                                className="h-7 px-3 rounded-md bg-[#141414] text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                Simpan
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="h-7 px-2.5 rounded-md border border-black/15 text-xs text-[#66635E] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                                Batal
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-2 p-3 rounded-xl bg-[#FAF9F7] border border-black/[0.05] text-xs text-[#66635E]">
                            <p className="leading-relaxed">{outfit.whyItWorks || outfit.tagline}</p>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(outfit.id);
                                setEditNotes(outfit.whyItWorks || "");
                              }}
                              aria-label="Edit catatan"
                              className="p-1 text-[#8E8A84] hover:text-[#141414] shrink-0 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-black/[0.06] text-xs">
                        <div className="flex items-center gap-2">
                          <Link
                            href={simHref}
                            className="h-8 px-3 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white font-medium inline-flex items-center gap-1.5 transition-colors"
                          >
                            <TrendingUp className="w-3.5 h-3.5 text-[#E6B39A]" />
                            <span>Simulasi ML</span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => setStoryOutfit(outfit)}
                            className="h-8 px-3 rounded-lg border border-black/15 bg-white hover:border-[#141414] text-[#141414] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>Export PNG</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteOutfit(outfit.id)}
                          aria-label="Hapus paket"
                          className="h-8 px-2.5 rounded-lg text-[#8E8A84] hover:text-red-600 hover:bg-red-50 inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* TAB 2: UNIQUE SKUs TABLE */}
        {activeTab === "items" && (
          <div className="rounded-2xl bg-white border border-black/[0.08] overflow-hidden">
            {uniqueItems.length === 0 ? (
              <div className="p-12 text-center text-xs text-[#66635E]">
                Belum ada SKU di shortlist. Simpan paket dari Studio atau Hybrid RAG terlebih dahulu.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF9F7] border-b border-black/[0.08] text-[#66635E]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Produk &amp; Merek</th>
                      <th className="py-3 px-3 font-medium">Kategori</th>
                      <th className="py-3 px-3 font-medium text-right">Estimasi Harga</th>
                      <th className="py-3 px-4 font-medium text-right">Aksi Cepat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {uniqueItems.map((item, idx) => (
                      <tr key={idx} className="hover:bg-[#FAF9F7]/60">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={item.imageUrl || "/fallback-garment.svg"}
                              alt={item.name}
                              className="w-10 h-12 rounded-md object-contain bg-white border border-black/[0.08] p-1 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-medium text-[#141414] line-clamp-1">{item.name}</div>
                              <div className="text-[11px] text-[#66635E]">
                                {item.brand || "Katalog"} {item.skuId ? `· ${item.skuId}` : ""}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 capitalize text-[#66635E]">
                          {String(item.category || "").replace(/_/g, " ")}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#141414]">
                          {item.estimatedPrice || "—"}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-3">
                            {item.skuId && (
                              <>
                                <Link
                                  href={`/studio?sku=${encodeURIComponent(item.skuId)}`}
                                  className="font-medium text-[#141414] hover:text-[#B85D3B]"
                                >
                                  Studio
                                </Link>
                                <Link
                                  href={`/analytics?skuA=${encodeURIComponent(item.skuId)}`}
                                  className="font-medium text-[#1F5E3B] hover:text-[#141414]"
                                >
                                  Simulasi ML
                                </Link>
                              </>
                            )}
                            {item.brandUrl && !item.brandUrl.includes("shopee.co.id") && (
                              <a
                                href={item.brandUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#66635E] hover:text-[#141414] inline-flex items-center gap-0.5"
                              >
                                Amazon <ArrowUpRight className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: BACKUP & RESET */}
        {activeTab === "settings" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-2xl bg-white border border-black/[0.08] p-6 space-y-4">
              <h2 className="font-semibold text-base text-[#141414]">Cadangan &amp; Impor Shortlist JSON</h2>
              <p className="text-xs text-[#66635E] leading-relaxed">
                Seluruh shortlist tersimpan secara lokal di peramban Anda (<em>Privacy-by-Design</em>).
                Gunakan ekspor/impor JSON untuk memindahkan daftar bundling antar perangkat atau
                membagikannya dengan tim merchandiser.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={savedOutfits.length === 0}
                  onClick={handleExportJson}
                  className="h-9 px-4 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] disabled:opacity-40 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh Cadangan JSON</span>
                </button>
                <label className="h-9 px-4 rounded-lg border border-black/15 bg-white hover:border-[#141414] text-xs font-medium text-[#141414] inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Impor JSON</span>
                  <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
                </label>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-black/[0.08] p-6 space-y-4">
              <h2 className="font-semibold text-base text-[#141414]">Bersihkan Data Lokal</h2>
              <p className="text-xs text-[#66635E] leading-relaxed">
                Hapus seluruh shortlist tersimpan di peramban ini. Tindakan ini tidak mempengaruhi
                katalog 1.000 SKU, model ML, maupun data survei SUS.
              </p>
              <button
                type="button"
                disabled={savedOutfits.length === 0}
                onClick={() => {
                  if (confirm("Hapus seluruh shortlist bundling lokal di peramban ini?")) {
                    persistOutfits([]);
                    addToast({ title: "Seluruh shortlist lokal telah dibersihkan", type: "info" });
                  }
                }}
                className="h-9 px-4 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-40 text-red-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Kosongkan Shortlist ({savedOutfits.length})</span>
              </button>
            </div>
          </div>
        )}
      </main>

      <Footer />

      {storyOutfit && (
        <StoryShareModal outfit={storyOutfit} onClose={() => setStoryOutfit(null)} />
      )}

      {isCompareOpen && (
        <OutfitCompareModal
          isOpen={isCompareOpen}
          onClose={() => setIsCompareOpen(false)}
          savedOutfits={savedOutfits}
          onSelectOutfitToStudio={() => router.push("/studio")}
        />
      )}

      <Toast toasts={toasts} onDismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
    </div>
  );
}

export default function ProfilePageClient() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF9F7] flex items-center justify-center">
          <div className="w-7 h-7 border-2 border-[#141414] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
