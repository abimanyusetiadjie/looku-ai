import React from "react";
import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import B2BSalesDashboard from "@/components/B2BSalesDashboard";

export const metadata: Metadata = {
  title: "Dashboard B2B Prediksi Permintaan & Analitik ML — LookU",
  description:
    "Analitik B2B e-commerce fashion berbasis Machine Learning tanpa target leakage pada dataset resmi McAuley-Lab/Amazon-Reviews-2023 (Clothing_Shoes_and_Jewelry — UC San Diego): Simulator SKU A vs B, Time-Series 38 bulan, CRISP-DM Cleaning Funnel, dan K-Means Portofolio B2B.",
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
