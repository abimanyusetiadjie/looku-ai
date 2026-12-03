"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, LogOut, ShieldCheck } from "lucide-react";
import AdminLoginView from "@/components/admin/AdminLoginView";

interface AdminAuthGateProps {
  children: React.ReactNode;
  contextNotice?: string;
  showExecutiveTopBar?: boolean;
  pageTitle?: string;
}

export default function AdminAuthGate({
  children,
  contextNotice,
  showExecutiveTopBar = false,
  pageTitle = "Dashboard Internal",
}: AdminAuthGateProps) {
  const [checked, setChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/admin/auth", { cache: "no-store" });
        const data = await res.json();
        if (active && res.ok && data?.authenticated) {
          setAuthenticated(true);
        }
      } catch {
        // remain unauthenticated
      } finally {
        if (active) setChecked(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/auth", { method: "DELETE" });
    } finally {
      setAuthenticated(false);
    }
  };

  if (!checked) {
    return (
      <div className="min-h-screen bg-[#FAF9F7] flex flex-col items-center justify-center gap-3">
        <div className="w-7 h-7 border-2 border-[#141414] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-[#66635E]">Memverifikasi otorisasi portal internal...</p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <AdminLoginView
        onSuccess={() => setAuthenticated(true)}
        contextNotice={contextNotice}
      />
    );
  }

  return (
    <>
      {showExecutiveTopBar && (
        <div className="sticky top-0 z-40 bg-[#141414] text-white border-b border-white/10">
          <div className="max-w-[1360px] mx-auto px-5 sm:px-8 h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-white/80 hover:text-white transition-colors shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Portal Eksekutif BI</span>
              </Link>
              <span className="text-white/25">/</span>
              <span className="text-xs font-semibold text-white truncate">{pageTitle}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] text-[#A7E0BE]">
                <ShieldCheck className="w-3 h-3" />
                Admin Aktif
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="h-8 px-3 rounded-lg bg-white/10 hover:bg-red-500/20 text-xs text-white/80 hover:text-red-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {children}
    </>
  );
}
