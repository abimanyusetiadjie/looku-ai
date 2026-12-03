import React from "react";
import AdminExecutiveShell from "@/components/admin/AdminExecutiveShell";

export default function AdminExecutivePage() {
  return (
    <AdminExecutiveShell
      initialSection="overview"
      contextNotice="Portal Eksekutif BI & Analitik Internal hanya dapat diakses oleh manajemen / administrator terotorisasi."
    />
  );
}
