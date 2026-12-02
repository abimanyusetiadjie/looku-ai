import React from "react";
import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import UxDesignSystemHub from "@/components/UxDesignSystemHub";

export const metadata: Metadata = {
  title: "Hub UI/UX, Design System & Audit Heuristik (Anggota 2: Rafly Yogtavia Ramadhan) — look.u",
  description:
    "Dokumentasi Design System WCAG AAA, studi kasus Before–After Redesign Minimalis, persona B2B, peta arsitektur informasi, dan evaluasi 10 Heuristik Jakob Nielsen LookU B2B.",
};

export default function UxPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#141414]">
      <Navbar />
      <main className="flex-1">
        <UxDesignSystemHub />
      </main>
      <Footer />
    </div>
  );
}
