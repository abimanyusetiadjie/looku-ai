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
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col justify-center items-center p-5 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden border border-slate-200 shadow-sm bg-white">
        {/* Left Calm Executive Brand & Scope Panel */}
        <div className="lg:col-span-5 p-7 sm:p-9 bg-slate-50/90 flex flex-col justify-between gap-8 border-b lg:border-b-0 lg:border-r border-slate-200">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <span className="font-sans font-semibold text-2xl tracking-[-0.04em] text-slate-900">
                look<span className="text-blue-600">.</span>u
              </span>
              <span className="px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200/70 text-[10px] font-mono font-semibold uppercase tracking-wider text-blue-700">
                Exec BI
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="font-semibold tracking-tight text-2xl text-slate-900 leading-snug">
                Portal Eksekutif &amp; Analitik Internal
              </h1>
              <p className="text-xs text-slate-600 leading-relaxed">
                Dashboard khusus manajemen untuk memantau tren penjualan, audit stok gudang vs proyeksi ML, segmen pembeli, serta validasi Hybrid RAG dan UI/UX.
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <div className="flex items-start gap-2.5 text-xs text-slate-700">
                <BarChart3 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>Ringkasan Tren 38 Bulan, Proyeksi +6 Bulan &amp; 4 Klaster SKU</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-700">
                <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>Audit Stok Gudang (CSV), EOQ, ROP &amp; Perbandingan 2 SKU</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-700">
                <Layers className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span>Validasi 15 Model ML, Hybrid RAG (RRF), Audit UX &amp; Ekspor</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200/80 space-y-2.5">
            <p className="text-[11px] text-slate-500">
              Pengunjung umum dapat menjelajahi katalog, AI Stylist, dan Studio di portal publik.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-xs font-medium text-slate-700 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Portal Publik</span>
              </Link>
              <Link
                href="/lookbook"
                className="inline-flex items-center px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-slate-300 text-xs text-slate-600 hover:text-slate-900 transition-colors"
              >
                Katalog
              </Link>
              <Link
                href="/studio"
                className="inline-flex items-center px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-slate-300 text-xs text-slate-600 hover:text-slate-900 transition-colors"
              >
                Studio
              </Link>
            </div>
          </div>
        </div>

        {/* Right PIN Authentication Form */}
        <div className="lg:col-span-7 p-7 sm:p-10 bg-white text-slate-900 flex flex-col justify-center">
          <div className="max-w-sm mx-auto w-full space-y-6">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200/70 text-blue-600 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/70 text-[11px] font-medium text-emerald-700">
                <ShieldCheck className="w-3.5 h-3.5" />
                HMAC-SHA256 HttpOnly
              </span>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-semibold tracking-tight text-xl text-slate-900">
                Verifikasi Akses Manajemen
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                {contextNotice ||
                  "Halaman analitik dan laporan internal hanya tersedia untuk administrator terotorisasi."}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-pin-input"
                  className="block text-xs font-medium text-slate-700 mb-2"
                >
                  PIN Akses Administrator
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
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
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white transition-colors disabled:opacity-60"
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
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Memverifikasi Sesi..." : "Masuk ke Dashboard Eksekutif"}
              </button>
            </form>

            <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-400 leading-relaxed">
              Sesi terenkripsi otomatis berlaku 24 jam dan dilindungi rate-limiter anti-bruteforce.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
