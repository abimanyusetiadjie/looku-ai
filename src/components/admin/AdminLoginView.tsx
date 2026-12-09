"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Lock, ShieldCheck, BarChart3, Layers, FileSpreadsheet } from "lucide-react";

interface AdminLoginViewProps {
  onSuccess: () => void;
  contextNotice?: string;
}

export default function AdminLoginView({ onSuccess, contextNotice }: AdminLoginViewProps) {
  const [pinInput, setPinInput] = useState("");
  const [authError, setAuthError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const trimmed = pinInput.trim();
    if (!trimmed) {
      setAuthError("Masukkan PIN akses eksekutif / administrator.");
      return;
    }

    setSubmitting(true);
    setAuthError("");
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.authenticated) {
        setPinInput("");
        onSuccess();
      } else {
        setAuthError(data?.error || "PIN akses tidak valid. Hubungi administrator sistem.");
      }
    } catch {
      setAuthError("Gagal terhubung ke server autentikasi. Coba lagi sebentar.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-editorial-theme min-h-screen bg-[#FAF9F7] text-[#181A18] flex flex-col justify-center items-center p-5 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden border border-[#E5DDD0] shadow-[0_14px_40px_rgba(24,26,24,0.05)] bg-white">
        {/* Left Quiet-Luxury Fashion Brand & Scope Panel */}
        <div className="lg:col-span-5 p-7 sm:p-9 bg-[#F5F1E9] flex flex-col justify-between gap-8 border-b lg:border-b-0 lg:border-r border-[#E5DDD0]">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <span className="font-serif font-medium text-[26px] tracking-[-0.02em] text-[#181A18]">
                Look<span className="text-[#BA5D38]">.</span>u
              </span>
              <span className="px-2.5 py-1 rounded bg-white border border-[#E5DDD0] text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#66635E]">
                Exec BI
              </span>
            </div>

            <div className="space-y-2.5">
              <h1 className="font-serif font-normal tracking-[-0.02em] text-[26px] text-[#181A18] leading-[1.2]">
                Portal Eksekutif &amp; Analitik Internal
              </h1>
              <p className="text-xs text-[#66635E] leading-relaxed">
                Dashboard khusus manajemen untuk memantau tren penjualan, audit stok gudang vs proyeksi ML, segmen pembeli, serta validasi Hybrid RAG dan UI/UX.
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <div className="flex items-start gap-2.5 text-xs text-[#4A453E]">
                <BarChart3 className="w-4 h-4 text-[#BA5D38] shrink-0 mt-0.5" />
                <span>Ringkasan Tren 38 Bulan, Proyeksi +6 Bulan &amp; 4 Klaster SKU</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-[#4A453E]">
                <FileSpreadsheet className="w-4 h-4 text-[#BA5D38] shrink-0 mt-0.5" />
                <span>Audit Stok Gudang (CSV), EOQ, ROP &amp; Perbandingan 2 SKU</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-[#4A453E]">
                <Layers className="w-4 h-4 text-[#7A7267] shrink-0 mt-0.5" />
                <span>Validasi 15 Model ML, Hybrid RAG (RRF), Audit UX &amp; Ekspor</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5DDD0] space-y-2.5">
            <p className="text-[11px] text-[#7A7267]">
              Pengunjung umum dapat menjelajahi katalog, AI Stylist, dan Studio di portal publik.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E5DDD0] hover:border-[#181A18] text-xs font-medium text-[#181A18] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Portal Publik</span>
              </Link>
              <Link
                href="/lookbook"
                className="inline-flex items-center px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-white hover:border-[#181A18] text-xs text-[#5C5750] hover:text-[#181A18] transition-colors"
              >
                Katalog
              </Link>
              <Link
                href="/studio"
                className="inline-flex items-center px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-white hover:border-[#181A18] text-xs text-[#5C5750] hover:text-[#181A18] transition-colors"
              >
                Studio
              </Link>
            </div>
          </div>
        </div>

        {/* Right PIN Authentication Form */}
        <div className="lg:col-span-7 p-7 sm:p-10 bg-white text-[#181A18] flex flex-col justify-center">
          <div className="max-w-sm mx-auto w-full space-y-6">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-xl bg-[#F5F1E9] border border-[#E5DDD0] text-[#181A18] flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EDF5F0] border border-[#1F5E3B]/20 text-[11px] font-medium text-[#1F5E3B]">
                <ShieldCheck className="w-3.5 h-3.5" />
                HMAC-SHA256 HttpOnly
              </span>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-serif font-normal tracking-[-0.02em] text-2xl text-[#181A18]">
                Verifikasi Akses Manajemen
              </h2>
              <p className="text-xs text-[#7A7267] leading-relaxed">
                {contextNotice ||
                  "Halaman analitik dan laporan internal hanya tersedia untuk administrator terotorisasi."}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-pin-input"
                  className="block text-xs font-medium text-[#4A453E] mb-2"
                >
                  PIN Akses Administrator
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#9A9186] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-pin-input"
                    type="password"
                    autoComplete="current-password"
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value);
                      if (authError) setAuthError("");
                    }}
                    placeholder="Masukkan PIN administrator..."
                    disabled={submitting}
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#FAF9F7] border border-[#E5DDD0] text-sm text-[#181A18] focus:outline-none focus:border-[#181A18] focus:bg-white transition-colors disabled:opacity-60"
                    autoFocus
                  />
                </div>
                {authError && (
                  <p className="mt-2 text-xs text-red-600 font-medium" role="alert">
                    {authError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-lg bg-[#181A18] hover:bg-[#BA5D38] text-white text-xs font-semibold uppercase tracking-[0.14em] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Memverifikasi Sesi..." : "Masuk ke Dashboard Eksekutif"}
              </button>
            </form>

            <div className="pt-3 border-t border-[#EFEAE0] text-[11px] text-[#8A7A68] leading-relaxed">
              Sesi terenkripsi otomatis berlaku 24 jam dan dilindungi rate-limiter anti-bruteforce.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
