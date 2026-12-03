import React from "react";
import type { Metadata } from "next";
import AdminExecutiveShell from "@/components/admin/AdminExecutiveShell";

export const metadata: Metadata = {
  title: "Analitik BI Eksekutif & ML (Internal) — look.u",
  description:
    "Dashboard analitik internal look.u khusus manajemen: Prediksi Permintaan ML, Inventory Decision Engine, Time-Series 38 bulan, dan K-Means Portofolio.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function AnalyticsPage() {
  return (
    <AdminExecutiveShell
      initialSection="overview"
      contextNotice="Dashboard Analitik ML & Prediksi Permintaan bersifat internal khusus Manajemen / Admin. Pengunjung umum dapat mengakses Katalog & Studio di Beranda."
    />
  );
}
