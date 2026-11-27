"use client";

import React, { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import Navbar from "@/components/Navbar";
import FashionAssistantWorkspace from "@/components/FashionAssistantWorkspace";
import Toast, { ToastMessage } from "@/components/Toast";
import { OOTDRecommendation } from "@/lib/types";

const SavedLooksDrawer = dynamic(() => import("@/components/SavedLooksDrawer"), { ssr: false });
const StoryShareModal = dynamic(() => import("@/components/StoryShareModal"), { ssr: false });
const PersonalColorQuizModal = dynamic(() => import("@/components/PersonalColorQuizModal"), { ssr: false });

export default function HomeClient() {
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [isSavedDrawerOpen, setIsSavedDrawerOpen] = useState(false);
  const [storyOutfitToExport, setStoryOutfitToExport] = useState<OOTDRecommendation | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get("quiz") === "true") {
      setIsQuizOpen(true);
    }
  }, []);

  const addToast = (toast: Omit<ToastMessage, "id">) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { ...toast, id }]);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const handleApplyQuizResult = (skinToneId: string, summary?: any) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("looku_personal_color", skinToneId);
      window.dispatchEvent(new Event("looku_personal_color_updated"));
    }
    const label = summary?.skinProfileName || skinToneId;
    addToast({
      title: "Profil Warna Kulit Tersimpan!",
      description: `${label} aktif untuk rekomendasi di AI Fashion Assistant.`,
      type: "success",
    });
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FAF8F5] text-[#181A18]">
      {/* Desktop Sticky Navbar (Mobile uses BottomNav + compact top header inside workspace) */}
      <div className="hidden md:block">
        <Navbar
          onOpenSavedDrawer={() => setIsSavedDrawerOpen(true)}
          onOpenQuiz={() => setIsQuizOpen(true)}
        />
      </div>

      {/* Main Chat-First AI Fashion Assistant Workspace (Responsive Desktop + Mobile, zero dual-mount) */}
      <main className="flex-1 flex flex-col w-full">
        <FashionAssistantWorkspace
          onNotify={addToast}
          onOpenQuiz={() => setIsQuizOpen(true)}
        />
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

      {isQuizOpen && (
        <PersonalColorQuizModal
          isOpen={isQuizOpen}
          onClose={() => setIsQuizOpen(false)}
          onApplyResult={handleApplyQuizResult}
        />
      )}

      <Toast toasts={toasts} onDismiss={removeToast} />
    </div>
  );
}
