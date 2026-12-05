"use client";

import React, { Suspense, useState } from "react";
import dynamic from "next/dynamic";
import Navbar from "@/components/Navbar";
import CatalogExplorerPanel from "@/components/CatalogExplorerPanel";
import Footer from "@/components/Footer";
import type { OOTDRecommendation } from "@/lib/types";

const SavedLooksDrawer = dynamic(() => import("@/components/SavedLooksDrawer"), { ssr: false });

export default function LookbookPageClient() {
  const [isSavedDrawerOpen, setIsSavedDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F7] text-[#141414]">
      <Navbar onOpenSavedDrawer={() => setIsSavedDrawerOpen(true)} />

      <main className="flex-1 w-full">
        <Suspense
          fallback={
            <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-16 text-center text-xs text-[#66635E]">
              Memuat katalog 1.000 produk...
            </div>
          }
        >
          <CatalogExplorerPanel />
        </Suspense>
      </main>

      <Footer />

      {isSavedDrawerOpen && (
        <SavedLooksDrawer
          isOpen={isSavedDrawerOpen}
          onClose={() => setIsSavedDrawerOpen(false)}
          onSelectOutfit={(_outfit: OOTDRecommendation) => setIsSavedDrawerOpen(false)}
          onExportStory={(_outfit: OOTDRecommendation) => setIsSavedDrawerOpen(false)}
        />
      )}
    </div>
  );
}
