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
    <div className="min-h-screen bg-[#FAF9F7] text-[#141414] flex flex-col justify-center items-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl border border-black/[0.08] p-8 shadow-sm">
        <div className="flex items-center justify-between mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#66635E] hover:text-[#141414] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Beranda</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EDF5F0] border border-[#1F5E3B]/20 text-[11px] font-medium text-[#1F5E3B]">
            <ShieldCheck className="w-3.5 h-3.5" />
            HMAC-SHA256 Protected
          </span>
        </div>

        <div className="text-center mb-8">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#141414] text-white flex items-center justify-center mb-4">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-semibold tracking-[-0.025em] text-2xl text-[#141414] mb-1.5">
            Portal Admin B2B look<span className="text-[#B85D3B]">.</span>u
          </h1>
          <p className="text-xs text-[#66635E] leading-relaxed">
            Akses terproteksi untuk audit CSV katalog 1.000 SKU UCSD 2023, verifikasi artefak model
            ML, dan pemantauan status survei SUS.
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
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF9F7] border border-black/12 text-sm text-[#141414] focus:outline-none focus:border-[#141414] transition-colors disabled:opacity-60"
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
            {submitting ? "Memverifikasi..." : "Masuk ke Portal Admin"}
          </button>
        </form>
      </div>
    </div>
  );
}
