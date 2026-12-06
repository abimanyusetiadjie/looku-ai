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
  PieChart,
  Pie,
} from "recharts";
import InfoTooltip from "@/components/InfoTooltip";

interface BuyerAndBasketHubProps {
  report: any;
}

const SEG_COLORS = ["#0F766E", "#4E79A7", "#A8A29E", "#C84B31"];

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
      "Power Buyers & Champions": "Power Buyers",
      "Champions & Power Buyers": "Power Buyers",
      "Active Loyal Repeaters": "Loyal Active",
      "Loyal Active Repeaters": "Loyal Active",
      "Dormant & Occasional Buyers": "Dormant",
      "Occasional & Warm Buyers": "Warm",
      "Critical / Quality-Sensitive Buyers": "Kritis",
      "At-Risk / One-Time Buyers": "At-Risk",
    };
    return segs.map((s: any, idx: number) => ({
      name: shortMap[s.segmentName] || s.segmentName.split(" ")[0],
      fullName: s.segmentName,
      PorsiPembeli: s.buyerSharePct,
      PorsiTransaksi: s.txSharePct,
      txCount: s.txCount,
      buyerCount: s.buyerCount,
      fill: SEG_COLORS[idx % SEG_COLORS.length],
    }));
  }, [rfm]);

  const ratingBars = useMemo(() => {
    return (rfm?.reviewQualitySignals?.ratingDistribution || []).map((r: any) => ({
      starLabel: `${r.star}★`,
      star: r.star,
      sharePct: r.sharePct,
      txCount: r.txCount,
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
        significant: Boolean(r.significant95Pct ?? r.statisticallySignificant),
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
  const topRule =
    basket?.departmentSlotRules?.[0] ||
    basket?.brandCoPurchaseRules?.[0] ||
    basket?.categoryRules?.[0] ||
    null;
  const topElastRows = (elast?.byCategory || []).slice(0, 2);
  const leastElastRow = (elast?.byCategory || [])[(elast?.byCategory || []).length - 1];

  return (
    <div className="space-y-4">
      {/* Compact Power BI Ticker Strip + 3-Pill Focus Switcher (Zero Giant Metric Boxes) */}
      <div className="rounded-xl bg-white border border-slate-200/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200/80">
          {(
            [
              { id: "segments", label: "Segmen & Kohort" },
              { id: "basket", label: "Afinitas Co-Review" },
              { id: "elasticity", label: "Sensitivitas Harga & CQR" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                subView === tab.id
                  ? "bg-zinc-900 text-white font-semibold shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
          <span>
            Panel:{" "}
            <b className="font-mono text-slate-900">
              {Number(scope.uniqueVerifiedBuyers || 0).toLocaleString("id-ID")} user_id
            </b>{" "}
            <span className="text-teal-700 font-mono">({scope.repeatBuyersPct}% multi)</span>
            <InfoTooltip
              term="Panel RFE-Tenure (Zero PII)"
              explanation="Panel 2.738 user_id pengulas aktif terurut kontigu di Amazon-2023 (bukan sampel acak populasi umum); mencerminkan intensitas ulasan berulang dalam panel."
            />
          </span>
          <span className="text-slate-300 hidden sm:inline">|</span>
          <span>
            Power Reviewers: <b className="font-mono text-teal-700">{rfm.segments?.[0]?.txSharePct ?? 0}%</b>
          </span>
          <span className="text-slate-300 hidden sm:inline">|</span>
          <span>
            Lift Fisher: <b className="font-mono text-slate-900">{topRule ? `${topRule.lift}×` : "—"}</b>
          </span>
          <span className="text-slate-300 hidden sm:inline">|</span>
          <span>
            CQR Pre-Launch: <b className="font-mono text-slate-900">{cqrTm.cqrCoveragePct ?? "—"}%</b>{" "}
            <span className="text-slate-400 font-mono">(Sil {rfm.silhouetteScore})</span>
          </span>
        </div>
      </div>

      {/* VIEW 1: SEGMEN PENGULAS — 4-CHART POWER BI VISUAL GRID */}
      {subView === "segments" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
            {/* Chart 1: Donut Distribusi Ulasan 4 Segmen RFE */}
            <div className="xl:col-span-4 rounded-xl bg-white border border-slate-200/80 p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div>
                <h3 className="font-semibold text-[13.5px] text-slate-900">
                  Persentase Kontribusi Ulasan per Segmen RFE
                </h3>
                <p className="text-[11px] text-slate-500">
                  13% Power Reviewers menyumbang 52,2% dari total 16.326 ulasan.
                </p>
              </div>
              <div className="relative h-[185px]">
                <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center text-center">
                  <div className="font-mono font-bold text-xl text-teal-700 tabular-nums leading-tight">
                    {rfm.segments?.[0]?.txSharePct ?? 52.2}%
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 font-medium">
                    Power Share
                  </div>
                </div>
                <div className="relative z-10 w-full h-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={rfmBarData}
                        dataKey="txCount"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={2.5}
                        stroke="none"
                      >
                        {rfmBarData.map((entry: any) => (
                          <Cell key={entry.fullName} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip
                        allowEscapeViewBox={{ x: true, y: true }}
                        wrapperStyle={{ zIndex: 50, pointerEvents: "none" }}
                        content={({ active, payload }) => {
                          if (!active || !payload || !payload.length) return null;
                          const r = payload[0].payload;
                          return (
                            <div className="rounded-xl bg-white text-slate-900 px-3 py-2 shadow-xl border border-slate-200 text-xs min-w-[205px]">
                              <div className="font-semibold text-slate-900 mb-1">{r.fullName}</div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-500">Ulasan</span>
                                <span className="font-mono font-semibold text-teal-700">
                                  {Number(r.txCount).toLocaleString("id-ID")} ({r.PorsiTransaksi}%)
                                </span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-500">Pengulas</span>
                                <span className="font-mono">
                                  {Number(r.buyerCount).toLocaleString("id-ID")} ({r.PorsiPembeli}%)
                                </span>
                              </div>
                            </div>
                          );
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                {rfmBarData.map((s: any) => (
                  <div key={s.fullName} className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-md bg-slate-50 border border-slate-200/60">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.fill }} />
                      <span className="truncate text-slate-700">{s.name}</span>
                    </span>
                    <span className="font-mono font-semibold text-slate-900 shrink-0">{s.PorsiTransaksi}%</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Chart 2: Grouped Bar Porsi Pengulas vs Volume Ulasan */}
            <div className="xl:col-span-4 rounded-xl bg-white border border-slate-200/80 p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div>
                <h3 className="font-semibold text-[13.5px] text-slate-900">
                  Porsi Pengulas vs Volume Ulasan (%)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Ketimpangan Pareto antara jumlah user_id vs kontribusi ulasan.
                </p>
              </div>
              <div style={{ width: "100%", height: 245 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rfmBarData} margin={{ top: 10, right: 8, left: -16, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                    <XAxis dataKey="name" interval={0} tick={{ fontSize: 10, fill: "#64748B" }} axisLine={{ stroke: "#F1F5F9" }} tickLine={false} />
                    <YAxis tick={{ fontSize: 10.5, fill: "#64748B" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                    <Tooltip formatter={(v: any) => `${v}%`} contentStyle={LIGHT_TOOLTIP_STYLE} wrapperStyle={TOOLTIP_WRAPPER_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 10.5 }} />
                    <Bar dataKey="PorsiPembeli" name="Porsi Pengulas (%)" fill="#D6D3D1" radius={[5, 5, 0, 0]} maxBarSize={24} />
                    <Bar dataKey="PorsiTransaksi" name="Porsi Ulasan (%)" fill="#0F766E" radius={[5, 5, 0, 0]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 3: Bar Distribusi Rating 5★–1★ */}
            <div className="xl:col-span-4 rounded-xl bg-white border border-slate-200/80 p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-[13.5px] text-slate-900">
                    Distribusi Bintang Ulasan (5★ – 1★)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Sinyal kualitas katalog &amp; proporsi keluhan cacat mutu (1–2★).
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-red-50 text-red-700 font-mono text-[10px] font-semibold shrink-0">
                  Defect 13,1%
                </span>
              </div>
              <div style={{ width: "100%", height: 245 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ratingBars} layout="vertical" margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
                    <XAxis type="number" domain={[0, 75]} tick={{ fontSize: 10.5, fill: "#64748B" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                    <YAxis type="category" dataKey="starLabel" width={42} tick={{ fontSize: 11, fill: "#1E293B" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      wrapperStyle={TOOLTIP_WRAPPER_STYLE}
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const r = payload[0].payload;
                        return (
                          <div className="rounded-xl bg-white text-slate-900 px-3 py-2 shadow-lg border border-slate-200 text-xs">
                            <div className="font-semibold text-slate-900">Rating {r.starLabel}</div>
                            <div className="font-mono text-teal-700 font-semibold">
                              {r.sharePct}% ({Number(r.txCount).toLocaleString("id-ID")} ulasan)
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="sharePct" name="Porsi Ulasan (%)" radius={[0, 6, 6, 0]} barSize={20}>
                      {ratingBars.map((entry: any) => (
                        <Cell
                          key={entry.star}
                          fill={
                            entry.star <= 2
                              ? "#C84B31"
                              : entry.star === 5
                              ? "#0F766E"
                              : entry.star === 4
                              ? "#5FA8A0"
                              : "#E09F3E"
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Chart 4: Stacked Area Kohort 38 Bulan (Full Width) */}
          <div className="rounded-xl bg-white border border-slate-200/80 p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold text-[13.5px] text-slate-900">
                  Aktivitas Pengulas Berulang vs Pertama Tercatat (38 Bulan · Pasca-Koreksi Left-Censoring)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Riwayat pra-2020 mengoreksi distorsi Januari 2020 dari 0,0% artifisial menjadi 87,2% aktual (−87,2 pp) pada 16.326 ulasan.
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 font-mono text-[10px] font-semibold">
                Left-Censoring Fixed
              </span>
            </div>
            <div style={{ width: "100%", height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={cohortAreaData} margin={{ top: 8, right: 12, left: -12, bottom: 2 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="ym" tick={{ fontSize: 10.5, fill: "#64748B" }} interval={4} axisLine={{ stroke: "#F1F5F9" }} tickLine={false} />
                  <YAxis tick={{ fontSize: 10.5, fill: "#64748B" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={LIGHT_TOOLTIP_STYLE} wrapperStyle={TOOLTIP_WRAPPER_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="RepeatBuyer" stackId="1" name="Pengulas Berulang (Riwayat Penuh)" stroke="#0F766E" fill="#0F766E" fillOpacity={0.22} />
                  <Area type="monotone" dataKey="NewBuyer" stackId="1" name="Pertama Tercatat" stroke="#94A3B8" fill="#D6D3D1" fillOpacity={0.35} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {rfm.samplingBiasDisclosure && (
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-2.5 text-[11.5px] text-slate-600 leading-relaxed">
              <strong className="text-slate-900">Keterbukaan Sampling Panel &amp; Koreksi Left-Censoring:</strong>{" "}
              {rfm.samplingBiasDisclosure}
            </div>
          )}

          <div className="rounded-xl bg-white border border-slate-200/80 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100">
              <h3 className="font-semibold text-sm text-slate-900">Profil 4 Segmen Panel Pengulas (RFE-Tenure)</h3>
            </div>
            <div className="sm:hidden px-4 py-1.5 bg-slate-50 border-b border-slate-100 text-[10px] font-mono text-slate-500 print:hidden">
              ← Geser tabel ke kanan →
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200/70 text-[11px] font-medium text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Segmen</th>
                    <th className="py-3 px-3 text-right">Pengulas</th>
                    <th className="py-3 px-3 text-right">Ulasan</th>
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
                        {s.txCount.toLocaleString("id-ID")} <span className="text-teal-700">({s.txSharePct}%)</span>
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

      {/* VIEW 2: AFINITAS CO-REVIEW (APRIORI + FISHER EXACT TEST) */}
      {subView === "basket" && (
        <div className="space-y-4">
          {basket?.scopeDisclosure && (
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3 text-xs text-slate-600 leading-relaxed">
              <strong className="text-slate-900">Keterbukaan Ruang Lingkup Afinitas:</strong> {basket.scopeDisclosure}
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-5 rounded-xl bg-white border border-slate-200/80 p-5 space-y-4">
              <div>
                <h3 className="font-semibold text-sm text-slate-900">
                  Skor Lift Positif Signifikan (Fisher p &lt; 0,05)
                  <InfoTooltip
                    term="Apriori Lift + Fisher Exact"
                    explanation="Aturan dengan Lift < 1,0 atau p ≥ 0,05 dibuang agar rekomendasi bundling bebas korelasi semu."
                    align="left"
                  />
                </h3>
                <p className="text-xs text-slate-500">Pilih level riwayat lintas-ulasan pengguna.</p>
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
              {liftChartData.length === 0 ? (
                <div className="h-[255px] flex items-center justify-center text-center text-xs text-slate-500 px-4 bg-slate-50 rounded-lg border border-slate-200/70">
                  Tidak ada pasangan merek yang lolos ambang ketat dukungan (n ≥ 5) &amp; signifikansi Fisher Exact (p &lt; 0,05). Ini dilaporkan secara jujur agar tidak menampilkan aturan sampel kecil yang rapuh.
                </div>
              ) : (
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
                                <span className="font-mono font-semibold text-teal-700">{row.Lift}×</span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-500">Confidence</span>
                                <span className="font-mono">{row.confidencePct}%</span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-slate-500">Pengulas Bersama</span>
                                <span className="font-mono">{row.buyers} user</span>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <ReferenceLine x={1.0} stroke="#94A3B8" strokeDasharray="3 3" />
                      <Bar dataKey="Lift" name="Lift" fill="#0F766E" radius={[0, 5, 5, 0]} maxBarSize={18} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="xl:col-span-7 rounded-xl bg-white border border-slate-200/80 overflow-hidden flex flex-col">
              <div className="px-5 py-3.5 border-b border-slate-100">
                <h3 className="font-semibold text-sm text-slate-900">Aturan Afinitas Lintas-Ulasan (Apriori + Fisher Exact)</h3>
                <p className="text-xs text-slate-500">Riwayat lintas-produk per user_id terverifikasi (Lift &gt; 1,0).</p>
              </div>
              <div className="sm:hidden px-4 py-1.5 bg-slate-50 border-b border-slate-100 text-[10px] font-mono text-slate-500 print:hidden">
                ← Geser tabel ke kanan →
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200/70 text-[11px] font-medium text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4">Antecedent</th>
                      <th className="py-2.5 px-3">Consequent</th>
                      <th className="py-2.5 px-3 text-right">User (n)</th>
                      <th className="py-2.5 px-3 text-right">Conf.</th>
                      <th className="py-2.5 px-3 text-right">Fisher p</th>
                      <th className="py-2.5 px-4 text-right">Lift</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeRules.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 px-4 text-center text-slate-500">
                          Tidak ada aturan signifikan pada level ini setelah penyaringan Fisher p &lt; 0,05.
                        </td>
                      </tr>
                    ) : (
                      activeRules.slice(0, 8).map((r: any, idx: number) => (
                        <tr key={`${r.antecedent}-${r.consequent}-${idx}`} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-medium text-slate-900">
                            {(r.antecedentLabel || r.antecedent).split(" (")[0]}
                          </td>
                          <td className="py-2.5 px-3 text-teal-700 font-medium">
                            {(r.consequentLabel || r.consequent).split(" (")[0]}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600">{r.coPurchaseBuyers}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-800">{r.confidencePct}%</td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {r.fisherPValue !== undefined ? (
                              <span
                                className={
                                  r.statisticallySignificant
                                    ? "text-emerald-700 font-semibold"
                                    : "text-slate-500"
                                }
                              >
                                {String(r.fisherPValue)}{" "}
                                <span className="text-[10px]">
                                  {r.statisticallySignificant ? "(Sig)" : "(n.s.)"}
                                </span>
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono">
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-700">
                              {r.lift}×
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: SENSITIVITAS HARGA OBSERVASIONAL & CQR PRE-LAUNCH */}
      {subView === "elasticity" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 rounded-xl bg-white border border-slate-200/80 p-5 space-y-3">
            <div>
              <h3 className="font-semibold text-sm text-slate-900">
                Sensitivitas Harga Cross-Sectional per Kategori (Proksi Observasional |β|)
              </h3>
              <p className="text-xs text-slate-500">
                Estimasi log-log hedonik pada kecepatan ulasan/tahun (Train-Only, 200× Bootstrap 95% CI, 0 fitur rating).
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
                            <span className="text-slate-500">Slope Observasional β</span>
                            <span className="font-mono font-semibold text-teal-700">{row.betaRaw}</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-500">Proksi Diskon −10%</span>
                            <span className="font-mono font-semibold text-slate-900">
                              {row.lift10 >= 0 ? "+" : ""}{row.lift10}%
                            </span>
                          </div>
                          <div className="flex justify-between gap-4 text-[11px] text-slate-500 mt-0.5">
                            <span>95% CI Bootstrap</span>
                            <span className="font-mono">{row.ci}</span>
                          </div>
                          <div className="flex justify-between gap-4 text-[11px] mt-0.5">
                            <span className="text-slate-500">Status Uji</span>
                            <span className={row.significant ? "font-semibold text-emerald-700" : "text-slate-500"}>
                              {row.significant ? "Signifikan (CI < 0)" : "Tidak Signifikan (CI melintasi 0)"}
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="betaAbs" name="Sensitivitas |β|" fill="#0F766E" radius={[5, 5, 0, 0]} maxBarSize={36}>
                    {elastChartData.map((entry: any) => (
                      <Cell key={entry.name} fill={entry.significant ? "#0F766E" : "#D6D3D1"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200/70 rounded-lg p-3 leading-relaxed">
              <strong className="text-slate-900">Catatan Ekonometrika Jujur:</strong>{" "}
              {topElastRows.length >= 2 && leastElastRow
                ? `Sensitivitas observasional terbesar terlihat pada ${topElastRows[0].label.split(" (")[0]} (β=${topElastRows[0].betaLogPrice}) & ${topElastRows[1].label.split(" (")[0]} (β=${topElastRows[1].betaLogPrice}), sedangkan ${leastElastRow.label.split(" (")[0]} paling tidak sensitif (β=${leastElastRow.betaLogPrice}). `
                : ""}
              {elast?.econometricCaveat ||
                "Nilai ini merupakan asosiasi harga lintas-SKU (cross-sectional), bukan bukti elastisitas kausal dari eksperimen A/B."}
            </p>
          </div>

          <div className="xl:col-span-5 rounded-xl bg-white border border-slate-200/80 p-5 space-y-3">
            <div>
              <h3 className="font-semibold text-sm text-slate-900">
                Kalibrasi Ketidakpastian CQR Pre-Launch (P10–P90)
              </h3>
              <p className="text-xs text-slate-500">
                Cakupan uji bebas rating naik dari {cqrTm.rawQuantileCoveragePct}% menjadi <b>{cqrTm.cqrCoveragePct}%</b> (garis target 80%).
              </p>
            </div>
            <div style={{ width: "100%", height: 245 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={(cqr?.byCategory || []).map((c: any) => ({
                    name: (c.label || c.category).split(" (")[0].replace(" & Footwear", "").replace(" & Knitwear", "").replace(" & Dress", "").replace(" & Aksesoris", ""),
                    fullName: (c.label || c.category).split(" (")[0],
                    coverage: c.cqrCoveragePct,
                  }))}
                  layout="vertical"
                  margin={{ top: 10, right: 20, left: 4, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
                  <XAxis type="number" domain={[60, 90]} tick={{ fontSize: 10.5, fill: "#64748B" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                  <YAxis type="category" dataKey="name" width={88} tick={{ fontSize: 11, fill: "#1E293B" }} axisLine={false} tickLine={false} />
                  <ReferenceLine
                    x={80}
                    stroke="#D97706"
                    strokeDasharray="4 4"
                    label={{ value: "Target 80%", position: "top", fill: "#D97706", fontSize: 10 }}
                  />
                  <Tooltip
                    wrapperStyle={TOOLTIP_WRAPPER_STYLE}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const r = payload[0].payload;
                      return (
                        <div className="rounded-xl bg-white text-slate-900 px-3 py-2 shadow-lg border border-slate-200 text-xs">
                          <div className="font-semibold text-slate-900">{r.fullName}</div>
                          <div className="font-mono text-teal-700 font-semibold">CQR Coverage: {r.coverage}%</div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="coverage" name="CQR Coverage (%)" fill="#0F766E" radius={[0, 6, 6, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
