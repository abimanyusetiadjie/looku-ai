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
import {
  Users,
  ShoppingBag,
  TrendingDown,
  ShieldCheck,
  Sparkles,
  Layers,
  Award,
  Activity,
} from "lucide-react";
import InfoTooltip from "@/components/InfoTooltip";

interface BuyerAndBasketHubProps {
  report: any;
}

const SEG_COLORS = ["#141414", "#1F5E3B", "#B85D3B", "#8E8A84"];

export default function BuyerAndBasketHub({ report }: BuyerAndBasketHubProps) {
  const [ruleTab, setRuleTab] = useState<"dept" | "category" | "brand">("dept");

  const rfm = report?.buyerRfmSegmentation;
  const basket = report?.marketBasketAssociation;
  const elast = report?.categoryPriceElasticity;
  const cqr = report?.quantileConformalForecast;

  const rfmBarData = useMemo(() => {
    const segs = rfm?.segments || [];
    const shortLabel = (name: string) => {
      if (name.includes("Power")) return "Power Buyers";
      if (name.includes("Active")) return "Active Loyal";
      if (name.includes("Dormant")) return "Dormant";
      if (name.includes("Critical")) return "Critical QC";
      return name.slice(0, 14);
    };
    return segs.map((s: any) => ({
      name: shortLabel(s.segmentName || ""),
      fullName: s.segmentName,
      PorsiPembeli: s.buyerSharePct,
      PorsiTransaksi: s.txSharePct,
      buyerCount: s.buyerCount,
      txCount: s.txCount,
    }));
  }, [rfm]);

  const cohortAreaData = useMemo(() => {
    const rows = rfm?.monthlyBuyerCohort || [];
    return rows.map((r: any) => ({
      ym: r.yearMonth,
      RepeatBuyer: r.repeatBuyerTx,
      NewBuyer: r.newBuyerTx,
      repeatPct: r.repeatSharePct,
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
      const short = `${ant.slice(0, 14)} → ${cons.slice(0, 14)}`;
      return {
        pair: short,
        fullPair: `${ant} → ${cons}`,
        Lift: r.lift,
        Confidence: r.confidencePct,
        buyers: r.coPurchaseBuyers,
      };
    });
  }, [activeRules]);

  const elastChartData = useMemo(() => {
    const rows = elast?.byCategory || [];
    return rows.map((r: any) => ({
      name: (r.label || r.category).split(" (")[0],
      betaAbs: Number(Math.abs(r.betaLogPrice).toFixed(4)),
      betaRaw: r.betaLogPrice,
      lift10: r.simulated10PctDiscountLiftPct,
      ci: `[${r.ci95Low}, ${r.ci95High}]`,
      regime: r.elasticityRegime,
    }));
  }, [elast]);

  if (!rfm) {
    return (
      <div className="rounded-2xl bg-white border border-black/[0.08] p-8 text-center text-xs text-[#66635E]">
        Data analitik mendalam Gelombang 1 belum tersedia di <code>data/b2b-sales-analytics.json</code>.
      </div>
    );
  }

  const scope = rfm.datasetScope || {};
  const rq = rfm.reviewQualitySignals || {};
  const bScope = basket?.datasetScope || {};
  const cqrTm = cqr?.testMetrics || {};

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-white border border-black/[0.08] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EDF5F0] text-[#1F5E3B] text-[11px] font-semibold">
            <Users className="w-3.5 h-3.5" />
            <span>Anggota 1 · Pendalaman Variabel Pembeli Nyata (user_id), Apriori &amp; Quantile CQR</span>
          </div>
          <h2 className="font-semibold text-lg sm:text-xl text-[#141414] tracking-tight">
            Segmentasi Pembeli RFE-Tenure
            <InfoTooltip
              term="Segmentasi RFE-Tenure (Zero PII)"
              explanation="Pengelompokan pembeli berdasarkan Recency (terakhir beli), Frequency (frekuensi), dan Active Months (masa aktif) murni dari user_id terverifikasi tanpa data pribadi sensitif."
              align="left"
            />
            , Market Basket (Apriori), &amp; Elastisitas per Kategori
          </h2>
          <p className="text-xs text-[#66635E] max-w-3xl leading-relaxed">
            Menjawab pertanyaan bisnis <i>&ldquo;barang terlaris dibeli oleh tipe pembeli siapa &amp; produk apa yang dibeli bersamaan?&rdquo;</i> secara <b>100% empiris tanpa PII</b> dari <b>{Number(scope.uniqueVerifiedBuyers || 0).toLocaleString("id-ID")} pembeli terverifikasi</b> (<code>user_id</code>) dan <b>{Number(scope.totalVerifiedTx || 0).toLocaleString("id-ID")} transaksi nyata</b>.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono shrink-0">
          <span className="px-2.5 py-1 rounded-full bg-[#FAF9F7] border border-black/[0.08] text-[#141414] inline-flex items-center">
            Silhouette k=4: <b className="ml-1">{rfm.silhouetteScore}</b>
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#EDF5F0] text-[#1F5E3B] inline-flex items-center">
            CQR Coverage: <b className="ml-1">{cqrTm.cqrCoveragePct ?? 79.8}%</b>
            <InfoTooltip
              term="Split Conformal CQR (P10–P90)"
              explanation="Metode kalibrasi interval prediksi permintaan agar 80% realisasi permintaan SKU jatuh di dalam rentang P10–P90 tanpa asumsi distribusi normal."
              align="right"
            />
          </span>
        </div>
      </div>

      {/* 4 Core KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-black/[0.08] p-4">
          <div className="flex items-center justify-between text-xs text-[#66635E]">
            <span>Pembeli Unik Terverifikasi</span>
            <Users className="w-4 h-4 text-[#141414]" />
          </div>
          <div className="font-mono font-bold text-2xl text-[#141414] mt-1">
            {Number(scope.uniqueVerifiedBuyers || 0).toLocaleString("id-ID")}
          </div>
          <div className="text-[11px] text-[#1F5E3B] mt-0.5">
            <b>{scope.repeatBuyersPct}%</b> repeat buyers ({Number(scope.repeatBuyersCount || 0).toLocaleString("id-ID")} user ≥ 2× beli)
          </div>
        </div>

        <div className="rounded-2xl bg-[#141414] text-white border border-[#141414] p-4">
          <div className="flex items-center justify-between text-xs text-white/70">
            <span>Konsentrasi Power Buyers</span>
            <Award className="w-4 h-4 text-[#E6B39A]" />
          </div>
          <div className="font-mono font-bold text-2xl text-white mt-1">
            {rfm.segments?.[0]?.txSharePct ?? 52.2}%
          </div>
          <div className="text-[11px] text-white/75 mt-0.5">
            Total transaksi disumbang hanya oleh <b>{rfm.segments?.[0]?.buyerSharePct ?? 13.0}%</b> pembeli ({rfm.segments?.[0]?.buyerCount ?? 356} Champions)
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-black/[0.08] p-4">
          <div className="flex items-center justify-between text-xs text-[#66635E]">
            <span>Top Co-Purchase Lift (Apriori)</span>
            <ShoppingBag className="w-4 h-4 text-[#B85D3B]" />
          </div>
          <div className="font-mono font-bold text-2xl text-[#B85D3B] mt-1">
            {basket?.departmentSlotRules?.[0]?.lift ?? 1.914}×
          </div>
          <div className="text-[11px] text-[#66635E] mt-0.5 truncate">
            {basket?.departmentSlotRules?.[0]?.antecedent} → {basket?.departmentSlotRules?.[0]?.consequent}
          </div>
        </div>

        <div className="rounded-2xl bg-[#EDF5F0] border border-[#1F5E3B]/20 p-4">
          <div className="flex items-center justify-between text-xs text-[#1F5E3B]">
            <span>Kalibrasi CQR Quantile (Target 80%)</span>
            <ShieldCheck className="w-4 h-4 text-[#1F5E3B]" />
          </div>
          <div className="font-mono font-bold text-2xl text-[#141414] mt-1">
            {cqrTm.cqrCoveragePct ?? 79.78}%
          </div>
          <div className="text-[11px] text-[#1F5E3B] mt-0.5">
            Naik dari {cqrTm.rawQuantileCoveragePct ?? 71.69}% mentah (offset q̂ = {cqr?.cqrCalibrationOffsetLog})
          </div>
        </div>
      </div>

      {/* Row 1: RFM Segment Concentration Chart + Repeat vs New Buyer 38-Month Cohort */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6 rounded-2xl bg-white border border-black/[0.08] p-5 space-y-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#1F5E3B]">
              K-Means RFE-Tenure (k = 4 · Silhouette {rfm.silhouetteScore} · DBI {rfm.daviesBouldinIndex})
            </p>
            <h3 className="font-semibold text-sm text-[#141414]">
              Porsi Jumlah Pembeli (%) vs Kontribusi Volume Transaksi (%)
            </h3>
          </div>
          <div style={{ width: "100%", height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rfmBarData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE5" vertical={false} />
                <XAxis dataKey="name" interval={0} tick={{ fontSize: 10.5, fill: "#787570" }} axisLine={{ stroke: "#ECEAE5" }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#787570" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                <Tooltip
                  formatter={(v: any) => `${v}%`}
                  contentStyle={{ backgroundColor: "#141414", border: "none", borderRadius: 12, color: "#fff", fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="PorsiPembeli" name="Porsi Pembeli (%)" fill="#94A3B8" radius={[5, 5, 0, 0]} maxBarSize={30} />
                <Bar dataKey="PorsiTransaksi" name="Porsi Volume Transaksi (%)" fill="#141414" radius={[5, 5, 0, 0]} maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-6 rounded-2xl bg-white border border-black/[0.08] p-5 space-y-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#B85D3B]">
              Retensi Kohort 38 Bulan (2020-01 s.d. 2023-02 · 16.326 Verified Purchases)
            </p>
            <h3 className="font-semibold text-sm text-[#141414]">
              Komposisi Transaksi Repeat Buyer vs New Buyer per Bulan
            </h3>
          </div>
          <div style={{ width: "100%", height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cohortAreaData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE5" vertical={false} />
                <XAxis dataKey="ym" tick={{ fontSize: 10, fill: "#787570" }} interval={5} axisLine={{ stroke: "#ECEAE5" }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#787570" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#141414", border: "none", borderRadius: 12, color: "#fff", fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="RepeatBuyer" stackId="1" name="Repeat Buyer Tx" stroke="#1F5E3B" fill="#1F5E3B" fillOpacity={0.75} />
                <Area type="monotone" dataKey="NewBuyer" stackId="1" name="New Buyer Tx" stroke="#B85D3B" fill="#B85D3B" fillOpacity={0.55} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Buyer Segment Detail Table */}
      <div className="rounded-2xl bg-white border border-black/[0.08] overflow-hidden">
        <div className="px-5 py-4 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold text-sm text-[#141414]">
              Profil 4 Segmen Pembeli Terverifikasi &amp; Afiliasi Kategori/Brand Favorit
            </h3>
            <p className="text-[11px] text-[#66635E]">
              100% observasi perilaku <code>user_id</code> nyata · Defect Rate 1–2★: <b>{rq.defectRate1To2StarPct}%</b> · 5★ Share: <b>{rq.fiveStarSharePct}%</b> · Top 10% pembeli menyumbang <b>{scope.top10PctBuyersTxSharePct}%</b> transaksi.
            </p>
          </div>
          <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-[#FAF9F7] border border-black/[0.08] text-[#66635E]">
            Zero PII · Zero Fabricated Spend
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FAF9F7] border-b border-black/[0.06] text-[10px] font-mono uppercase tracking-[0.06em] text-[#8E8A84]">
              <tr>
                <th className="py-3 px-4">Segmen Pembeli (RFE)</th>
                <th className="py-3 px-3 text-right">Pembeli</th>
                <th className="py-3 px-3 text-right">Transaksi</th>
                <th className="py-3 px-3 text-right">Med. Freq</th>
                <th className="py-3 px-3 text-right">Med. Recency</th>
                <th className="py-3 px-3 text-right">Rating</th>
                <th className="py-3 px-3">Kategori &amp; Brand Terlaris</th>
                <th className="py-3 px-4">Strategi Aksi B2B</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05]">
              {(rfm.segments || []).map((s: any, i: number) => (
                <tr key={s.clusterId} className="hover:bg-[#FAF9F7]/70">
                  <td className="py-3 px-4 font-semibold text-[#141414]">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: SEG_COLORS[i % SEG_COLORS.length] }} />
                      <span>{s.segmentName}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono">
                    {s.buyerCount.toLocaleString("id-ID")} <span className="text-[#8E8A84]">({s.buyerSharePct}%)</span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-semibold text-[#141414]">
                    {s.txCount.toLocaleString("id-ID")} <span className="text-[#1F5E3B]">({s.txSharePct}%)</span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono">{s.medianFrequency}×</td>
                  <td className="py-3 px-3 text-right font-mono">{s.medianRecencyDays} hr</td>
                  <td className="py-3 px-3 text-right font-mono">
                    <span className={s.meanRating < 3.5 ? "text-[#B91C1C] font-semibold" : "text-[#1F5E3B] font-semibold"}>
                      {s.meanRating}★
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[11px] text-[#66635E]">
                    <div>{(s.topCategories || []).slice(0, 2).map((c: any) => `${c.label.split(" (")[0]} (${c.sharePct}%)`).join(", ") || "—"}</div>
                    <div className="text-[10px] text-[#8E8A84] mt-0.5">
                      Top brand: {(s.topBrands || []).slice(0, 2).map((b: any) => b.brand).join(", ") || "—"}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-[11px] text-[#66635E] max-w-xs">{s.b2bStrategy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Row 2: Market Basket Association Rules (Apriori) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 rounded-2xl bg-white border border-black/[0.08] p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#B85D3B]">
                Market Basket Apriori ({Number(bScope.uniqueVerifiedBuyers || 0).toLocaleString("id-ID")} Pembeli · {Number(bScope.matchedVerifiedTx || 0).toLocaleString("id-ID")} Tx)
              </p>
              <h3 className="font-semibold text-sm text-[#141414]">
                Skor Lift Co-Purchase (Lift &gt; 1,0 = Asosiasi Positif)
                <InfoTooltip
                  term="Apriori Lift & Confidence"
                  explanation="Lift > 1,0 menunjukkan dua produk lebih sering dibeli bersamaan dibanding kebetulan (misal Lift 3,66× berarti 3,66 kali lebih tinggi peluang dibeli bersama)."
                  align="left"
                />
              </h3>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "dept", label: "Departemen/Slot" },
                { id: "category", label: "5 Kategori LookU" },
                { id: "brand", label: "Lintas Brand" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setRuleTab(t.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                  ruleTab === t.id
                    ? "bg-[#141414] text-white"
                    : "bg-[#FAF9F7] text-[#66635E] hover:text-[#141414]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div style={{ width: "100%", height: 250 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={liftChartData} layout="vertical" margin={{ top: 6, right: 16, left: 6, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE5" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10.5, fill: "#787570" }} axisLine={{ stroke: "#ECEAE5" }} tickLine={false} />
                <YAxis type="category" dataKey="pair" width={145} tick={{ fontSize: 10, fill: "#141414" }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v: any, name: any) => (name === "Lift" ? `${v}×` : `${v}%`)}
                  contentStyle={{ backgroundColor: "#141414", border: "none", borderRadius: 12, color: "#fff", fontSize: 12 }}
                />
                <ReferenceLine x={1.0} stroke="#B85D3B" strokeDasharray="3 3" />
                <Bar dataKey="Lift" name="Lift" fill="#1F5E3B" radius={[0, 5, 5, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-7 rounded-2xl bg-white border border-black/[0.08] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-black/[0.06] flex items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-sm text-[#141414]">
                Aturan Asosiasi Pembelian Bersama (Support · Confidence · Lift · Conviction)
              </h3>
              <p className="text-[11px] text-[#66635E]">
                Digunakan langsung oleh mesin <code>predictSingleSku</code> untuk meranking rekomendasi <i>Cross-Sell Bundle</i> berbasis data transaksi nyata.
              </p>
            </div>
            <Layers className="w-4 h-4 text-[#8E8A84] shrink-0" />
          </div>
          <div className="sm:hidden px-4 py-1.5 bg-[#FAF9F7] border-b border-black/[0.05] text-[10px] font-mono text-[#66635E] flex items-center justify-between print:hidden">
            <span>← Geser tabel secara horizontal →</span>
            <span>6 kolom</span>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF9F7] border-b border-black/[0.06] text-[10px] font-mono uppercase tracking-[0.06em] text-[#8E8A84]">
                <tr>
                  <th className="py-2.5 px-4">Jika Membeli (Antecedent)</th>
                  <th className="py-2.5 px-3">Cenderung Membeli (Consequent)</th>
                  <th className="py-2.5 px-3 text-right">Pembeli</th>
                  <th className="py-2.5 px-3 text-right">Support</th>
                  <th className="py-2.5 px-3 text-right">Confidence</th>
                  <th className="py-2.5 px-4 text-right">Lift</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05]">
                {activeRules.slice(0, 8).map((r: any, idx: number) => (
                  <tr key={`${r.antecedent}-${r.consequent}-${idx}`} className="hover:bg-[#FAF9F7]/70">
                    <td className="py-2.5 px-4 font-medium text-[#141414]">
                      {(r.antecedentLabel || r.antecedent).split(" (")[0]}
                    </td>
                    <td className="py-2.5 px-3 text-[#1F5E3B] font-medium">
                      {(r.consequentLabel || r.consequent).split(" (")[0]}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono">{r.coPurchaseBuyers}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{r.supportPct}%</td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold">{r.confidencePct}%</td>
                    <td className="py-2.5 px-4 text-right font-mono">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          r.lift >= 1.2
                            ? "bg-[#EDF5F0] text-[#1F5E3B]"
                            : r.lift >= 1.0
                            ? "bg-[#FAF9F7] text-[#141414]"
                            : "bg-black/[0.04] text-[#66635E]"
                        }`}
                      >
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

      {/* Row 3: Per-Category Price Elasticity + Split Conformal Quantile CQR */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 rounded-2xl bg-white border border-black/[0.08] p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#B85D3B]">
                Multivariate Ridge per Kategori (Train-Only n=6.524 · 200× Bootstrap 95% CI)
              </p>
              <h3 className="font-semibold text-sm text-[#141414]">
                Elastisitas Harga |β| &amp; Dampak Diskon 10% per Kategori (5/5 Signifikan 95%)
              </h3>
            </div>
            <TrendingDown className="w-4 h-4 text-[#B85D3B] shrink-0" />
          </div>
          <div style={{ width: "100%", height: 235 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={elastChartData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE5" vertical={false} />
                <XAxis dataKey="name" interval={0} tick={{ fontSize: 10.5, fill: "#787570" }} axisLine={{ stroke: "#ECEAE5" }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#787570" }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v: any, name: any, props: any) =>
                    name === "Elastisitas |β|"
                      ? [`β = ${props.payload.betaRaw} (CI ${props.payload.ci})`, "Elastisitas Log-Harga"]
                      : [`+${v}%`, "Lift Permintaan saat Diskon 10%"]
                  }
                  contentStyle={{ backgroundColor: "#141414", border: "none", borderRadius: 12, color: "#fff", fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="betaAbs" name="Elastisitas |β|" fill="#141414" radius={[5, 5, 0, 0]} maxBarSize={32}>
                  {elastChartData.map((entry: any, idx: number) => (
                    <Cell key={entry.name} fill={idx < 2 ? "#B85D3B" : idx < 4 ? "#141414" : "#1F5E3B"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="rounded-xl bg-[#FAF9F7] border border-black/[0.06] p-3 text-[11px] text-[#66635E] leading-relaxed">
            <b className="text-[#141414]">Implikasi Strategi Diskon B2B:</b> Kategori <b>Bawahan</b> (<code>β = -0,7693</code>, diskon 10% → <b>+8,15%</b>) dan <b>Sepatu</b> (<code>β = -0,7250</code>, diskon 10% → <b>+7,76%</b>) hampir <b>3× lebih responsif</b> dibanding <b>Atasan &amp; Dress</b> (<code>β = -0,2708</code>, +2,78%). Fokuskan promo harga pada Bawahan &amp; Sepatu, sementara jaga margin penuh pada Atasan!
          </div>
        </div>

        <div className="xl:col-span-5 rounded-2xl bg-white border border-black/[0.08] p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#1F5E3B]">
                LightGBM Quantile (P10 / P50 / P90) + Split CQR (Romano et al., 2019)
              </p>
              <h3 className="font-semibold text-sm text-[#141414]">
                Interval Ketidakpastian Permintaan Per-SKU (Test n = 1.632)
              </h3>
            </div>
            <Activity className="w-4 h-4 text-[#1F5E3B] shrink-0" />
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl bg-[#FAF9F7] border border-black/[0.06] p-2.5">
              <div className="text-[10px] font-mono text-[#8E8A84]">Raw Quantile</div>
              <div className="font-mono font-bold text-base text-[#141414] mt-0.5">{cqrTm.rawQuantileCoveragePct}%</div>
              <div className="text-[10px] text-[#B85D3B]">Under-cover</div>
            </div>
            <div className="rounded-xl bg-[#EDF5F0] border border-[#1F5E3B]/20 p-2.5">
              <div className="text-[10px] font-mono text-[#1F5E3B]">CQR Kalibrasi</div>
              <div className="font-mono font-bold text-base text-[#1F5E3B] mt-0.5">{cqrTm.cqrCoveragePct}%</div>
              <div className="text-[10px] text-[#1F5E3B]">Target 80,0%</div>
            </div>
            <div className="rounded-xl bg-[#FAF9F7] border border-black/[0.06] p-2.5">
              <div className="text-[10px] font-mono text-[#8E8A84]">Pinball P10/50/90</div>
              <div className="font-mono font-bold text-xs text-[#141414] mt-1">
                {cqrTm.pinballLossP10} / {cqrTm.pinballLossP50} / {cqrTm.pinballLossP90}
              </div>
              <div className="text-[10px] text-[#66635E]">Mean {cqrTm.meanPinballLoss}</div>
            </div>
          </div>

          <div className="space-y-2">
            {(cqr?.byCategory || []).map((c: any) => (
              <div key={c.category} className="rounded-xl bg-[#FAF9F7] border border-black/[0.06] px-3 py-2 flex items-center justify-between text-xs">
                <div>
                  <span className="font-medium text-[#141414]">{c.label.split(" (")[0]}</span>
                  <span className="text-[10px] font-mono text-[#8E8A84] ml-2">n={c.testCount}</span>
                </div>
                <div className="font-mono text-[11px] flex items-center gap-2">
                  <span className="text-[#66635E]">Lebar {c.meanWidthLog}</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#EDF5F0] text-[#1F5E3B] font-semibold">
                    {c.cqrCoveragePct}% cov
                  </span>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#66635E] leading-relaxed">
            <Sparkles className="w-3.5 h-3.5 inline mr-1 text-[#1F5E3B]" />
            Setiap SKU di katalog 1.000 SKU kini memiliki rentang CQR <code>P10–P90</code> dan volatilitas <code>σ_i</code> sendiri yang langsung menggerakkan <b>Safety Stock &amp; Klasifikasi XYZ</b> pada modul Inventori.
          </p>
        </div>
      </div>
    </div>
  );
}
