"use client";

import React, { useState, useEffect } from "react";
import { Database, Layers } from "lucide-react";
import Navbar from "@/components/Navbar";
import RealOutfitSetsPanel from "@/components/RealOutfitSetsPanel";
import CatalogExplorerPanel from "@/components/CatalogExplorerPanel";

export default function LookbookPageClient() {
  const [viewMode, setViewMode] = useState<"sets" | "catalog">("sets");
  const [skuCount, setSkuCount] = useState<number>(888);

  useEffect(() => {
    fetch("/api/catalog?limit=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.totalCatalog) setSkuCount(d.totalCatalog);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] pb-20 md:pb-0">
      <div className="hidden md:block">
        <Navbar />
      </div>

      {/* Mode Switcher: 24 Real Multi-Piece Lookbook Sets vs 610 Real E-Commerce SKUs (0% AI Images!) */}
      <div className="w-full border-b border-[#181A18]/10 bg-white">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-[#EFECE6] border border-[#181A18]/10">
            <button
              type="button"
              onClick={() => setViewMode("sets")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === "sets"
                  ? "bg-[#181A18] text-[#FAF8F5] shadow-2xs"
                  : "text-[#181A18]/70 hover:text-[#181A18]"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Setelan Utama Real (24 Set)</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("catalog")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === "catalog"
                  ? "bg-[#181A18] text-[#FAF8F5] shadow-2xs"
                  : "text-[#181A18]/70 hover:text-[#181A18]"
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>Katalog Kepingan ({skuCount} SKU)</span>
            </button>
          </div>
          <span className="hidden sm:inline text-[11px] font-mono text-emerald-800 font-semibold">
            24 Brand Resmi Indonesia (2025/2026) · 0% Gambar AI · Link Toko Resmi
          </span>
        </div>
      </div>

      <main className="flex-1 w-full">
        {viewMode === "sets" ? <RealOutfitSetsPanel /> : <CatalogExplorerPanel />}
      </main>
    </div>
  );
}
