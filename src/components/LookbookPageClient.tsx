"use client";

import React, { useState } from "react";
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
        <CatalogExplorerPanel />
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
