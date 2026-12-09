"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { Compass, Layers, Home, BookOpen } from "lucide-react";

export default function NotFound() {
  // Telemetri otomatis pencatat rute rusak
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        fetch("/api/telemetry", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "404_broken_link",
            url: window.location.href,
            metadata: {
              path: window.location.pathname,
              search: window.location.search,
              referrer: document.referrer || "direct",
            },
            timestamp: new Date().toISOString(),
          }),
        }).catch(() => {});
      } catch {
        // Abaikan error telemetri di background
      }
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-charcoal-900 flex flex-col justify-between p-6 sm:p-10">
      {/* Header */}
      <header className="flex items-center justify-between max-w-5xl mx-auto w-full">
        <Link href="/" className="font-serif font-normal tracking-tight text-2xl text-[#181A18] flex items-baseline">
          Look<span className="text-[#BA5D38] font-bold">.</span>u
        </Link>
        <span className="text-[11px] uppercase font-medium text-[#78716C] tracking-[0.14em]">
          Error 404
        </span>
      </header>

      {/* Main Content */}
      <main className="max-w-xl mx-auto text-center space-y-6 py-10 sm:py-14">
        <div className="w-14 h-14 rounded-2xl bg-[#F5F1E9] border border-[#E8DFD1] text-[#BA5D38] flex items-center justify-center mx-auto">
          <Compass className="w-7 h-7" />
        </div>

        <div className="space-y-2.5">
          <div className="text-[11px] font-semibold text-[#BA5D38] uppercase tracking-[0.14em]">
            Halaman Tidak Ditemukan
          </div>
          <h1 className="font-serif font-normal tracking-tight text-3xl sm:text-5xl text-[#181A18]">
            Halaman Ini Tidak Tersedia
          </h1>
          <p className="text-sm text-[#66635E] leading-relaxed max-w-md mx-auto">
            Halaman atau setelan yang kamu cari mungkin sudah dipindahkan atau tautannya tidak terdaftar di Look.u.
          </p>
        </div>

        {/* 1. Primary Action: Kembali ke Beranda Utama */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/"
            className="w-full sm:w-auto py-3 px-6 rounded-xl bg-[#181A18] hover:bg-[#2F312F] text-white font-medium text-xs tracking-wide transition-colors flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            <span>Kembali ke Beranda</span>
          </Link>
          <Link
            href="/studio"
            className="w-full sm:w-auto py-3 px-6 rounded-xl bg-white hover:bg-[#F5F1E9] border border-[#E8DFD1] text-[#181A18] font-medium text-xs tracking-wide transition-colors flex items-center justify-center gap-2"
          >
            <Layers className="w-3.5 h-3.5 text-[#BA5D38]" />
            <span>Buka Studio Flat-Lay</span>
          </Link>
        </div>

        {/* 2. Smart Shortcut Pills (Alternatif Populer) */}
        <div className="pt-5 border-t border-[#EAE3D8] space-y-3">
          <div className="text-[11px] uppercase font-medium text-[#78716C] tracking-[0.12em]">
            Atau jelajahi halaman lainnya
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Link
              href="/about"
              className="px-3.5 py-2 rounded-lg bg-white hover:bg-[#F5F1E9] border border-[#E8DFD1] text-[#181A18] text-xs font-medium transition-colors flex items-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#BA5D38]" />
              <span>Tentang Look.u</span>
            </Link>
            <Link
              href="/lookbook"
              className="px-3.5 py-2 rounded-lg bg-white hover:bg-[#F5F1E9] border border-[#E8DFD1] text-[#181A18] text-xs font-medium transition-colors flex items-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#BA5D38]" />
              <span>Katalog 1.000 Produk</span>
            </Link>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center text-xs text-[#78716C] max-w-5xl mx-auto w-full">
        © {new Date().getFullYear()} Look.u · Asisten Gaya Pribadi
      </footer>
    </div>
  );
}
