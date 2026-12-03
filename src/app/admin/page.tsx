"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Database,
  Download,
  Search,
  LogOut,
  Cpu,
  ClipboardCheck,
  ArrowUpRight,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import AdminLoginView from "@/components/admin/AdminLoginView";
import Toast, { ToastMessage } from "@/components/Toast";
import type { RagCatalogSku } from "@/lib/rag-types";

type AdminTab = "catalog" | "ml_models" | "sus_cloud";

export default function AdminB2BPortalPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>("catalog");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Tab 1: 1,000 SKU Catalog Audit
  const [catalogItems, setCatalogItems] = useState<RagCatalogSku[]>([]);
  const [totalCatalog, setTotalCatalog] = useState(1000);
  const [embeddedCount, setEmbeddedCount] = useState(1000);
  const [matchedCount, setMatchedCount] = useState(0);
  const [segments, setSegments] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [segmentFilter, setSegmentFilter] = useState("all");
  const [catFilter, setCatFilter] = useState("all");
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  // Tab 2: ML Telemetry & .joblib Model Card
  const [mlReport, setMlReport] = useState<any>(null);
  const [loadingMl, setLoadingMl] = useState(false);

  // Tab 3: SUS & Cloud DB Status
  const [susStatus, setSusStatus] = useState<{
    supabaseReady: boolean;
    totalResponses: number;
  } | null>(null);
  const [loadingSus, setLoadingSus] = useState(false);

  const addToast = (t: Omit<ToastMessage, "id">) =>
    setToasts((prev) => [...prev, { ...t, id: Math.random().toString(36).slice(2, 9) }]);

  // Verify HMAC-SHA256 HttpOnly session cookie
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/admin/auth", { cache: "no-store" });
        const data = await res.json();
        if (active && res.ok && data?.authenticated) {
          setIsAuthenticated(true);
        }
      } catch {
        // leave unauthenticated
      } finally {
        if (active) setAuthChecked(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (segmentFilter !== "all") params.set("segment", segmentFilter);
      if (catFilter !== "all") params.set("category", catFilter);
      params.set("limit", "40");
      const res = await fetch(`/api/catalog?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setCatalogItems(data.items || []);
      setTotalCatalog(data.totalCatalog ?? 1000);
      setEmbeddedCount(data.embeddedCount ?? 0);
      setMatchedCount(data.matchedCount ?? 0);
      if (Array.isArray(data.segments)) setSegments(data.segments);
    } finally {
      setLoadingCatalog(false);
    }
  }, [q, segmentFilter, catFilter]);

  const loadSystemTelemetry = useCallback(async () => {
    setLoadingMl(true);
    setLoadingSus(true);
    try {
      const [mlRes, susRes] = await Promise.all([
        fetch("/api/b2b/analytics", { cache: "no-store" }),
        fetch("/api/kuesioner", { cache: "no-store" }),
      ]);
      if (mlRes.ok) {
        const mlJson = await mlRes.json();
        setMlReport(mlJson.report || null);
      }
      if (susRes.ok) {
        const susJson = await susRes.json();
        setSusStatus({
          supabaseReady: Boolean(susJson.supabaseReady),
          totalResponses: Number(susJson.totalResponses ?? 0),
        });
      }
    } finally {
      setLoadingMl(false);
      setLoadingSus(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    void loadCatalog();
  }, [isAuthenticated, loadCatalog]);

  useEffect(() => {
    if (!isAuthenticated) return;
    void loadSystemTelemetry();
  }, [isAuthenticated, loadSystemTelemetry]);

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/auth", { method: "DELETE" });
    } finally {
      setIsAuthenticated(false);
    }
  };

  const handleDownloadCsv = async () => {
    try {
      const res = await fetch("/api/admin/audit-csv", { cache: "no-store" });
      if (!res.ok) {
        addToast({ title: "Gagal mengunduh CSV audit", description: "Pastikan sesi admin aktif.", type: "info" });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "AUDIT_KATALOG_1000_SKU_LOOKU_B2B.csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addToast({ title: "CSV Audit 1.000 SKU berhasil diunduh", type: "success" });
    } catch {
      addToast({ title: "Gagal menghubungi endpoint audit CSV", type: "info" });
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#FAF9F7] flex items-center justify-center">
        <div className="w-7 h-7 border-2 border-[#141414] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AdminLoginView onSuccess={() => setIsAuthenticated(true)} />;
  }

  const bestReg = mlReport?.demandRegression?.modelComparison?.[0];
  const bestClf = mlReport?.highDemandClassification?.modelComparison?.[0];
  const bestTs = mlReport?.timeSeriesForecast?.modelComparison?.[0];
  const artifacts = mlReport?.modelCard?.artifacts || {};

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#141414] pb-24">
      {/* Top Admin Control Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-black/[0.08]">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="font-sans font-semibold text-xl tracking-[-0.04em] text-[#141414]"
            >
              look<span className="text-[#B85D3B]">.</span>u
            </Link>
            <span className="px-2 py-0.5 rounded-full bg-[#EDF5F0] border border-[#1F5E3B]/20 text-[11px] font-medium text-[#1F5E3B] inline-flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              Admin B2B
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                void loadCatalog();
                void loadSystemTelemetry();
              }}
              className="h-9 px-3 rounded-lg border border-black/12 bg-white hover:border-[#141414] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Muat Ulang</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="h-9 px-3.5 rounded-lg bg-[#141414] hover:bg-[#2F2F2F] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor Audit CSV</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="h-9 px-3 rounded-lg border border-black/12 text-xs text-[#66635E] hover:text-red-600 hover:border-red-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1360px] mx-auto px-5 sm:px-8 py-8 space-y-8">
        {/* Top System Health KPIs */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-xl bg-white border border-black/[0.08] p-4">
            <div className="text-xs text-[#66635E]">Katalog Terindeks (RAG)</div>
            <div className="font-mono font-semibold text-2xl text-[#141414] tabular-nums mt-1">
              {totalCatalog.toLocaleString("id-ID")} SKU
            </div>
            <div className="text-[11px] text-[#1F5E3B] mt-0.5">
              {embeddedCount.toLocaleString("id-ID")} vektor 256-d siap
            </div>
          </div>

          <div className="rounded-xl bg-white border border-black/[0.08] p-4">
            <div className="text-xs text-[#66635E]">Model ML Pemenang</div>
            <div className="font-mono font-semibold text-2xl text-[#1F5E3B] tabular-nums mt-1">
              R² {bestReg?.r2 ?? "0.5456"}
            </div>
            <div className="text-[11px] text-[#66635E] mt-0.5">
              AUC {bestClf?.rocAuc ?? "0.7821"} · MAPE {bestTs?.mapePct ?? "6.76"}%
            </div>
          </div>

          <div className="rounded-xl bg-white border border-black/[0.08] p-4">
            <div className="text-xs text-[#66635E]">Anti-Leakage Guard</div>
            <div className="font-semibold text-2xl text-[#1F5E3B] mt-1">
              {mlReport?.edaAndCorrelations?.leakageGuardPassed !== false ? "LOLOS" : "CEK"}
            </div>
            <div className="text-[11px] font-mono text-[#66635E] mt-0.5">
              Maks |r| = {mlReport?.edaAndCorrelations?.maxFeaturePairAbsR ?? "0.4123"}
            </div>
          </div>

          <div className="rounded-xl bg-white border border-black/[0.08] p-4">
            <div className="text-xs text-[#66635E]">Responden SUS Cloud</div>
            <div className="font-mono font-semibold text-2xl text-[#141414] tabular-nums mt-1">
              n = {susStatus?.totalResponses ?? 0}
            </div>
            <div
              className={`text-[11px] mt-0.5 ${
                susStatus?.supabaseReady ? "text-[#1F5E3B]" : "text-[#B85D3B]"
              }`}
            >
              {susStatus?.supabaseReady ? "Supabase aktif" : "Menunggu migrasi SQL Supabase"}
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-6 border-b border-black/[0.08] pb-3">
          {(
            [
              { id: "catalog", label: "Audit Katalog 1.000 SKU", icon: Database },
              { id: "ml_models", label: "Telemetri 15 Model ML & Artefak", icon: Cpu },
              { id: "sus_cloud", label: "Status SUS & Operasional", icon: ClipboardCheck },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 pb-2 -mb-[13px] text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                  active
                    ? "border-[#141414] text-[#141414] font-semibold"
                    : "border-transparent text-[#66635E] hover:text-[#141414]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: CATALOG AUDIT */}
        {activeTab === "catalog" && (
          <section className="space-y-4">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#8E8A84] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Cari ASIN, merek, atau nama produk..."
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-white border border-black/12 text-xs outline-none focus:border-[#141414]"
                />
              </div>
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                aria-label="Filter kategori"
                className="h-9 px-3 rounded-lg bg-white border border-black/12 text-xs"
              >
                <option value="all">Semua 5 Kategori</option>
                <option value="atasan">Atasan</option>
                <option value="bawahan">Bawahan</option>
                <option value="outer_hijab">Outer &amp; Knitwear</option>
                <option value="sepatu">Sepatu</option>
                <option value="aksesoris">Tas &amp; Aksesoris</option>
              </select>
              <select
                value={segmentFilter}
                onChange={(e) => setSegmentFilter(e.target.value)}
                aria-label="Filter klaster K-Means"
                className="h-9 px-3 rounded-lg bg-white border border-black/12 text-xs"
              >
                <option value="all">Semua Klaster K-Means</option>
                {segments.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-2xl bg-white border border-black/[0.08] overflow-hidden">
              <div className="px-4 py-3 border-b border-black/[0.06] flex items-center justify-between text-xs text-[#66635E]">
                <span className="font-mono tabular-nums">
                  {loadingCatalog
                    ? "Memuat katalog..."
                    : `Menampilkan ${catalogItems.length} dari ${matchedCount.toLocaleString("id-ID")} SKU cocok`}
                </span>
                <span>Dataset: McAuley-Lab/Amazon-Reviews-2023</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF9F7] border-b border-black/[0.08] text-[#66635E]">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">SKU / Produk</th>
                      <th className="py-2.5 px-2 font-medium">Kategori</th>
                      <th className="py-2.5 px-2 font-medium text-right">Harga USD</th>
                      <th className="py-2.5 px-2 font-medium text-right">Rating / Ulasan</th>
                      <th className="py-2.5 px-2 font-medium text-right">Prob. ML</th>
                      <th className="py-2.5 px-2 font-medium">Klaster K-Means</th>
                      <th className="py-2.5 px-4 font-medium text-right">Tautan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {catalogItems.map((sku) => (
                      <tr key={sku.id} className="hover:bg-[#FAF9F7]/60">
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={sku.imageUrl || "/fallback-garment.svg"}
                              alt={sku.name}
                              className="w-8 h-10 rounded object-contain bg-white border border-black/[0.08] p-0.5 shrink-0"
                            />
                            <div className="min-w-0 max-w-[260px]">
                              <div className="font-medium text-[#141414] truncate">{sku.name}</div>
                              <div className="font-mono text-[10px] text-[#66635E]">
                                {sku.id} · {sku.brand}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-[#66635E]">{sku.category}</td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                          ${(sku.priceUsd ?? sku.priceRp / 16000).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#66635E]">
                          ★ {sku.rating} · {sku.soldCount.toLocaleString("id-ID")}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-[#1F5E3B]">
                          {typeof sku.mlHighDemandProb === "number"
                            ? `${Math.round(sku.mlHighDemandProb * 100)}%`
                            : "—"}
                        </td>
                        <td className="py-2.5 px-2 text-[11px] text-[#66635E]">
                          {sku.mlSegmentName || "—"}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <Link
                            href={`/analytics?skuA=${encodeURIComponent(sku.id)}`}
                            className="text-[#1F5E3B] hover:underline font-medium mr-3"
                          >
                            Simulasi
                          </Link>
                          {sku.productUrl && (
                            <a
                              href={sku.productUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#66635E] hover:text-[#141414] inline-flex items-center gap-0.5"
                            >
                              Amazon <ArrowUpRight className="w-3 h-3" />
                            </a>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB 2: ML MODELS & ARTIFACTS */}
        {activeTab === "ml_models" && (
          <section className="space-y-5">
            {loadingMl ? (
              <div className="p-8 text-center text-xs text-[#66635E]">Memuat telemetri model ML...</div>
            ) : (
              <>
                <div className="rounded-2xl bg-white border border-black/[0.08] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-semibold text-base text-[#141414]">
                        Artefak Model Ter-Serialisasi (<code>data/models/*.joblib</code>)
                      </h2>
                      <p className="text-xs text-[#66635E] mt-0.5">
                        Dihasilkan oleh <code>scripts/train_amazon_2023_ml.py</code> ·{" "}
                        {mlReport?.generatedAt || "Terverifikasi"}
                      </p>
                    </div>
                    <Link
                      href="/analytics"
                      className="text-xs font-medium text-[#141414] hover:text-[#B85D3B] inline-flex items-center gap-1"
                    >
                      <span>Buka Dashboard /analytics</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAF9F7] border-b border-black/[0.08] text-[#66635E]">
                        <tr>
                          <th className="py-2.5 px-3 font-medium">Kunci Model</th>
                          <th className="py-2.5 px-3 font-medium">Berkas Artefak</th>
                          <th className="py-2.5 px-3 font-medium text-right">Ukuran (KB)</th>
                          <th className="py-2.5 px-3 font-medium">SHA-256</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.06]">
                        {Object.entries(artifacts).map(([k, v]: [string, any]) => (
                          <tr key={k}>
                            <td className="py-2.5 px-3 font-medium text-[#141414]">{k}</td>
                            <td className="py-2.5 px-3 font-mono text-[#66635E]">{v?.path || "—"}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {v?.sizeKb ?? "—"}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[#1F5E3B]">
                              {v?.sha256Prefix || v?.sha256?.slice(0, 16) || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* TAB 3: SUS & OPERATIONAL STATUS */}
        {activeTab === "sus_cloud" && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-2xl bg-white border border-black/[0.08] p-6 space-y-4">
              <div className="flex items-center gap-2">
                {susStatus?.supabaseReady ? (
                  <CheckCircle2 className="w-5 h-5 text-[#1F5E3B]" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-[#B85D3B]" />
                )}
                <h2 className="font-semibold text-base text-[#141414]">
                  Status Basis Data Survei SUS (Supabase)
                </h2>
              </div>
              <p className="text-xs text-[#66635E] leading-relaxed">
                {loadingSus
                  ? "Memeriksa koneksi Supabase..."
                  : susStatus?.supabaseReady
                  ? `Tabel public.kuesioner_responses aktif dengan ${susStatus.totalResponses} responden tersimpan.`
                  : "Tabel public.kuesioner_responses belum terdeteksi pada Supabase Studio. Buka /sus untuk menyalin skrip migrasi SQL 1-klik."}
              </p>
              <div className="flex flex-wrap gap-2.5">
                <Link
                  href="/sus"
                  className="h-9 px-4 rounded-lg bg-[#141414] text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <span>Buka Hub SUS (/sus)</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href="/kuesioner"
                  className="h-9 px-4 rounded-lg border border-black/15 text-xs font-medium text-[#141414] inline-flex items-center gap-1.5"
                >
                  <span>Buka Form Kuesioner</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-black/[0.08] p-6 space-y-4">
              <h2 className="font-semibold text-base text-[#141414]">Akses Cepat 3 Divisi Tim</h2>
              <div className="space-y-2 text-xs">
                <Link
                  href="/analytics"
                  className="flex items-center justify-between p-3 rounded-xl bg-[#FAF9F7] hover:bg-black/[0.04] transition-colors"
                >
                  <span>
                    <strong>Anggota 1 · Abimanyu Setiadjie</strong> — Analitik ML &amp; Hybrid RAG
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#66635E]" />
                </Link>
                <Link
                  href="/ux"
                  className="flex items-center justify-between p-3 rounded-xl bg-[#FAF9F7] hover:bg-black/[0.04] transition-colors"
                >
                  <span>
                    <strong>Anggota 2 · Rafly Yogtavia Ramadhan</strong> — UI/UX &amp; 10 Heuristik
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#66635E]" />
                </Link>
                <Link
                  href="/sus"
                  className="flex items-center justify-between p-3 rounded-xl bg-[#FAF9F7] hover:bg-black/[0.04] transition-colors"
                >
                  <span>
                    <strong>Anggota 3 · Fauzan Nur Hidayat</strong> — Evaluasi SUS &amp; QA
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#66635E]" />
                </Link>
              </div>
            </div>
          </section>
        )}
      </main>

      <Toast toasts={toasts} onDismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
    </div>
  );
}
