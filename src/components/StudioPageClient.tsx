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

export default function StudioPageClient() {
  const [isSavedDrawerOpen, setIsSavedDrawerOpen] = useState(false);
  const [storyOutfitToExport, setStoryOutfitToExport] = useState<OOTDRecommendation | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (toast: Omit<ToastMessage, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FAF9F7] text-[#141414]">
      <Navbar onOpenSavedDrawer={() => setIsSavedDrawerOpen(true)} />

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

      <Toast toasts={toasts} onDismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
    </div>
  );
}
