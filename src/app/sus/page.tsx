import React from "react";
import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SusEvaluationDashboard from "@/components/SusEvaluationDashboard";

export const metadata: Metadata = {
  title: "Dashboard Evaluasi SUS & Kepuasan Pengguna (Anggota 3: Fauzan Nur Hidayat) — look.u",
  description:
    "Rekapitulasi dan analisis statistik System Usability Scale (SUS), Cronbach's Alpha, Sauro–Lewis Grade, ISO 9241-11 Task Completion, dan komparasi pra/pasca redesign UI LookU.",
};

export default function SusDashboardPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#141414]">
      <Navbar />
      <main className="flex-1">
        <SusEvaluationDashboard />
      </main>
      <Footer />
    </div>
  );
}
