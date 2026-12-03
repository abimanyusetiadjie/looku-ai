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
    <div className="min-h-screen bg-[#141414] text-white flex flex-col justify-center items-center p-5 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden border border-white/10 shadow-2xl bg-[#1C1B1A]">
        {/* Left Executive Brand & Scope Panel */}
        <div className="lg:col-span-5 p-7 sm:p-9 bg-gradient-to-br from-[#141414] via-[#1C1B1A] to-[#262320] flex flex-col justify-between gap-8 border-b lg:border-b-0 lg:border-r border-white/10">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <span className="font-sans font-semibold text-2xl tracking-[-0.04em] text-white">
                look<span className="text-[#B85D3B]">.</span>u
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[10px] font-mono uppercase tracking-wider text-[#F0B499]">
                Executive BI
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="font-semibold tracking-tight text-2xl text-white leading-snug">
                Portal Eksekutif &amp; Analitik Internal
              </h1>
              <p className="text-xs text-white/65 leading-relaxed">
                Dashboard khusus manajemen dan tim pengambil keputusan B2B untuk memantau proyeksi permintaan ML, rasio stok vs permintaan, segmentasi portofolio K-Means, serta laporan evaluasi riset secara menyeluruh.
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <div className="flex items-start gap-2.5 text-xs text-white/80">
                <BarChart3 className="w-4 h-4 text-[#A7E0BE] shrink-0 mt-0.5" />
                <span>Multi-Chart BI: Time-Series 38 Bln, Seasonality, SHAP &amp; K-Means</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-white/80">
                <FileSpreadsheet className="w-4 h-4 text-[#F0B499] shrink-0 mt-0.5" />
                <span>Analisis Pembelian &amp; Permintaan vs Stok Barang (CSV Gudang)</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-white/80">
                <Layers className="w-4 h-4 text-white/70 shrink-0 mt-0.5" />
                <span>Pusat Laporan Lengkap (15 Model ML, Hybrid RAG, UI/UX &amp; Model Card)</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 space-y-2">
            <p className="text-[11px] text-white/55">
              Pengunjung umum dapat menjelajahi katalog, AI Stylist, dan Studio di portal publik.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Portal Publik</span>
              </Link>
              <Link
                href="/lookbook"
                className="inline-flex items-center px-3 py-1.5 rounded-lg border border-white/15 hover:border-white/35 text-xs text-white/80 hover:text-white transition-colors"
              >
                Katalog Publik
              </Link>
              <Link
                href="/studio"
                className="inline-flex items-center px-3 py-1.5 rounded-lg border border-white/15 hover:border-white/35 text-xs text-white/80 hover:text-white transition-colors"
              >
                Studio
              </Link>
            </div>
          </div>
        </div>

        {/* Right PIN Authentication Form */}
        <div className="lg:col-span-7 p-7 sm:p-10 bg-white text-[#141414] flex flex-col justify-center">
          <div className="max-w-sm mx-auto w-full space-y-6">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-xl bg-[#141414] text-white flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EDF5F0] border border-[#1F5E3B]/20 text-[11px] font-medium text-[#1F5E3B]">
                <ShieldCheck className="w-3.5 h-3.5" />
                HMAC-SHA256 HttpOnly
              </span>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-semibold tracking-tight text-xl text-[#141414]">
                Verifikasi Akses Manajemen
              </h2>
              <p className="text-xs text-[#66635E] leading-relaxed">
                {contextNotice ||
                  "Halaman analitik dan laporan internal hanya tersedia untuk administrator terotorisasi."}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-pin-input"
                  className="block text-xs font-medium text-[#141414] mb-2"
                >
                  PIN Akses Administrator
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#8E8A84] absolute left-3.5 top-1/2 -translate-y-1/2" />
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
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF9F7] border border-black/15 text-sm text-[#141414] focus:outline-none focus:border-[#141414] transition-colors disabled:opacity-60"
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
                className="w-full py-3 rounded-xl bg-[#141414] text-white text-xs font-semibold hover:bg-[#2F2F2F] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Memverifikasi Sesi..." : "Masuk ke Dashboard Eksekutif"}
              </button>
            </form>

            <div className="pt-3 border-t border-black/[0.06] text-[11px] text-[#8E8A84] leading-relaxed">
              Sesi terenkripsi otomatis berlaku 24 jam dan dilindungi rate-limiter anti-bruteforce.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
