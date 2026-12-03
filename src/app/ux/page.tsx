import React from "react";
import type { Metadata } from "next";
import AdminAuthGate from "@/components/admin/AdminAuthGate";
import UxDesignSystemHub from "@/components/UxDesignSystemHub";

export const metadata: Metadata = {
  title: "Laporan Audit UI/UX & Heuristik (Internal) — look.u",
  description:
    "Dokumentasi Design System WCAG AAA, Before–After Redesign, persona B2B, dan evaluasi 10 Heuristik Jakob Nielsen khusus Manajemen & Tim Riset.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function UxPage() {
  return (
    <AdminAuthGate
      showExecutiveTopBar
      pageTitle="Laporan Audit UI/UX & 10 Heuristik Nielsen"
      contextNotice="Hub Audit UI/UX & Evaluasi Heuristik bersifat internal khusus Manajemen / Tim Riset."
    >
      <div className="min-h-screen bg-[#FAF9F7] text-[#141414]">
        <main className="py-4">
          <UxDesignSystemHub />
        </main>
      </div>
    </AdminAuthGate>
  );
}
