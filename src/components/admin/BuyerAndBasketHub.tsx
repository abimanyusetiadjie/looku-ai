"use client";

import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area,
  Cell,
  ReferenceLine,
} from "recharts";
import InfoTooltip from "@/components/InfoTooltip";

interface BuyerAndBasketHubProps {
  report: any;
}

const SEG_COLORS = ["#2563EB", "#60A5FA", "#94A3B8", "#CBD5E1"];

const LIGHT_TOOLTIP_STYLE = {
  backgroundColor: "#FFFFFF",
  border: "1px solid #E2E8F0",
  borderRadius: 12,
  color: "#0F172A",
  fontSize: 12,
  boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.08)",
};

const TOOLTIP_WRAPPER_STYLE: React.CSSProperties = { zIndex: 40, pointerEvents: "none" };

function fmtShortYm(ym: string) {
  const parts = String(ym || "").split("-");
  if (parts.length !== 2) return ym;
  const names = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return `${names[Number(parts[1]) - 1] || parts[1]} '${parts[0].slice(2)}`;
}

function truncLabel(s: string, max: number) {
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

export default function BuyerAndBasketHub({ report }: BuyerAndBasketHubProps) {
  const [subView, setSubView] = useState<"segments" | "basket" | "elasticity">("segments");
  const [ruleTab, setRuleTab] = useState<"dept" | "category" | "brand">("dept");

  const rfm = report?.buyerRfmSegmentation;
  const basket = report?.marketBasketAssociation;
  const elast = report?.categoryPriceElasticity;
  const cqr = report?.quantileConformalForecast;

  const rfmBarData = useMemo(() => {
    const segs = rfm?.segments || [];
    const shortMap: Record<string, string> = {
      "Champions & Power Buyers": "Power Buyers",
      "Loyal Active Repeaters": "Loyal Active",
      "Occasional & Warm Buyers": "Warm Buyers",
      "At-Risk / One-Time Buyers": "At-Risk / 1×",
    };
    return segs.map((s: any) => ({
      name: shortMap[s.segmentName] || s.segmentName.split(" ")[0],
      fullName: s.segmentName,
      PorsiPembeli: s.buyerSharePct,
      PorsiTransaksi: s.txSharePct,
    }));
  }, [rfm]);

  const cohortAreaData = useMemo(() => {
    const rows = rfm?.monthlyBuyerCohort || [];
    return rows.map((r: any) => ({
      ym: fmtShortYm(r.yearMonth),
      rawYm: r.yearMonth,
      RepeatBuyer: r.repeatBuyerTx,
      NewBuyer: r.newBuyerTx,
    }));
  }, [rfm]);

  const activeRules = useMemo(() => {
    if (!basket) return [];
    if (ruleTab === "category") return basket.categoryRules || [];
    if (ruleTab === "brand") return basket.brandCoPurchaseRules || [];
    return basket.departmentSlotRules || [];
  }, [basket, ruleTab]);

  const liftChartData = useMemo(() => {
    return activeRules.slice(0, 7).map((r: any) => {
      const ant = (r.antecedentLabel || r.antecedent || "").split(" (")[0];
      const cons = (r.consequentLabel || r.consequent || "").split(" (")[0];
      return {
        pair: `${truncLabel(ant, 12)} → ${truncLabel(cons, 12)}`,
        fullPair: `${ant} → ${cons}`,
        Lift: r.lift,
        confidencePct: r.confidencePct,
        buyers: r.coPurchaseBuyers,
      };
    });
  }, [activeRules]);

  const elastChartData = useMemo(() => {
    const rows = elast?.byCategory || [];
    const shortCat: Record<string, string> = {
      Bawahan: "Bawahan",
      "Sepatu & Footwear": "Sepatu",
      "Tas & Aksesoris": "Tas & Akses.",
      "Outerwear & Knitwear": "Outerwear",
      "Atasan & Dress": "Atasan",
    };
    return rows.map((r: any) => {
      const base = (r.label || r.category).split(" (")[0];
      return {
        name: shortCat[base] || truncLabel(base, 12),
        fullName: r.label || base,
        betaAbs: Number(Math.abs(r.betaLogPrice).toFixed(4)),
        betaRaw: r.betaLogPrice,
        lift10: r.simulated10PctDiscountLiftPct,
        ci: `[${r.ci95Low}, ${r.ci95High}]`,
      };
    });
  }, [elast]);

  if (!rfm) {
    return (
      <div className="rounded-xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-500">
        Data analitik pembeli belum tersedia.
      </div>
    );
  }

  const scope = rfm.datasetScope || {};
  const cqrTm = cqr?.testMetrics || {};

  return (
    <div className="space-y-6">
      {/* 4 Uniform Clean White KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-slate-200/80 p-4">
          <div className="text-xs text-slate-500">
            Pembeli Terverifikasi
            <InfoTooltip
              term="Segmentasi RFE-Tenure (Zero PII)"
              explanation="Dihitung murni dari perilaku user_id terverifikasi (Recency, Frequency, Masa Aktif) tanpa data pribadi sensitif."
              align="left"
            />
          </div>
          <div className="font-mono font-semibold text-2xl text-slate-900 mt-1 tabular-nums">
            {Number(scope.uniqueVerifiedBuyers || 0).toLocaleString("id-ID")}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            <span className="font-medium text-blue-600">{scope.repeatBuyersPct}%</span> repeat buyers
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200/80 p-4">
          <div className="text-xs text-slate-500">Kontribusi Power Buyers</div>
          <div className="font-mono font-semibold text-2xl text-slate-900 mt-1 tabular-nums">
            {rfm.segments?.[0]?.txSharePct ?? 52.2}%
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Dari hanya <span className="font-medium text-slate-800">{rfm.segments?.[0]?.buyerSharePct ?? 13.0}%</span> pembeli teratas
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200/80 p-4">
          <div className="text-xs text-slate-500">
            Lift Bundling Tertinggi
            <InfoTooltip
              term="Apriori Lift"
              explanation="Lift > 1,0 menandakan dua produk jauh lebih sering dibeli bersamaan dibanding kebetulan."
            />
          </div>
          <div className="font-mono font-semibold text-2xl text-slate-900 mt-1 tabular-nums">
            {basket?.brandCoPurchaseRules?.[0]?.lift ?? basket?.departmentSlotRules?.[0]?.lift ?? 3.661}×
          </div>
          <div className="text-[11px] text-slate-500 mt-1 truncate">
            {basket?.brandCoPurchaseRules?.[0]
              ? `${basket.brandCoPurchaseRules[0].antecedent} → ${basket.brandCoPurchaseRules[0].consequent}`
              : `${basket?.departmentSlotRules?.[0]?.antecedent} → ${basket?.departmentSlotRules?.[0]?.consequent}`}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200/80 p-4">
          <div className="text-xs text-slate-500">
            Cakupan CQR (Target 80%)
            <InfoTooltip
              term="Split Conformal CQR (P10–P90)"
              explanation="Kalibrasi interval prediksi permintaan agar ~80% realisasi permintaan jatuh dalam rentang P10–P90."
              align="right"
            />
          </div>
          <div className="font-mono font-semibold text-2xl text-slate-900 mt-1 tabular-nums">
            {cqrTm.cqrCoveragePct ?? 79.78}%
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Naik dari {cqrTm.rawQuantileCoveragePct ?? 71.69}% mentah
          </div>
        </div>
      </div>

      {/* Focused 3-Pill Switcher (1 Screen = 1 Analytical Focus) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/80">
          {(
            [
              { id: "segments", label: "Segmen Pembeli" },
              { id: "basket", label: "Pasangan Bundling" },
              { id: "elasticity", label: "Diskon & CQR" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                subView === tab.id
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-[11px] font-mono text-slate-500">
          Silhouette k=4: {rfm.silhouetteScore} · Zero PII
        </span>
      </div>

      {/* VIEW 1: SEGMEN PEMBELI */}
      {subView === "segments" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <div className="rounded-xl bg-white border border-slate-200/80 p-5 space-y-3">
              <div>
                <h3 className="font-semibold text-sm text-slate-900">
                  Porsi Pembeli vs Volume Transaksi (%)
                </h3>
                <p className="text-xs text-slate-500">
                  Perbandingan jumlah pembeli dengan kontribusi total belanja per segmen.
                </p>
              </div>
              <div style={{ width: "100%", height: 255 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rfmBarData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                    <XAxis dataKey="name" interval={0} tick={{ fontSize: 11, fill: "#64748B" }} axisLine={{ stroke: "#F1F5F9" }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                    <Tooltip formatter={(v: any) => `${v}%`} contentStyle={LIGHT_TOOLTIP_STYLE} wrapperStyle={TOOLTIP_WRAPPER_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="PorsiPembeli" name="Porsi Pembeli (%)" fill="#CBD5E1" radius={[5, 5, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="PorsiTransaksi" name="Porsi Transaksi (%)" fill="#2563EB" radius={[5, 5, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-slate-200/80 p-5 space-y-3">
              <div>
                <h3 className="font-semibold text-sm text-slate-900">
                  Tren Transaksi Repeat vs Pembeli Baru (38 Bulan)
                </h3>
                <p className="text-xs text-slate-500">
                  Komposisi retensi bulanan dari 16.326 transaksi terverifikasi.
                </p>
              </div>
              <div style={{ width: "100%", height: 255 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cohortAreaData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                    <XAxis dataKey="ym" tick={{ fontSize: 10.5, fill: "#64748B" }} interval={5} axisLine={{ stroke: "#F1F5F9" }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={LIGHT_TOOLTIP_STYLE} wrapperStyle={TOOLTIP_WRAPPER_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area type="monotone" dataKey="RepeatBuyer" stackId="1" name="Repeat Buyer" stroke="#2563EB" fill="#2563EB" fillOpacity={0.22} />
                    <Area type="monotone" dataKey="NewBuyer" stackId="1" name="Pembeli Baru" stroke="#94A3B8" fill="#CBD5E1" fillOpacity={0.35} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-white border border-slate-200/80 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100">
              <h3 className="font-semibold text-sm text-slate-900">Profil 4 Segmen Pembeli</h3>
            </div>
            <div className="sm:hidden px-4 py-1.5 bg-slate-50 border-b border-slate-100 text-[10px] font-mono text-slate-500 print:hidden">
              ← Geser tabel ke kanan →
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200/70 text-[11px] font-medium text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Segmen</th>
                    <th className="py-3 px-3 text-right">Pembeli</th>
                    <th className="py-3 px-3 text-right">Transaksi</th>
                    <th className="py-3 px-3 text-right">Med. Freq</th>
                    <th className="py-3 px-3 text-right">Rating</th>
                    <th className="py-3 px-4">Rekomendasi Strategi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(rfm.segments || []).map((s: any, i: number) => (
                    <tr key={s.clusterId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-medium text-slate-900">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: SEG_COLORS[i % SEG_COLORS.length] }} />
                          <span>{s.segmentName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700">
                        {s.buyerCount.toLocaleString("id-ID")} <span className="text-slate-400">({s.buyerSharePct}%)</span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900">
                        {s.txCount.toLocaleString("id-ID")} <span className="text-blue-600">({s.txSharePct}%)</span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700">{s.medianFrequency}×</td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700">★ {s.meanRating}</td>
                      <td className="py-3 px-4 text-[11px] text-slate-600 max-w-sm">{s.b2bStrategy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: PASANGAN BUNDLING (APRIORI) */}
      {subView === "basket" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-5 rounded-xl bg-white border border-slate-200/80 p-5 space-y-4">
            <div>
              <h3 className="font-semibold text-sm text-slate-900">
                Skor Lift Pasangan Produk
                <InfoTooltip
                  term="Apriori Lift"
                  explanation="Nilai Lift > 1,0 menunjukkan pasangan produk cocok dijadikan paket bundling."
                  align="left"
                />
              </h3>
              <p className="text-xs text-slate-500">Pilih level analisis pasangan pembelian bersama.</p>
            </div>
            <div className="inline-flex p-1 rounded-lg bg-slate-100 border border-slate-200/70">
              {(
                [
                  { id: "dept", label: "Departemen" },
                  { id: "category", label: "Kategori" },
                  { id: "brand", label: "Merek" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRuleTab(t.id)}
                  className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    ruleTab === t.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div style={{ width: "100%", height: 255 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={liftChartData} layout="vertical" margin={{ top: 6, right: 16, left: 6, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10.5, fill: "#64748B" }} axisLine={{ stroke: "#F1F5F9" }} tickLine={false} />
                  <YAxis type="category" dataKey="pair" width={145} tick={{ fontSize: 10.5, fill: "#1E293B" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    wrapperStyle={TOOLTIP_WRAPPER_STYLE}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const row = payload[0].payload;
                      return (
                        <div className="rounded-xl bg-white text-slate-900 px-3.5 py-2.5 shadow-lg border border-slate-200 text-xs max-w-[260px]">
                          <div className="font-semibold text-slate-900 mb-1">{row.fullPair}</div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-500">Lift Apriori</span>
                            <span className="font-mono font-semibold text-blue-700">{row.Lift}×</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-500">Confidence</span>
                            <span className="font-mono">{row.confidencePct}%</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-500">Pembeli Bersama</span>
                            <span className="font-mono">{row.buyers} pembeli</span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <ReferenceLine x={1.0} stroke="#94A3B8" strokeDasharray="3 3" />
                  <Bar dataKey="Lift" name="Lift" fill="#2563EB" radius={[0, 5, 5, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="xl:col-span-7 rounded-xl bg-white border border-slate-200/80 overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-100">
              <h3 className="font-semibold text-sm text-slate-900">Aturan Pembelian Bersama (Apriori)</h3>
              <p className="text-xs text-slate-500">Dasar rekomendasi paket bundling lintas item.</p>
            </div>
            <div className="sm:hidden px-4 py-1.5 bg-slate-50 border-b border-slate-100 text-[10px] font-mono text-slate-500 print:hidden">
              ← Geser tabel ke kanan →
            </div>
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200/70 text-[11px] font-medium text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4">Jika Membeli</th>
                    <th className="py-2.5 px-3">Sering Membeli</th>
                    <th className="py-2.5 px-3 text-right">Pembeli</th>
                    <th className="py-2.5 px-3 text-right">Confidence</th>
                    <th className="py-2.5 px-4 text-right">Lift</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeRules.slice(0, 8).map((r: any, idx: number) => (
                    <tr key={`${r.antecedent}-${r.consequent}-${idx}`} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {(r.antecedentLabel || r.antecedent).split(" (")[0]}
                      </td>
                      <td className="py-2.5 px-3 text-blue-700 font-medium">
                        {(r.consequentLabel || r.consequent).split(" (")[0]}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-600">{r.coPurchaseBuyers}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-800">{r.confidencePct}%</td>
                      <td className="py-2.5 px-4 text-right font-mono">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700">
                          {r.lift}×
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: DISKON & CQR */}
      {subView === "elasticity" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 rounded-xl bg-white border border-slate-200/80 p-5 space-y-3">
            <div>
              <h3 className="font-semibold text-sm text-slate-900">
                Sensitivitas Diskon per Kategori (Elastisitas |β|)
              </h3>
              <p className="text-xs text-slate-500">
                5/5 kategori signifikan (95% CI). Semakin tinggi batang, semakin responsif terhadap diskon.
              </p>
            </div>
            <div style={{ width: "100%", height: 245 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={elastChartData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="name" interval={0} tick={{ fontSize: 11, fill: "#64748B" }} axisLine={{ stroke: "#F1F5F9" }} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    wrapperStyle={TOOLTIP_WRAPPER_STYLE}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const row = payload[0].payload;
                      return (
                        <div className="rounded-xl bg-white text-slate-900 px-3.5 py-2.5 shadow-lg border border-slate-200 text-xs max-w-[260px]">
                          <div className="font-semibold text-slate-900 mb-1">{row.fullName}</div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-500">Elastisitas β</span>
                            <span className="font-mono font-semibold text-blue-700">{row.betaRaw}</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-500">Lift Diskon 10%</span>
                            <span className="font-mono font-semibold text-slate-900">+{row.lift10}%</span>
                          </div>
                          <div className="flex justify-between gap-4 text-[11px] text-slate-500 mt-0.5">
                            <span>95% CI</span>
                            <span className="font-mono">{row.ci}</span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="betaAbs" name="Elastisitas |β|" fill="#2563EB" radius={[5, 5, 0, 0]} maxBarSize={36}>
                    {elastChartData.map((entry: any, idx: number) => (
                      <Cell key={entry.name} fill={idx < 2 ? "#2563EB" : "#CBD5E1"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200/70 rounded-lg p-3">
              <strong className="text-slate-900">Ringkasan Aksi:</strong> Prioritaskan promo diskon pada <b>Bawahan</b> (+8,15%) &amp; <b>Sepatu</b> (+7,76%); pertahankan margin penuh pada <b>Atasan &amp; Dress</b> (+2,78%).
            </p>
          </div>

          <div className="xl:col-span-5 rounded-xl bg-white border border-slate-200/80 p-5 space-y-4">
            <div>
              <h3 className="font-semibold text-sm text-slate-900">
                Kalibrasi Ketidakpastian CQR (P10–P90)
              </h3>
              <p className="text-xs text-slate-500">
                Cakupan uji naik dari {cqrTm.rawQuantileCoveragePct}% menjadi <b>{cqrTm.cqrCoveragePct}%</b> (target 80%).
              </p>
            </div>
            <div className="space-y-2">
              {(cqr?.byCategory || []).map((c: any) => (
                <div
                  key={c.category}
                  className="rounded-lg bg-slate-50 border border-slate-200/60 px-3.5 py-2.5 flex items-center justify-between text-xs"
                >
                  <span className="font-medium text-slate-800">{c.label.split(" (")[0]}</span>
                  <span className="font-mono text-xs font-semibold text-blue-700">{c.cqrCoveragePct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
