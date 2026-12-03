import React from "react";
import type { Metadata } from "next";
import AdminAuthGate from "@/components/admin/AdminAuthGate";
import SusEvaluationDashboard from "@/components/SusEvaluationDashboard";

export const metadata: Metadata = {
  title: "Dashboard Evaluasi SUS (Internal) — look.u",
  description:
    "Rekapitulasi dan analisis statistik System Usability Scale (SUS), Cronbach's Alpha, Sauro–Lewis Grade, dan ISO 9241-11 khusus Manajemen & Tim Riset.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function SusDashboardPage() {
  return (
    <AdminAuthGate
      showExecutiveTopBar
      pageTitle="Laporan Evaluasi SUS & ISO 9241-11"
      contextNotice="Dashboard Rekapitulasi Evaluasi SUS bersifat internal khusus Manajemen / Tim Riset. Responden publik dapat mengisi kuesioner di halaman /kuesioner."
    >
      <div className="min-h-screen bg-[#FAF9F7] text-[#141414]">
        <main className="py-4">
          <SusEvaluationDashboard />
        </main>
      </div>
    </AdminAuthGate>
  );
}
