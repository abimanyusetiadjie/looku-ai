"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from "lucide-react";

interface AdminLoginViewProps {
  onSuccess: () => void;
}

export default function AdminLoginView({ onSuccess }: AdminLoginViewProps) {
  const [pinInput, setPinInput] = useState("");
  const [authError, setAuthError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const trimmed = pinInput.trim();
    if (!trimmed) {
      setAuthError("Masukkan PIN akses administrator.");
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
        setAuthError(data?.error || "PIN akses tidak valid. Hubungi administrator.");
      }
    } catch {
      setAuthError("Gagal terhubung ke server autentikasi. Coba lagi sebentar.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1A1714] flex flex-col justify-center items-center p-6 selection:bg-[#C67B5C]/20">
      <div className="w-full max-w-md bg-white rounded-[28px] border border-[#E8E2D9] p-8 shadow-sm">
        <div className="flex items-center justify-between mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#70685F] hover:text-[#1A1714] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Beranda</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF8F4] border border-[#E8E2D9] text-[10px] font-semibold uppercase tracking-[0.08em] text-[#70685F]">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            Protected
          </span>
        </div>

        <div className="text-center mb-8">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#1A1714] text-[#FAF8F4] flex items-center justify-center mb-4">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-semibold tracking-tight text-3xl text-[#1A1714] mb-2">
            Atelier Admin Portal
          </h1>
          <p className="text-xs text-[#70685F] leading-relaxed">
            Akses internal untuk sinkronisasi katalog editorial, audit tautan produk, dan manajemen setelan look.u.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-pin-input"
              className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#5C5349] mb-2"
            >
              PIN Akses Internal
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#8C8276] absolute left-3.5 top-1/2 -translate-y-1/2" />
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
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#FAF8F4] border border-[#E8E2D9] text-sm text-[#1A1714] focus:outline-none focus:border-[#1A1714] transition-colors disabled:opacity-60"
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
            className="w-full py-3.5 rounded-xl bg-[#1A1714] text-[#FAF8F4] text-sm font-semibold hover:bg-[#2F2A25] transition-colors disabled:opacity-60"
          >
            {submitting ? "Memverifikasi..." : "Masuk ke Atelier Portal"}
          </button>
        </form>
      </div>
    </div>
  );
}
