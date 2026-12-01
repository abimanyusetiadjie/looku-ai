import React from "react";
import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import B2BSalesDashboard from "@/components/B2BSalesDashboard";

export const metadata: Metadata = {
  title: "Dashboard B2B Prediksi Penjualan & Segmentasi Usia — LookU",
  description:
    "Analitik B2B e-commerce fashion berbasis Machine Learning: prediksi penjualan per SKU (Baju A vs Celana B), tren kategori, variabel pembelian, dan segmentasi rentang usia pembeli.",
};

export default function AnalyticsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#141414]">
      <Navbar />
      <main className="flex-1">
        <B2BSalesDashboard />
      </main>
      <Footer />
    </div>
  );
}
