import React from "react";
import { cookies } from "next/headers";
import AdminExecutiveShell from "@/components/admin/AdminExecutiveShell";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from "@/lib/admin-auth";
import { loadB2BAnalyticsReport } from "@/lib/b2b-analytics";

export const dynamic = "force-dynamic";

export default function AdminExecutivePage() {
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
      contextNotice="Portal Eksekutif BI & Analitik Internal hanya dapat diakses oleh manajemen / administrator terotorisasi."
    />
  );
}
