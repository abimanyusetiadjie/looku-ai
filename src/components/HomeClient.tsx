"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Navbar from "@/components/Navbar";
import FashionAssistantWorkspace from "@/components/FashionAssistantWorkspace";
import Toast, { ToastMessage } from "@/components/Toast";
import { OOTDRecommendation } from "@/lib/types";

const SavedLooksDrawer = dynamic(() => import("@/components/SavedLooksDrawer"), { ssr: false });
const StoryShareModal = dynamic(() => import("@/components/StoryShareModal"), { ssr: false });

export default function HomeClient() {
  const [isSavedDrawerOpen, setIsSavedDrawerOpen] = useState(false);
  const [storyOutfitToExport, setStoryOutfitToExport] = useState<OOTDRecommendation | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (toast: Omit<ToastMessage, "id">) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { ...toast, id }]);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FAF9F7] text-[#141414]">
      <Navbar onOpenSavedDrawer={() => setIsSavedDrawerOpen(true)} />

      {/* Main Chat-First AI Fashion Assistant Workspace (Responsive Desktop + Mobile, zero dual-mount) */}
      <main className="flex-1 flex flex-col w-full">
        <FashionAssistantWorkspace onNotify={addToast} />
      </main>

      {isSavedDrawerOpen && (
        <SavedLooksDrawer
          isOpen={isSavedDrawerOpen}
          onClose={() => setIsSavedDrawerOpen(false)}
          onSelectOutfit={(outfit: OOTDRecommendation) => {
            setIsSavedDrawerOpen(false);
            setStoryOutfitToExport(outfit);
          }}
          onExportStory={(outfit: OOTDRecommendation) => {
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

      <Toast toasts={toasts} onDismiss={removeToast} />
    </div>
  );
}
