"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, AlertTriangle, ArrowLeft, Trash2, Home } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    console.error("App boundary error caught:", error);
  }, [error]);

  const handleSelfHealingReset = () => {
    setClearing(true);
    try {
      if (typeof window !== "undefined") {
        localStorage.removeItem("looku_rag_chat_session_v1");
        localStorage.removeItem("looku_chat_messages_v2");
        localStorage.removeItem("looku_chat_messages");
        localStorage.removeItem("looku_selected_studio_look");
        localStorage.removeItem("looku_custom_lookbook");
        sessionStorage.clear();
      }
    } catch (e) {
      console.warn("Error clearing cache:", e);
    }
    // Hard reload to clean state
    window.location.href = "/";
  };

  const isChunkError =
    error?.name === "ChunkLoadError" ||
    /Loading chunk|ChunkLoadError|Failed to fetch dynamically imported module/i.test(error?.message || "");
  const errorMessage = isChunkError
    ? "Versi aplikasi baru saja diperbarui di server. Klik 'Coba Ulangi Sesi' atau muat ulang halaman (Ctrl+F5) untuk menyinkronkan aset terbaru."
    : error?.message || (error as any)?.digest || (error ? String(error) : "") || "Kendala sinkronisasi render";

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-charcoal-900 flex flex-col justify-between p-6 sm:p-10">
      <header className="flex items-center justify-between max-w-5xl mx-auto w-full">
        <div className="font-sans font-semibold tracking-[-0.03em] text-2xl text-[#181A18] flex items-baseline">
          look<span className="text-terracotta-500">.</span>u
        </div>
        <span className="font-mono text-[10px] uppercase font-bold text-sand-500 tracking-wider">
          SYSTEM RECOVERY
        </span>
      </header>

      <main className="max-w-xl mx-auto text-center space-y-6 py-12">
        <div className="w-16 h-16 rounded-3xl bg-rose-500/10 text-rose-600 flex items-center justify-center mx-auto shadow-tactile">
          <AlertTriangle className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <div className="font-mono text-xs font-bold text-rose-600 uppercase tracking-[0.08em]">
            TERJADI KENDALA SISTEM
          </div>
          <h1 className="font-semibold tracking-tight text-3xl sm:text-5xl text-[#181A18]">
            Sesi Kurasi Terhenti Sejenak
          </h1>
          <p className="text-xs sm:text-sm text-sand-500 leading-relaxed max-w-md mx-auto">
            Koneksi peramban atau sinkronisasi AI mengalami kendala sesaat. Tenang, data lemari lokal kamu tetap aman di perangkat.
          </p>

          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-mono text-[11px] text-left max-w-md mx-auto overflow-x-auto">
            <span className="font-bold">Info Diagnosis:</span> {errorMessage}
          </div>
        </div>

        <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={() => reset()}
            className="w-full sm:w-auto py-3.5 px-6 rounded-2xl bg-charcoal-900 hover:bg-terracotta-500 text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Coba Ulangi Sesi</span>
          </button>

          <button
            onClick={handleSelfHealingReset}
            disabled={clearing}
            className="w-full sm:w-auto py-3.5 px-6 rounded-2xl bg-terracotta-50 hover:bg-terracotta-100 border border-terracotta-300 text-terracotta-700 font-bold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{clearing ? "Membersihkan..." : "Pulihkan & Reset Cache"}</span>
          </button>

          <Link
            href="/"
            className="w-full sm:w-auto py-3.5 px-6 rounded-2xl bg-white hover:bg-sand-100 border border-sand-300 text-charcoal-900 font-bold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Beranda</span>
          </Link>
        </div>
      </main>

      <footer className="text-center font-mono text-xs text-sand-500 max-w-5xl mx-auto w-full">
        LOOK.U AI ENGINE • SELF-HEALING ARCHITECTURE
      </footer>
    </div>
  );
}
