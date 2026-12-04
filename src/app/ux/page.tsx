import React from "react";
import type { Metadata } from "next";
import AdminAuthGate from "@/components/admin/AdminAuthGate";
import UxDesignSystemHub from "@/components/UxDesignSystemHub";

export const metadata: Metadata = {
  title: "Laporan Audit UI/UX & Heuristik (Internal)",
  description:
    "Dokumentasi Design System WCAG AAA, Before–After Redesign, persona pengguna, dan evaluasi 10 Heuristik Jakob Nielsen khusus Manajemen & Tim Riset.",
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
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
        <main className="py-4">
          <UxDesignSystemHub />
        </main>
      </div>
    </AdminAuthGate>
  );
}
