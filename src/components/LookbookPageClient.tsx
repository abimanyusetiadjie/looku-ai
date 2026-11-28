"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Navbar from "@/components/Navbar";
import CatalogExplorerPanel from "@/components/CatalogExplorerPanel";
import Footer from "@/components/Footer";
import type { OOTDRecommendation } from "@/lib/types";

const SavedLooksDrawer = dynamic(() => import("@/components/SavedLooksDrawer"), { ssr: false });
const PersonalColorQuizModal = dynamic(() => import("@/components/PersonalColorQuizModal"), {
  ssr: false,
});

export default function LookbookPageClient() {
  const [isSavedDrawerOpen, setIsSavedDrawerOpen] = useState(false);
  const [isQuizOpen, setIsQuizOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] pb-20 md:pb-0">
      <div className="hidden md:block">
        <Navbar
          onOpenSavedDrawer={() => setIsSavedDrawerOpen(true)}
          onOpenQuiz={() => setIsQuizOpen(true)}
        />
      </div>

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

      {isQuizOpen && (
        <PersonalColorQuizModal
          isOpen={isQuizOpen}
          onClose={() => setIsQuizOpen(false)}
          onApplyResult={(skinToneId) => {
            if (typeof window !== "undefined") {
              localStorage.setItem("looku_personal_color", skinToneId);
              window.dispatchEvent(new Event("looku_personal_color_updated"));
            }
          }}
        />
      )}
    </div>
  );
}
