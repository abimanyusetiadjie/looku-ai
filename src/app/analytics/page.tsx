import React from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import AdminExecutiveShell from "@/components/admin/AdminExecutiveShell";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from "@/lib/admin-auth";
import { loadB2BAnalyticsReport } from "@/lib/b2b-analytics";

export const dynamic = "force-dynamic";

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
  const token = cookies().get(ADMIN_SESSION_COOKIE)?.value;
  const isAuth = verifyAdminSessionToken(token);
  let initialReport: any = null;
  if (isAuth) {
    try {
      initialReport = loadB2BAnalyticsReport();
    } catch {
      initialReport = null;
    }
  }

  return (
    <AdminExecutiveShell
      initialSection="overview"
      initialAuthenticated={isAuth}
      initialReport={initialReport}
      contextNotice="Dashboard Analitik ML & Prediksi Permintaan bersifat internal khusus Manajemen / Admin. Pengunjung umum dapat mengakses Katalog & Studio di Beranda."
    />
  );
}
