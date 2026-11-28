"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Navbar from "@/components/Navbar";
import MixMatchStudio from "@/components/MixMatchStudio";
import Footer from "@/components/Footer";
import Toast, { ToastMessage } from "@/components/Toast";
import type { OOTDRecommendation } from "@/lib/types";

const SavedLooksDrawer = dynamic(() => import("@/components/SavedLooksDrawer"), { ssr: false });
const StoryShareModal = dynamic(() => import("@/components/StoryShareModal"), { ssr: false });
const PersonalColorQuizModal = dynamic(() => import("@/components/PersonalColorQuizModal"), {
  ssr: false,
});

export default function StudioPageClient() {
  const [isSavedDrawerOpen, setIsSavedDrawerOpen] = useState(false);
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [storyOutfitToExport, setStoryOutfitToExport] = useState<OOTDRecommendation | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (toast: Omit<ToastMessage, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FAF8F5] text-[#181A18]">
      <div className="hidden md:block">
        <Navbar
          onOpenSavedDrawer={() => setIsSavedDrawerOpen(true)}
          onOpenQuiz={() => setIsQuizOpen(true)}
        />
      </div>

      <main className="flex-1 w-full">
        <MixMatchStudio
          onNotify={addToast}
          onExportStory={(outfit) => setStoryOutfitToExport(outfit)}
        />
      </main>

      <Footer />

      {isSavedDrawerOpen && (
        <SavedLooksDrawer
          isOpen={isSavedDrawerOpen}
          onClose={() => setIsSavedDrawerOpen(false)}
          onSelectOutfit={(outfit) => {
            setIsSavedDrawerOpen(false);
            setStoryOutfitToExport(outfit);
          }}
          onExportStory={(outfit) => {
            setIsSavedDrawerOpen(false);
            setStoryOutfitToExport(outfit);
          }}
        />
      )}

      {storyOutfitToExport && (
        <StoryShareModal
          outfit={storyOutfitToExport}
          onClose={() => setStoryOutfitToExport(null)}
        />
      )}

      {isQuizOpen && (
        <PersonalColorQuizModal
          isOpen={isQuizOpen}
          onClose={() => setIsQuizOpen(false)}
          onApplyResult={(skinToneId, summary) => {
            if (typeof window !== "undefined") {
              localStorage.setItem("looku_personal_color", skinToneId);
              window.dispatchEvent(new Event("looku_personal_color_updated"));
            }
            addToast({
              title: "Profil Warna Kulit Tersimpan!",
              description: `${summary?.skinProfileName || skinToneId} aktif untuk rekomendasi AI.`,
              type: "success",
            });
          }}
        />
      )}

      <Toast toasts={toasts} onDismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
    </div>
  );
}
