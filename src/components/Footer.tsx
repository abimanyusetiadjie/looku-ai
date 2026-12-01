"use client";

import React from "react";
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="bg-white text-[#141414] border-t border-black/[0.08] mt-auto pb-24 md:pb-0">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-12 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Brand Summary */}
          <div className="md:col-span-5 space-y-3">
            <Link
              href="/"
              className="font-sans font-semibold text-2xl tracking-[-0.04em] text-[#141414] inline-flex items-baseline"
            >
              look<span className="text-[#B85D3B]">.</span>u
            </Link>
            <p className="text-xs sm:text-[13px] text-[#66635E] leading-relaxed max-w-sm">
              Platform B2B Fashion Intelligence &amp; AI Stylist berbasis 1.000 SKU terkurasi dari
              dataset resmi McAuley-Lab/Amazon-Reviews-2023 (UC San Diego).
            </p>
          </div>

          {/* 3 Structured Navigation Columns */}
          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#141414]">Produk</div>
              <ul className="space-y-2 text-[13px] text-[#66635E]">
                <li>
                  <Link href="/" className="hover:text-[#141414] transition-colors">
                    Asisten AI
                  </Link>
                </li>
                <li>
                  <Link href="/studio" className="hover:text-[#141414] transition-colors">
                    Studio Flat-Lay
                  </Link>
                </li>
                <li>
                  <Link href="/lookbook" className="hover:text-[#141414] transition-colors">
                    Katalog 1.000 SKU
                  </Link>
                </li>
                <li>
                  <Link href="/profile" className="hover:text-[#141414] transition-colors">
                    Lemari Digital
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#141414]">Riset &amp; Evaluasi</div>
              <ul className="space-y-2 text-[13px] text-[#66635E]">
                <li>
                  <Link href="/analytics" className="hover:text-[#141414] transition-colors">
                    Analitik B2B ML
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-[#141414] transition-colors">
                    Ringkasan &amp; Benchmark
                  </Link>
                </li>
                <li>
                  <Link href="/ux" className="hover:text-[#141414] transition-colors">
                    UI/UX &amp; Heuristik
                  </Link>
                </li>
                <li>
                  <Link href="/sus" className="hover:text-[#141414] transition-colors">
                    Dashboard SUS
                  </Link>
                </li>
                <li>
                  <Link href="/kuesioner" className="hover:text-[#141414] transition-colors">
                    Isi Kuesioner SUS
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#141414]">Legal</div>
              <ul className="space-y-2 text-[13px] text-[#66635E]">
                <li>
                  <Link href="/privacy" className="hover:text-[#141414] transition-colors">
                    Kebijakan Privasi
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-[#141414] transition-colors">
                    Syarat &amp; Ketentuan
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Legal & Attribution Bar */}
        <div className="pt-6 border-t border-black/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#787570]">
          <p className="max-w-2xl leading-relaxed">
            Safe Harbor Style Aggregator — Seluruh foto packshot produk dan merek dagang pada
            katalog adalah milik masing-masing pemegang merek dengan tautan langsung ke sumber
            produk resmi.
          </p>
          <span className="shrink-0 tabular-nums font-medium text-[#66635E]">
            © {new Date().getFullYear()} look.u
          </span>
        </div>
      </div>
    </footer>
  );
}
