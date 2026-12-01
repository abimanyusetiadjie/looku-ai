"use client";

import React from "react";
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="bg-white text-[#141414] border-t border-black/[0.08] mt-auto">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-10 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <Link
              href="/"
              className="font-serif font-medium text-2xl tracking-[0.04em] text-[#141414] inline-flex items-baseline"
            >
              Look<span className="text-[#8C5A3C] font-bold">.</span>u
            </Link>
            <p className="text-xs text-[#66635E]">
              Platform B2B E-Commerce Fashion Intelligence · 1.000 SKU Terkurasi (McAuley-Lab/Amazon-Reviews-2023 UCSD)
            </p>
          </div>

          <nav
            aria-label="Navigasi Footer"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] font-sans font-medium uppercase tracking-[0.14em] text-[#66635E]"
          >
            <Link href="/" className="hover:text-[#141414] transition-colors">
              Beranda
            </Link>
            <Link href="/studio" className="hover:text-[#141414] transition-colors">
              Studio
            </Link>
            <Link href="/lookbook" className="hover:text-[#141414] transition-colors">
              Katalog
            </Link>
            <Link href="/analytics" className="hover:text-[#141414] transition-colors">
              Analitik B2B
            </Link>
            <Link href="/ux" className="hover:text-[#141414] transition-colors">
              UI/UX &amp; Heuristik
            </Link>
            <Link href="/sus" className="hover:text-[#141414] transition-colors">
              Dashboard SUS
            </Link>
            <Link href="/kuesioner" className="hover:text-[#141414] transition-colors">
              Kuesioner SUS
            </Link>
            <Link href="/about" className="hover:text-[#141414] transition-colors">
              Riset &amp; Benchmark
            </Link>
          </nav>
        </div>

        <div className="pt-5 border-t border-black/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] text-[#8E8A84]">
          <p className="max-w-2xl leading-relaxed">
            Safe Harbor Style Aggregator — Seluruh foto packshot dan merek dagang (Benang Jarum,
            Buttonscarves, Tenue de Attire, Screamous, Cardinal, Prabu, Cloxvox, Povilo, dll.)
            adalah milik masing-masing pemegang merek dengan tautan langsung ke toko resmi.
          </p>
          <div className="flex items-center gap-4 shrink-0 font-mono text-[10px]">
            <Link href="/privacy" className="hover:text-[#141414] transition-colors">
              Privasi
            </Link>
            <Link href="/terms" className="hover:text-[#141414] transition-colors">
              Ketentuan
            </Link>
            <span>© {new Date().getFullYear()} LOOK.U</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
