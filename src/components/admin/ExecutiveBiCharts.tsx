"use client";

import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
  PieChart,
  Pie,
  ScatterChart,
  Scatter,
  ZAxis,
  LineChart,
  Legend,
} from "recharts";

export const BI_COLORS = {
  ink: "#18181B",          // Crisp Editorial Charcoal Ink
  emerald: "#0F766E",      // Primary Deep Petrol Teal (Actuals / Flagship / Peak)
  emeraldSoft: "#F0FDFA",  // Soft Mint-Teal tint
  terracotta: "#D97706",   // Warm Amber/Ochre (Forecast / High-Demand / Premium)
  terracottaSoft: "#FEF3C7",
  steel: "#4E79A7",        // Tableau Muted Steel Blue (Value / Secondary)
  plum: "#7A5195",         // Muted Plum (5th Category Accent)
  amber: "#D97706",        // Semantic Overstock / Watch / Premium
  amberSoft: "#FEF3C7",
  slate: "#57534E",        // Warm Stone-600 neutral
  slateMuted: "#D6D3D1",   // Warm Stone-300 for baseline / muted bars
  crimson: "#C84B31",      // Editorial Terracotta Crimson (Quality-Risk / Understock)
  crimsonSoft: "#FEF2F2",
  statusGreen: "#15803D",  // Semantic Healthy Stock
  grid: "#F1F0EE",         // Subtle warm hairline grid
  axis: "#57534E",         // Warm neutral axis ticks
};

// Semantic 4-Cluster Palette (Each color carries business meaning — zero monotonous blue)
const CLUSTER_COLORS: Record<string, string> = {
  "Flagship High-Volume Best-Sellers": "#0F766E", // Deep Petrol Teal = Core Engine
  "Value & Emerging Everyday Basics": "#4E79A7",  // Tableau Steel = Steady Volume
  "Premium Mid-High Ticket Brands": "#D97706",    // Warm Ochre/Gold = High Margin
  "Quality-Risk & Low-Rating Assortment": "#C84B31", // Terracotta Red = Alert / Risk
};

const CLUSTER_SHORT: Record<string, string> = {
  "Flagship High-Volume Best-Sellers": "Flagship Best-Seller",
  "Value & Emerging Everyday Basics": "Value Everyday",
  "Premium Mid-High Ticket Brands": "Premium Ticket",
  "Quality-Risk & Low-Rating Assortment": "Quality-Risk",
};

function shortMonth(ym: string) {
  const parts = String(ym || "").split("-");
  if (parts.length !== 2) return ym;
  const names = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const m = Number(parts[1]);
  const yr = parts[0].slice(2);
  return `${names[m - 1] || parts[1]} '${yr}`;
}

function CustomDarkTooltip({
  active,
  payload,
  label,
  titleFormatter,
  valueFormatter,
}: {
  active?: boolean;
  payload?: any[];
  label?: string;
  titleFormatter?: (l: string, row: any) => string;
  valueFormatter?: (name: string, val: any, row: any) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  const title = titleFormatter ? titleFormatter(String(label ?? ""), row) : String(label ?? "");

  return (
    <div className="rounded-xl bg-white text-slate-900 px-3.5 py-2.5 shadow-lg border border-slate-200 text-xs max-w-[260px]">
      {title && <div className="font-semibold text-slate-900 mb-1.5 leading-snug">{title}</div>}
      <div className="space-y-1">
        {payload
          .filter((entry) => entry.value !== null && entry.value !== undefined)
          .map((entry, idx) => (
            <div key={`${entry.dataKey}-${idx}`} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-slate-600 truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color || entry.fill || "#0F766E" }}
                />
                <span className="truncate">{entry.name}</span>
              </span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                {valueFormatter
                  ? valueFormatter(String(entry.name), entry.value, row)
                  : typeof entry.value === "number"
                  ? entry.value.toLocaleString("id-ID")
                  : String(entry.value)}
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}

const TOOLTIP_WRAPPER_STYLE: React.CSSProperties = { zIndex: 45, pointerEvents: "none" };

/* ============================================================================
 * 1. QUARTERLY (2020-2023) & MONTHLY HOLT-WINTERS FORECAST AREA & PI CHART
 * ==========================================================================*/
const QUARTER_MONTH_NAMES: Record<number, string> = {
  1: "Jan–Mar",
  2: "Apr–Jun",
  3: "Jul–Sep",
  4: "Okt–Des",
};

export function SalesForecastAreaChart({
  historical,
  forecast,
  granularity = "quarterly",
  height = 300,
}: {
  historical: Array<{ month: string; orders: number; uniqueProducts?: number; avgRating?: number }>;
  forecast: Array<{ month: string; predictedOrders: number; lowerBound: number; upperBound: number }>;
  granularity?: "quarterly" | "monthly";
  height?: number;
}) {
  const { data, splitLabel, avgHistorical } = useMemo(() => {
    if (granularity === "monthly") {
      const lastHist = historical[historical.length - 1];
      const histRows = historical.map((h, idx) => {
        const prev = idx > 0 ? historical[idx - 1].orders : null;
        const momPct = prev && prev > 0 ? ((h.orders - prev) / prev) * 100 : null;
        const isBridge = Boolean(lastHist && forecast.length > 0 && h.month === lastHist.month);
        return {
          key: h.month,
          label: shortMonth(h.month),
          periodDetail: `${shortMonth(h.month)} (${h.month})`,
          actual: h.orders,
          forecast: isBridge ? h.orders : null,
          ciRange: isBridge ? ([h.orders, h.orders] as [number, number]) : null,
          lower: null as number | null,
          upper: null as number | null,
          avgRating: h.avgRating ?? null,
          avgPerMonth: h.orders,
          qoqPct: momPct,
          yoyPct: null as number | null,
          compositionNote: "1 bulan aktual",
          isMixed: false,
        };
      });
      const futRows = forecast.map((f) => ({
        key: f.month,
        label: shortMonth(f.month),
        periodDetail: `${shortMonth(f.month)} (${f.month})`,
        actual: null as number | null,
        forecast: Math.round(f.predictedOrders),
        ciRange: [Math.round(f.lowerBound), Math.round(f.upperBound)] as [number, number],
        lower: Math.round(f.lowerBound),
        upper: Math.round(f.upperBound),
        avgRating: null as number | null,
        avgPerMonth: Math.round(f.predictedOrders),
        qoqPct: null as number | null,
        yoyPct: null as number | null,
        compositionNote: "Proyeksi Holt-Winters",
        isMixed: false,
      }));
      const avg =
        historical.length > 0
          ? Math.round(historical.reduce((s, h) => s + h.orders, 0) / historical.length)
          : null;
      return {
        data: [...histRows, ...futRows],
        splitLabel: lastHist && forecast.length > 0 ? shortMonth(lastHist.month) : "",
        avgHistorical: avg,
      };
    }

    // Quarterly (Triwulan Q1-Q4) Aggregation — strictly full 3-month quarters (zero partial-quarter cliff!)
    type QBucket = {
      year: number;
      q: number;
      histSum: number;
      histCount: number;
      fcSum: number;
      fcLower: number;
      fcUpper: number;
      fcCount: number;
      ratingWeightedSum: number;
      ratingWeight: number;
    };

    const buckets = new Map<string, QBucket>();
    const getBucket = (monthStr: string): QBucket => {
      const [yStr, mStr] = monthStr.split("-");
      const year = Number(yStr);
      const q = Math.floor((Number(mStr) - 1) / 3) + 1;
      const key = `${year}-Q${q}`;
      let b = buckets.get(key);
      if (!b) {
        b = {
          year,
          q,
          histSum: 0,
          histCount: 0,
          fcSum: 0,
          fcLower: 0,
          fcUpper: 0,
          fcCount: 0,
          ratingWeightedSum: 0,
          ratingWeight: 0,
        };
        buckets.set(key, b);
      }
      return b;
    };

    for (const h of historical) {
      const b = getBucket(h.month);
      b.histSum += h.orders;
      b.histCount += 1;
      if (typeof h.avgRating === "number" && h.avgRating > 0) {
        b.ratingWeightedSum += h.avgRating * h.orders;
        b.ratingWeight += h.orders;
      }
    }
    for (const f of forecast) {
      const b = getBucket(f.month);
      b.fcSum += f.predictedOrders;
      b.fcLower += f.lowerBound;
      b.fcUpper += f.upperBound;
      b.fcCount += 1;
    }

    // Keep only complete 3-month quarters (avoids misleading drop from 2-month partial Q3 '23)
    const sortedBuckets = Array.from(buckets.values())
      .filter((b) => b.histCount + b.fcCount === 3)
      .sort((a, b) => a.year - b.year || a.q - b.q);

    const valueByKey = new Map<string, number>();
    for (const b of sortedBuckets) {
      valueByKey.set(`${b.year}-Q${b.q}`, Math.round(b.histSum + b.fcSum));
    }

    const lastPureHistIdx = (() => {
      let idx = -1;
      sortedBuckets.forEach((b, i) => {
        if (b.fcCount === 0) idx = i;
      });
      return idx;
    })();
    const hasForecastQuarters = sortedBuckets.some((b) => b.fcCount > 0);

    const rows = sortedBuckets.map((b, i) => {
      const qKey = `${b.year}-Q${b.q}`;
      const isPureHist = b.fcCount === 0;
      const isMixed = b.histCount > 0 && b.fcCount > 0;
      const isBridge = hasForecastQuarters && i === lastPureHistIdx;
      const totalVal = Math.round(b.histSum + b.fcSum);
      const prevVal = i > 0 ? Math.round(sortedBuckets[i - 1].histSum + sortedBuckets[i - 1].fcSum) : null;
      const yoyVal = valueByKey.get(`${b.year - 1}-Q${b.q}`) ?? null;
      const qoqPct = prevVal && prevVal > 0 ? ((totalVal - prevVal) / prevVal) * 100 : null;
      const yoyPct = yoyVal && yoyVal > 0 ? ((totalVal - yoyVal) / yoyVal) * 100 : null;
      const label = `Q${b.q} '${String(b.year).slice(2)}${isMixed ? "*" : ""}`;

      const lower = isPureHist ? null : Math.round(b.histSum + b.fcLower);
      const upper = isPureHist ? null : Math.round(b.histSum + b.fcUpper);

      const compositionNote = isPureHist
        ? `${QUARTER_MONTH_NAMES[b.q]} ${b.year} (3 bln aktual)`
        : isMixed
        ? `Jan–Feb aktual (${Math.round(b.histSum).toLocaleString("id-ID")}) + Mar proyeksi (${Math.round(b.fcSum).toLocaleString("id-ID")})`
        : `${QUARTER_MONTH_NAMES[b.q]} ${b.year} (Proyeksi 3 bln penuh)`;

      return {
        key: qKey,
        label,
        periodDetail: `Triwulan ${b.q} ${b.year} (${QUARTER_MONTH_NAMES[b.q]})`,
        actual: isPureHist ? totalVal : null,
        forecast: isBridge ? totalVal : isPureHist ? null : totalVal,
        ciRange: isBridge
          ? ([totalVal, totalVal] as [number, number])
          : lower !== null && upper !== null
          ? ([lower, upper] as [number, number])
          : null,
        lower,
        upper,
        avgRating: b.ratingWeight > 0 ? Number((b.ratingWeightedSum / b.ratingWeight).toFixed(2)) : null,
        avgPerMonth: Math.round(totalVal / 3),
        qoqPct,
        yoyPct,
        compositionNote,
        isMixed,
      };
    });

    const pureHistRows = rows.filter((r) => r.actual !== null);
    const avg =
      pureHistRows.length > 0
        ? Math.round(pureHistRows.reduce((s, r) => s + (r.actual || 0), 0) / pureHistRows.length)
        : null;

    return {
      data: rows,
      splitLabel: hasForecastQuarters && lastPureHistIdx >= 0 ? rows[lastPureHistIdx].label : "",
      avgHistorical: avg,
    };
  }, [historical, forecast, granularity]);

  const isQuarterly = granularity === "quarterly";
  const hasMixedQuarter = isQuarterly && data.some((d) => d.isMixed);

  return (
    <div className="space-y-2">
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 20, right: 16, left: -8, bottom: 4 }}>
            <defs>
              <linearGradient id="histAreaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0F766E" stopOpacity={0.16} />
                <stop offset="95%" stopColor="#0F766E" stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id="forecastBandFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D97706" stopOpacity={0.22} />
                <stop offset="100%" stopColor="#D97706" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: BI_COLORS.axis }}
              axisLine={{ stroke: BI_COLORS.grid }}
              tickLine={false}
              interval={isQuarterly ? "preserveStartEnd" : data.length <= 16 ? 1 : 4}
              minTickGap={18}
              padding={{ left: 4, right: 8 }}
            />
            <YAxis
              tick={{ fontSize: 10.5, fill: BI_COLORS.axis }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => Number(v).toLocaleString("id-ID")}
            />
            <Tooltip
              wrapperStyle={TOOLTIP_WRAPPER_STYLE}
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null;
                const row = payload[0]?.payload;
                return (
                  <div className="rounded-xl bg-white text-zinc-900 px-3.5 py-2.5 shadow-lg border border-stone-200 text-xs min-w-[235px] space-y-1">
                    <div>
                      <div className="font-semibold text-zinc-900">{row.periodDetail}</div>
                      <div className="text-[10.5px] text-stone-500">{row.compositionNote}</div>
                    </div>

                    {row.actual !== null && (
                      <div className="flex items-center justify-between gap-4 pt-1 border-t border-stone-100">
                        <span className="text-stone-500">
                          {isQuarterly ? "Total Volume Triwulan" : "Ulasan Terverifikasi"}
                        </span>
                        <span className="font-mono font-bold text-teal-700">
                          {row.actual.toLocaleString("id-ID")}
                        </span>
                      </div>
                    )}

                    {row.forecast !== null && row.actual === null && (
                      <div className="space-y-0.5 pt-1 border-t border-stone-100">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-stone-500">
                            {row.isMixed ? "Total Q1 '23 (Aktual+Proyeksi)" : "Proyeksi Holt-Winters"}
                          </span>
                          <span className="font-mono font-bold text-amber-700">
                            {row.forecast.toLocaleString("id-ID")}
                          </span>
                        </div>
                        {row.lower !== null && row.upper !== null && (
                          <div className="flex items-center justify-between gap-4 text-[11px] text-stone-500">
                            <span>95% Prediction Interval</span>
                            <span className="font-mono">
                              {row.lower.toLocaleString("id-ID")} – {row.upper.toLocaleString("id-ID")}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {isQuarterly && (
                      <div className="flex items-center justify-between gap-4 text-[11px] text-stone-500">
                        <span>Rata-rata per Bulan</span>
                        <span className="font-mono font-medium text-zinc-800">
                          {row.avgPerMonth.toLocaleString("id-ID")} / bln
                        </span>
                      </div>
                    )}

                    {(row.qoqPct !== null || row.yoyPct !== null) && (
                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-stone-100 text-[10.5px] font-mono">
                        {row.qoqPct !== null && (
                          <span
                            className={`px-1.5 py-0.5 rounded font-semibold ${
                              row.qoqPct >= 0
                                ? "bg-teal-50 text-teal-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {row.qoqPct >= 0 ? "+" : ""}
                            {row.qoqPct.toFixed(1)}% {isQuarterly ? "QoQ" : "MoM"}
                          </span>
                        )}
                        {row.yoyPct !== null && (
                          <span
                            className={`px-1.5 py-0.5 rounded font-semibold ${
                              row.yoyPct >= 0
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {row.yoyPct >= 0 ? "+" : ""}
                            {row.yoyPct.toFixed(1)}% YoY
                          </span>
                        )}
                      </div>
                    )}

                    {row.avgRating && (
                      <div className="flex items-center justify-between gap-4 text-[11px] text-stone-500">
                        <span>Rating Rata-Rata</span>
                        <span className="font-mono">★ {row.avgRating}</span>
                      </div>
                    )}
                  </div>
                );
              }}
            />
            {avgHistorical !== null && (
              <ReferenceLine
                y={avgHistorical}
                stroke="#D6D3D1"
                strokeDasharray="3 3"
                strokeWidth={1.1}
                label={{
                  value: `Rata-rata ${avgHistorical.toLocaleString("id-ID")}`,
                  position: "insideBottomLeft",
                  dx: 8,
                  dy: 14,
                  fill: "#78716C",
                  fontSize: 9.5,
                  fontWeight: 500,
                }}
              />
            )}
            {splitLabel && (
              <ReferenceLine
                x={splitLabel}
                stroke="#A8A29E"
                strokeDasharray="4 4"
                strokeWidth={1.25}
                label={{
                  value: isQuarterly ? "Proyeksi 2023" : "Forecast +6 Bln",
                  position: "top",
                  fill: "#57534E",
                  fontSize: 10,
                  fontWeight: 600,
                }}
              />
            )}
            <Area
              type="monotone"
              dataKey="ciRange"
              name="95% Prediction Interval"
              stroke="none"
              fill="url(#forecastBandFill)"
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="actual"
              name="Historis Aktual"
              stroke="#0F766E"
              strokeWidth={2.4}
              fill="url(#histAreaFill)"
              dot={isQuarterly ? { r: 3.5, fill: "#0F766E", stroke: "#FFFFFF", strokeWidth: 1.5 } : false}
              activeDot={{ r: 5, fill: "#0F766E" }}
            />
            <Line
              type="monotone"
              dataKey="forecast"
              name="Proyeksi Holt-Winters"
              stroke="#D97706"
              strokeWidth={2.3}
              strokeDasharray="5 4"
              dot={{ r: 3.5, fill: "#D97706", stroke: "#FFFFFF", strokeWidth: 1.2 }}
              activeDot={{ r: 5, fill: "#D97706" }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-stone-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 rounded-full bg-teal-700" />
          {isQuarterly ? "Aktual Triwulan (2020–2022)" : "Ulasan Terverifikasi (38 bln)"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 border-t-2 border-dashed border-amber-600" />
          {isQuarterly ? "Proyeksi Holt-Winters (2023)" : "Proyeksi Holt-Winters (+6 bln)"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-sm bg-amber-200/70 border border-amber-400/60" />
          95% PI
        </span>
        {hasMixedQuarter && (
          <span className="text-[10px] text-stone-400">
            *Q1 &apos;23 = Jan–Feb aktual + Mar proyeksi
          </span>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. 12-MONTH SEASONALITY INDEX BAR CHART
 * ==========================================================================*/
export function SeasonalityBarChart({
  seasonality,
  height = 260,
}: {
  seasonality: Array<{ monthNum: number; monthLabel: string; avgOrders: number; seasonalityIndex: number }>;
  height?: number;
}) {
  const data = useMemo(
    () =>
      seasonality.map((m) => ({
        ...m,
        short: m.monthLabel.slice(0, 3),
        tier:
          m.seasonalityIndex >= 1.1
            ? "Puncak Musim (Restock Agresif)"
            : m.seasonalityIndex >= 0.98
            ? "Normal / Stabil"
            : "Off-Peak (Kendalikan Stok)",
      })),
    [seasonality]
  );

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 14, right: 10, left: -16, bottom: 2 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} vertical={false} />
          <XAxis
            dataKey="short"
            interval={0}
            tick={{ fontSize: 10, fill: BI_COLORS.axis }}
            axisLine={{ stroke: BI_COLORS.grid }}
            tickLine={false}
          />
          <YAxis
            domain={[0.7, 1.38]}
            tick={{ fontSize: 10.5, fill: BI_COLORS.axis }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${Number(v).toFixed(1)}×`}
          />
          <ReferenceLine
            y={1.0}
            stroke="#78716C"
            strokeDasharray="4 4"
            label={{
              value: "1,00×",
              position: "insideTopRight",
              dx: -26,
              dy: -4,
              fill: "#78716C",
              fontSize: 9.5,
              fontWeight: 600,
            }}
          />
          <Tooltip
            wrapperStyle={TOOLTIP_WRAPPER_STYLE}
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const row = payload[0].payload;
              return (
                <div className="rounded-xl bg-white text-zinc-900 px-3.5 py-2.5 shadow-lg border border-stone-200 text-xs">
                  <div className="font-semibold text-zinc-900 mb-1">{row.monthLabel}</div>
                  <div className="flex justify-between gap-4">
                    <span className="text-stone-500">Indeks Musiman</span>
                    <span className="font-mono font-semibold text-teal-700">{Number(row.seasonalityIndex).toFixed(3)}×</span>
                  </div>
                  <div className="flex justify-between gap-4 mt-0.5">
                    <span className="text-stone-500">Rata-Rata / Bln</span>
                    <span className="font-mono text-zinc-800">{Number(row.avgOrders).toFixed(1)} ulasan</span>
                  </div>
                  <div className="text-[11px] text-stone-600 mt-1 pt-1 border-t border-stone-100">
                    {row.tier}
                  </div>
                </div>
              );
            }}
          />
          <Bar dataKey="seasonalityIndex" name="Indeks Musiman" fill="#0F766E" radius={[5, 5, 0, 0]} maxBarSize={28}>
            {data.map((entry) => (
              <Cell
                key={entry.monthNum}
                fill={
                  entry.seasonalityIndex >= 1.1
                    ? "#0F766E"
                    : entry.seasonalityIndex >= 0.98
                    ? "#5FA8A0"
                    : "#D6D3D1"
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ============================================================================
 * 3. K-MEANS 4-CLUSTER PORTFOLIO DONUT CHART (INTERACTIVE POWER BI CROSS-FILTER)
 * ==========================================================================*/
export function PortfolioDonutChart({
  segments,
  totalSkus = 8156,
  selectedSegment = null,
  onSelectSegment,
  compact = false,
}: {
  segments: Array<{
    clusterId: number;
    segmentName: string;
    skuCount: number;
    sharePct: number;
    medianPriceUsd: number;
    medianReviews: number;
    medianVelocityPerYear?: number;
    avgRating: number;
    highDemandSharePct: number;
  }>;
  totalSkus?: number;
  selectedSegment?: string | null;
  onSelectSegment?: (segmentName: string | null) => void;
  compact?: boolean;
}) {
  const data = useMemo(
    () =>
      [...segments]
        .sort((a, b) => b.skuCount - a.skuCount)
        .map((s) => ({
          ...s,
          shortName: CLUSTER_SHORT[s.segmentName] || s.segmentName,
          fill: CLUSTER_COLORS[s.segmentName] || BI_COLORS.slate,
        })),
    [segments]
  );

  const activeSeg = useMemo(
    () => (selectedSegment ? data.find((d) => d.segmentName === selectedSegment) || null : null),
    [data, selectedSegment]
  );

  const handleToggle = (segName: string) => {
    if (!onSelectSegment) return;
    onSelectSegment(selectedSegment === segName ? null : segName);
  };

  if (compact) {
    return (
      <div className="space-y-2.5">
        <div className="relative h-[182px]">
          <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center text-center">
            <div className="w-[90px] flex flex-col items-center justify-center">
              <div className="font-mono font-bold text-[17px] text-slate-900 tabular-nums leading-tight">
                {activeSeg ? `${activeSeg.sharePct}%` : totalSkus.toLocaleString("id-ID")}
              </div>
              <div className="text-[9px] uppercase tracking-[0.06em] text-slate-500 font-semibold truncate w-full mt-0.5">
                {activeSeg ? activeSeg.shortName : "SKU Bersih"}
              </div>
            </div>
          </div>
          <div className="relative z-10 w-full h-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="skuCount"
                  nameKey="shortName"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={77}
                  paddingAngle={2.5}
                  stroke="none"
                  onClick={(entry: any) => {
                    if (entry?.segmentName) handleToggle(entry.segmentName);
                  }}
                >
                  {data.map((entry) => {
                    const dimmed = Boolean(selectedSegment && selectedSegment !== entry.segmentName);
                    return (
                      <Cell
                        key={entry.segmentName}
                        fill={entry.fill}
                        fillOpacity={dimmed ? 0.25 : 1}
                        className={onSelectSegment ? "cursor-pointer transition-opacity" : undefined}
                      />
                    );
                  })}
                </Pie>
                <Tooltip
                  allowEscapeViewBox={{ x: true, y: true }}
                  wrapperStyle={{ zIndex: 50, pointerEvents: "none" }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const row = payload[0].payload;
                    return (
                      <div className="rounded-xl bg-white text-slate-900 px-3 py-2 shadow-xl border border-slate-200 text-xs min-w-[215px]">
                        <div className="font-semibold text-slate-900 mb-1 leading-snug">{row.segmentName}</div>
                        <div className="space-y-0.5">
                          <div className="flex items-center justify-between gap-4 whitespace-nowrap">
                            <span className="text-slate-500">Volume SKU</span>
                            <span className="font-mono font-semibold text-teal-700 tabular-nums">
                              {row.skuCount.toLocaleString("id-ID")} ({row.sharePct}%)
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4 whitespace-nowrap">
                            <span className="text-slate-500">Median Harga</span>
                            <span className="font-mono tabular-nums">${row.medianPriceUsd}</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 whitespace-nowrap">
                            <span className="text-slate-500">Kecepatan Med.</span>
                            <span className="font-mono tabular-nums">
                              {(row.medianVelocityPerYear ?? row.medianReviews).toLocaleString("id-ID")}/thn
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4 whitespace-nowrap">
                            <span className="text-slate-500">Avg Rating</span>
                            <span className="font-mono tabular-nums">★ {row.avgRating}</span>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-1">
          {data.map((seg) => {
            const isActive = selectedSegment === seg.segmentName;
            const dimmed = Boolean(selectedSegment && !isActive);
            return (
              <button
                key={seg.segmentName}
                type="button"
                onClick={() => handleToggle(seg.segmentName)}
                className={`w-full rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 text-left transition-all ${
                  onSelectSegment ? "cursor-pointer" : "cursor-default"
                } ${
                  isActive
                    ? "bg-teal-50/90 border-teal-400"
                    : "bg-slate-50/70 border-slate-200/60 hover:border-slate-300"
                } ${dimmed ? "opacity-50" : "opacity-100"}`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: seg.fill }} />
                  <span className="text-[11px] font-medium text-slate-800 truncate">{seg.shortName}</span>
                </span>
                <span className="font-mono text-[11px] font-semibold text-slate-900 tabular-nums shrink-0">
                  {seg.sharePct}%{" "}
                  <span className="font-normal text-slate-400">({seg.skuCount.toLocaleString("id-ID")})</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
      <div className="sm:col-span-5 relative h-[220px]">
        {/* Center Donut KPI placed BELOW chart layer (z-0) so hover tooltip ALWAYS renders cleanly on top */}
        <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center">
          <div className="font-mono font-bold text-xl text-slate-900 tabular-nums">
            {activeSeg ? `${activeSeg.sharePct}%` : totalSkus.toLocaleString("id-ID")}
          </div>
          <div className="text-[10px] uppercase tracking-[0.08em] text-slate-500 font-medium">
            {activeSeg ? activeSeg.shortName : "SKU Bersih"}
          </div>
        </div>
        <div className="relative z-10 w-full h-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="skuCount"
                nameKey="shortName"
                cx="50%"
                cy="50%"
                innerRadius={58}
                outerRadius={88}
                paddingAngle={3}
                stroke="none"
                onClick={(entry: any) => {
                  if (entry?.segmentName) handleToggle(entry.segmentName);
                }}
              >
                {data.map((entry) => {
                  const dimmed = Boolean(selectedSegment && selectedSegment !== entry.segmentName);
                  return (
                    <Cell
                      key={entry.segmentName}
                      fill={entry.fill}
                      fillOpacity={dimmed ? 0.25 : 1}
                      className={onSelectSegment ? "cursor-pointer" : undefined}
                    />
                  );
                })}
              </Pie>
              <Tooltip
                allowEscapeViewBox={{ x: true, y: true }}
                wrapperStyle={{ zIndex: 50, pointerEvents: "none" }}
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const row = payload[0].payload;
                  return (
                    <div className="rounded-xl bg-white text-slate-900 px-3.5 py-2.5 shadow-xl border border-slate-200 text-xs min-w-[235px]">
                      <div className="font-semibold text-slate-900 mb-1.5 leading-snug">{row.segmentName}</div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-4 whitespace-nowrap">
                          <span className="text-slate-500">Volume SKU</span>
                          <span className="font-mono font-semibold text-teal-700 tabular-nums">
                            {row.skuCount.toLocaleString("id-ID")} ({row.sharePct}%)
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4 whitespace-nowrap">
                          <span className="text-slate-500">Median Harga</span>
                          <span className="font-mono tabular-nums">${row.medianPriceUsd}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 whitespace-nowrap">
                          <span className="text-slate-500">Median Ulasan</span>
                          <span className="font-mono tabular-nums">{row.medianReviews.toLocaleString("id-ID")}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 whitespace-nowrap">
                          <span className="text-slate-500">Avg Rating</span>
                          <span className="font-mono tabular-nums">★ {row.avgRating}</span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="sm:col-span-7 space-y-2">
        {data.map((seg) => {
          const isActive = selectedSegment === seg.segmentName;
          return (
            <button
              key={seg.segmentName}
              type="button"
              onClick={() => handleToggle(seg.segmentName)}
              className={`w-full rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-all ${
                onSelectSegment ? "cursor-pointer" : "cursor-default"
              } ${
                isActive
                  ? "bg-teal-50/90 border-teal-400"
                  : "bg-slate-50/80 border-slate-200/70 hover:border-slate-300"
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 mt-1"
                  style={{ backgroundColor: seg.fill }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 truncate">{seg.shortName}</div>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                    Med ${seg.medianPriceUsd} · ★ {seg.avgRating} · {seg.highDemandSharePct}% High-Demand
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono font-semibold text-xs text-slate-900 tabular-nums">
                  {seg.sharePct}%
                </div>
                <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                  {seg.skuCount.toLocaleString("id-ID")} SKU
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. SHAP TOP FEATURE IMPORTANCE HORIZONTAL BAR CHART
 * ==========================================================================*/
export function ShapHorizontalBarChart({
  shapItems,
  height = 285,
}: {
  shapItems: Array<{
    variable: string;
    meanAbsShap: number;
    directionSpearman: number | null;
    directionLabel: string;
    importancePct: number;
  }>;
  height?: number;
}) {
  const data = useMemo(
    () =>
      shapItems
        .filter((s) => s.importancePct > 0)
        .slice(0, 9)
        .map((s) => {
          const cleaned = s.variable
            .replace(" & Non-Linearitas (1–5)", "")
            .replace(" (Nested OOF Word/Char TF-IDF & SVD)", "")
            .replace(" (Word/Char TF-IDF OOF & SVD)", "")
            .replace(" (Store OOF & Stats)", "")
            .replace(" (cat_l4 / Subgroup)", "")
            .replace(" (Sin/Cos)", "")
            .replace(" & Posisi Relatif (USD)", " (USD)");
          const shortVar = cleaned.length > 22 ? `${cleaned.slice(0, 21).trimEnd()}…` : cleaned;
          return {
            ...s,
            shortVar,
            color:
              s.directionSpearman !== null && s.directionSpearman >= 0.2
                ? "#0F766E"
                : "#A8A29E",
          };
        }),
    [shapItems]
  );

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 20, left: 6, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} horizontal={false} />
          <XAxis
            type="number"
            domain={[0, (dataMax: number) => Math.ceil(Math.max(28, dataMax + 2))]}
            tick={{ fontSize: 10, fill: BI_COLORS.axis }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${v}%`}
          />
          <YAxis
            type="category"
            dataKey="shortVar"
            width={142}
            tick={{ fontSize: 11, fill: BI_COLORS.ink }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            wrapperStyle={TOOLTIP_WRAPPER_STYLE}
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const row = payload[0].payload;
              return (
                <div className="rounded-xl bg-white text-slate-900 px-3.5 py-2.5 shadow-lg border border-slate-200 text-xs max-w-[260px]">
                  <div className="font-semibold text-slate-900 mb-1">{row.variable}</div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Kontribusi SHAP</span>
                    <span className="font-mono font-semibold text-teal-700">{row.importancePct}%</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Mean |SHAP|</span>
                    <span className="font-mono">{row.meanAbsShap}</span>
                  </div>
                  {row.directionSpearman !== null && (
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-500">Spearman ρ</span>
                      <span className="font-mono">{row.directionSpearman}</span>
                    </div>
                  )}
                  <div className="text-[11px] text-slate-600 mt-1 pt-1 border-t border-slate-100">
                    {row.directionLabel}
                  </div>
                </div>
              );
            }}
          />
          <Bar dataKey="importancePct" name="Kontribusi SHAP" fill="#0F766E" radius={[0, 6, 6, 0]} barSize={18}>
            {data.map((entry) => (
              <Cell key={entry.variable} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ============================================================================
 * 5. PRICE BAND COMPOSED CHART (SKU VOLUME BARS + HIGH-DEMAND % LINE)
 * ==========================================================================*/
export function PriceBandComposedChart({
  priceBands,
  height = 270,
}: {
  priceBands: Array<{
    band: string;
    skuCount: number;
    avgPriceUsd: number;
    medianReviews: number;
    avgRating: number;
    highDemandSharePct: number;
  }>;
  height?: number;
}) {
  return (
    <div className="space-y-1.5">
      <div style={{ width: "100%", height: Math.max(180, height - 22) }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={priceBands} margin={{ top: 10, right: 6, left: -14, bottom: 2 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} vertical={false} />
            <XAxis
              dataKey="band"
              interval={0}
              tick={{ fontSize: 9.5, fill: BI_COLORS.axis }}
              tickFormatter={(v) =>
                String(v)
                  .replace(/–\$/g, "–")
                  .replace("$110–250", "$110+")
              }
              axisLine={{ stroke: BI_COLORS.grid }}
              tickLine={false}
              padding={{ left: 6, right: 6 }}
            />
            <YAxis
              yAxisId="left"
              tick={{ fontSize: 10.5, fill: BI_COLORS.axis }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              domain={[0, 36]}
              tick={{ fontSize: 10.5, fill: "#D97706" }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip
              wrapperStyle={TOOLTIP_WRAPPER_STYLE}
              content={
                <CustomDarkTooltip
                  titleFormatter={(l) => `Rentang Harga ${l} USD`}
                  valueFormatter={(name, val) =>
                    name.includes("Permintaan") || name.includes("%")
                      ? `${val}%`
                      : `${Number(val).toLocaleString("id-ID")} SKU`
                  }
                />
              }
            />
            <Bar
              yAxisId="left"
              dataKey="skuCount"
              name="Jumlah SKU"
              fill="#D6D3D1"
              radius={[5, 5, 0, 0]}
              maxBarSize={36}
            >
              {priceBands.map((b) => (
                <Cell
                  key={b.band}
                  fill={b.band === "$25–$40" ? "#4E79A7" : "#D6D3D1"}
                />
              ))}
            </Bar>
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="highDemandSharePct"
              name="Permintaan Tinggi (%)"
              stroke="#D97706"
              strokeWidth={2.4}
              dot={{ r: 3.5, fill: "#D97706", strokeWidth: 2, stroke: "#fff" }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#4E79A7]" />
          Jumlah SKU (Titik Puncak $25–$40)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 rounded-full bg-amber-600" />
          Permintaan Tinggi (%)
        </span>
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. 2D K-MEANS PORTFOLIO QUADRANT SCATTER CHART (REAL STRATIFIED SKUs)
 * ==========================================================================*/
export function PortfolioScatterChart({
  catalogSummaries,
  height = 310,
  selectedCategory = null,
  selectedSegment = null,
}: {
  catalogSummaries: Array<{
    id: string;
    name: string;
    brand: string;
    category?: string;
    priceUsd: number;
    reviewCount: number;
    rating: number;
    mlSegmentName: string;
  }>;
  height?: number;
  selectedCategory?: string | null;
  selectedSegment?: string | null;
}) {
  const clusterSeries = useMemo(() => {
    const groups: Record<string, Array<{ x: number; y: number; name: string; brand: string; rating: number; rawReviews: number; seg: string }>> = {};
    const names = Object.keys(CLUSTER_COLORS);
    for (const n of names) groups[n] = [];

    const filtered = catalogSummaries.filter((s) => {
      if (selectedCategory && s.category !== selectedCategory) return false;
      if (selectedSegment && s.mlSegmentName !== selectedSegment) return false;
      return true;
    });

    // Deterministic stratified sampling (up to 65 SKUs per cluster) so chart stays silky smooth
    const counts: Record<string, number> = {};
    for (let i = 0; i < filtered.length; i++) {
      const s = filtered[i];
      const seg = s.mlSegmentName;
      if (!groups[seg]) continue;
      counts[seg] = (counts[seg] || 0) + 1;
      if (groups[seg].length < 65 && (counts[seg] % 2 === 1 || groups[seg].length < 25)) {
        groups[seg].push({
          x: Math.min(200, Math.round(s.priceUsd * 10) / 10),
          y: Math.round(Math.log10(Math.max(1, s.reviewCount)) * 100) / 100,
          name: s.name,
          brand: s.brand,
          rating: s.rating,
          rawReviews: s.reviewCount,
          seg,
        });
      }
    }
    return names
      .filter((seg) => !selectedSegment || seg === selectedSegment)
      .map((seg) => ({
        seg,
        shortName: CLUSTER_SHORT[seg] || seg,
        color: CLUSTER_COLORS[seg],
        points: groups[seg] || [],
      }));
  }, [catalogSummaries, selectedCategory, selectedSegment]);

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 12, right: 16, left: -6, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} />
          <XAxis
            type="number"
            dataKey="x"
            name="Harga"
            domain={[0, 200]}
            tick={{ fontSize: 11, fill: BI_COLORS.axis }}
            tickFormatter={(v) => `$${v}`}
            axisLine={{ stroke: BI_COLORS.grid }}
            tickLine={false}
          />
          <YAxis
            type="number"
            dataKey="y"
            name="Log10 Ulasan"
            domain={[0.8, 5.2]}
            tick={{ fontSize: 11, fill: BI_COLORS.axis }}
            tickFormatter={(v) => {
              const approx = Math.round(Math.pow(10, Number(v)));
              return approx >= 1000 ? `${Math.round(approx / 1000)}k` : `${approx}`;
            }}
            axisLine={false}
            tickLine={false}
          />
          <ZAxis range={[34, 34]} />
          <ReferenceLine x={45} stroke="#D6D3D1" strokeDasharray="4 4" />
          <ReferenceLine y={2.7} stroke="#D6D3D1" strokeDasharray="4 4" />
          <Tooltip
            wrapperStyle={TOOLTIP_WRAPPER_STYLE}
            cursor={{ strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const p = payload[0].payload;
              return (
                <div className="rounded-xl bg-white text-slate-900 px-3.5 py-2.5 shadow-lg border border-slate-200 text-xs max-w-[250px]">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">{p.brand}</div>
                  <div className="font-semibold text-slate-900 leading-snug mb-1.5 line-clamp-2">{p.name}</div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Harga</span>
                    <span className="font-mono font-semibold text-slate-900">${p.x}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Ulasan Aktual</span>
                    <span className="font-mono font-semibold text-teal-700">{p.rawReviews.toLocaleString("id-ID")}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Rating</span>
                    <span className="font-mono">★ {p.rating}</span>
                  </div>
                  <div className="text-[11px] text-slate-600 mt-1 pt-1 border-t border-slate-100">
                    {CLUSTER_SHORT[p.seg] || p.seg}
                  </div>
                </div>
              );
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          {clusterSeries.map((c) => (
            <Scatter
              key={c.seg}
              name={c.shortName}
              data={c.points}
              fill={c.color}
              fillOpacity={0.78}
            />
          ))}
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ============================================================================
 * 7. 15-MODEL BENCHMARK GROUPED BAR CHART (REGRESSION / CLF / TIME-SERIES)
 * ==========================================================================*/
export function ModelBenchmarkGroupedBarChart({
  regressionModels,
  classificationModels,
  timeSeriesModels,
  height = 270,
}: {
  regressionModels: Array<{ model: string; cvR2Mean: number; r2: number; mae: number }>;
  classificationModels: Array<{ model: string; cvAucMean: number; rocAuc: number; f1Score: number }>;
  timeSeriesModels: Array<{ model: string; mapePct: number; rollingCvMapePct: number }>;
  height?: number;
}) {
  const [mode, setMode] = useState<"reg" | "clf" | "ts">("reg");

  const shortModel = (name: string) =>
    name
      .replace("Stacking Ensemble (XGB+LGB+RF)", "Stacking (XGB+LGB+RF)")
      .replace(" Regressor", "")
      .replace(" Classifier", "")
      .replace("Holt-Winters Damped Seasonal (Add, s=12)", "Holt-Winters")
      .replace("3-Month Moving Average", "3M Moving Avg")
      .replace("SARIMA(1, 0, 1)x(1, 0, 0, 12)", "SARIMA")
      .replace("Seasonal Naive (Lag-12)", "Seasonal Naive");

  const chartData = useMemo(() => {
    if (mode === "reg") {
      return regressionModels.map((m) => ({
        name: shortModel(m.model),
        fullName: m.model,
        metricA: Number(m.cvR2Mean.toFixed(4)),
        metricB: Number(m.r2.toFixed(4)),
      }));
    }
    if (mode === "clf") {
      return classificationModels.map((m) => ({
        name: shortModel(m.model),
        fullName: m.model,
        metricA: Number(m.cvAucMean.toFixed(4)),
        metricB: Number(m.rocAuc.toFixed(4)),
      }));
    }
    return timeSeriesModels.map((m) => ({
      name: shortModel(m.model),
      fullName: m.model,
      metricA: Number(m.mapePct.toFixed(2)),
      metricB: Number(m.rollingCvMapePct.toFixed(2)),
    }));
  }, [mode, regressionModels, classificationModels, timeSeriesModels]);

  const labels =
    mode === "reg"
      ? { a: "5-Fold CV R²", b: "Hold-Out Test R²", colA: "#D6D3D1", colB: "#0F766E", suffix: "", domain: [0.15, 0.45] as [number, number] }
      : mode === "clf"
      ? { a: "5-Fold CV AUC", b: "Hold-Out Test AUC", colA: "#D6D3D1", colB: "#0F766E", suffix: "", domain: [0.65, 0.8] as [number, number] }
      : { a: "Hold-Out MAPE (%)", b: "Rolling CV MAPE (%)", colA: "#0F766E", colB: "#94A3B8", suffix: "%", domain: [0, 30] as [number, number] };

  return (
    <div className="space-y-3">
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
        {(
          [
            { id: "reg", label: "Regresi (5 Model · R²)" },
            { id: "clf", label: "Klasifikasi (5 Model · AUC)" },
            { id: "ts", label: "Time-Series (4 Model · MAPE ↓)" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMode(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              mode === tab.id
                ? "bg-white text-teal-700 font-semibold shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 10.5, fill: BI_COLORS.axis }}
              axisLine={{ stroke: BI_COLORS.grid }}
              tickLine={false}
            />
            <YAxis
              domain={labels.domain}
              tick={{ fontSize: 11, fill: BI_COLORS.axis }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `${v}${labels.suffix}`}
            />
            <Tooltip
              wrapperStyle={TOOLTIP_WRAPPER_STYLE}
              content={
                <CustomDarkTooltip
                  titleFormatter={(_, row) => row?.fullName || ""}
                  valueFormatter={(_, val) => `${val}${labels.suffix}`}
                />
              }
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="metricA" name={labels.a} fill={labels.colA} radius={[5, 5, 0, 0]} maxBarSize={32} />
            <Bar dataKey="metricB" name={labels.b} fill={labels.colB} radius={[5, 5, 0, 0]} maxBarSize={32} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ============================================================================
 * 8. 5-CATEGORY HETEROGENEITY SUB-R² BAR CHART
 * ==========================================================================*/
export function CategorySubR2BarChart({
  byCategory,
  overallR2 = 0.36,
  height = 230,
}: {
  byCategory: Array<{ category: string; label: string; testCount: number; maeLog: number; r2: number }>;
  overallR2?: number;
  height?: number;
}) {
  const data = useMemo(
    () =>
      [...byCategory]
        .sort((a, b) => b.r2 - a.r2)
        .map((c) => ({
          ...c,
          shortLabel: c.label.split(" (")[0],
        })),
    [byCategory]
  );

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 24, right: 24, left: 6, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} horizontal={false} />
          <XAxis
            type="number"
            domain={[0.1, 0.55]}
            tick={{ fontSize: 10.5, fill: BI_COLORS.axis }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="shortLabel"
            width={132}
            tick={{ fontSize: 11, fill: BI_COLORS.ink }}
            axisLine={false}
            tickLine={false}
          />
          <ReferenceLine
            x={overallR2}
            stroke="#94A3B8"
            strokeDasharray="4 4"
            label={{ value: `Avg ${overallR2}`, position: "top", fill: "#64748B", fontSize: 10 }}
          />
          <Tooltip
            wrapperStyle={TOOLTIP_WRAPPER_STYLE}
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const r = payload[0].payload;
              return (
                <div className="rounded-xl bg-white text-slate-900 px-3.5 py-2.5 shadow-lg border border-slate-200 text-xs">
                  <div className="font-semibold text-slate-900 mb-1">{r.label}</div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Test Sub-R²</span>
                    <span className="font-mono font-semibold text-teal-700">{r.r2}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">MAE (Log)</span>
                    <span className="font-mono">{r.maeLog}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Sampel Test</span>
                    <span className="font-mono">{r.testCount} SKU</span>
                  </div>
                </div>
              );
            }}
          />
          <Bar dataKey="r2" name="Test Sub-R²" fill="#0F766E" radius={[0, 6, 6, 0]} barSize={20}>
            {data.map((entry) => (
              <Cell
                key={entry.category}
                fill={entry.r2 >= overallR2 ? "#0F766E" : "#D6D3D1"}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ============================================================================
 * 9. 5-QUINTILE PREDICTED VS ACTUAL CALIBRATION LINE CHART
 * ==========================================================================*/
export function QuintileCalibrationChart({
  quintiles,
  height = 230,
}: {
  quintiles: Array<{
    quintile: string;
    count: number;
    meanPredictedLog: number;
    meanActualLog: number;
    medianActualReviews: number;
    medianPredictedReviews: number;
  }>;
  height?: number;
}) {
  const data = useMemo(
    () =>
      quintiles.map((q) => ({
        ...q,
        shortQ: q.quintile.split(" ")[0],
      })),
    [quintiles]
  );

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} vertical={false} />
          <XAxis
            dataKey="shortQ"
            tick={{ fontSize: 11, fill: BI_COLORS.axis }}
            axisLine={{ stroke: BI_COLORS.grid }}
            tickLine={false}
          />
          <YAxis
            domain={[1.5, 7.5]}
            tick={{ fontSize: 11, fill: BI_COLORS.axis }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            wrapperStyle={TOOLTIP_WRAPPER_STYLE}
            content={
              <CustomDarkTooltip
                titleFormatter={(_, row) => `Kuintil ${row?.quintile} (n=${row?.count})`}
                valueFormatter={(_, val) => `${Number(val).toFixed(3)} log`}
              />
            }
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Line
            type="monotone"
            dataKey="meanActualLog"
            name="Aktual Log-Demand"
            stroke="#94A3B8"
            strokeWidth={2.4}
            dot={{ r: 4, fill: "#64748B" }}
          />
          <Line
            type="monotone"
            dataKey="meanPredictedLog"
            name="Prediksi ML Log-Demand"
            stroke="#0F766E"
            strokeWidth={2.4}
            strokeDasharray="5 4"
            dot={{ r: 4, fill: "#0F766E" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ============================================================================
 * 10. TOP BRANDS & SUB-CATEGORIES RANKING BAR CHART
 * ==========================================================================*/
export function TopBrandsAndSubgroupsChart({
  topBrands,
  subgroups,
  selectedCategory = null,
  height = 240,
}: {
  topBrands: Array<{
    brand: string;
    skuCount: number;
    medianPriceUsd: number;
    medianReviews: number;
    avgRating: number;
    highDemandSharePct: number;
  }>;
  subgroups: Array<{
    subgroup: string;
    category?: string;
    skuCount: number;
    medianPriceUsd: number;
    medianVelocityPerYear: number;
    highDemandSharePct: number;
  }>;
  selectedCategory?: string | null;
  height?: number;
}) {
  const [view, setView] = useState<"subgroups" | "brands">("subgroups");

  const shortSubgroup = (name: string) => {
    const map: Record<string, string> = {
      "T-Shirt, Tops & Blouses": "Kaos & Blus",
      "Dresses & Jumpsuits": "Gaun & Jumpsuit",
      "Activewear & Athleisure": "Pakaian Olahraga",
      "Shirts & Polo": "Kemeja & Polo",
      "Sneakers & Athletic Shoes": "Sneakers & Sport",
      "Sandals, Flats & Mules": "Sandal & Flat",
      "Formal Shoes, Loafers & Heels": "Loafers & Heels",
      "Jackets, Coats & Blazers": "Jaket & Blazer",
      "Sweaters & Hoodies": "Sweater & Hoodie",
      "Scarves & Wraps": "Syal & Outer",
      "Jeans & Denim": "Celana Jeans",
      "Pants & Trousers": "Celana Panjang",
      "Shorts": "Celana Pendek",
      "Skirts": "Rok",
      "Boots": "Sepatu Boots",
      "Fashion Accessories": "Aksesori Fesyen",
      "Bags & Wallets": "Tas & Dompet",
    };
    if (map[name]) return map[name];
    return name.length > 17 ? name.slice(0, 16).trimEnd() + "…" : name;
  };

  const data = useMemo(() => {
    if (view === "subgroups") {
      const pool = selectedCategory
        ? subgroups.filter((s) => s.category === selectedCategory)
        : subgroups;
      return [...pool]
        .sort((a, b) => b.medianVelocityPerYear - a.medianVelocityPerYear)
        .slice(0, 8)
        .map((s) => ({
          label: shortSubgroup(s.subgroup),
          fullLabel: `${shortSubgroup(s.subgroup)} (${s.subgroup})`,
          value: s.medianVelocityPerYear,
          secondary: `${s.skuCount} SKU · Median $${s.medianPriceUsd} · ${s.highDemandSharePct}% Permintaan Tinggi`,
          unit: "ulasan/thn",
        }));
    }
    return [...topBrands]
      .sort((a, b) => b.highDemandSharePct - a.highDemandSharePct)
      .slice(0, 8)
      .map((b) => ({
        label: b.brand.length > 16 ? b.brand.slice(0, 15).trimEnd() + "…" : b.brand,
        fullLabel: b.brand,
        value: b.highDemandSharePct,
        secondary: `${b.skuCount} SKU · Median $${b.medianPriceUsd} · ★ ${b.avgRating}`,
        unit: "% Permintaan Tinggi",
      }));
  }, [view, topBrands, subgroups, selectedCategory]);

  return (
    <div className="space-y-2.5">
      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 border border-stone-200/80">
        <button
          type="button"
          onClick={() => setView("subgroups")}
          className={`px-3 py-1 rounded-lg text-[11.5px] font-medium cursor-pointer transition-all ${
            view === "subgroups"
              ? "bg-white text-zinc-900 font-semibold shadow-sm"
              : "text-stone-600 hover:text-zinc-900"
          }`}
        >
          8 Subkategori Teratas
        </button>
        <button
          type="button"
          onClick={() => setView("brands")}
          className={`px-3 py-1 rounded-lg text-[11.5px] font-medium cursor-pointer transition-all ${
            view === "brands"
              ? "bg-white text-zinc-900 font-semibold shadow-sm"
              : "text-stone-600 hover:text-zinc-900"
          }`}
        >
          8 Merek Teratas
        </button>
      </div>

      <div style={{ width: "100%", height: Math.max(height, 224) }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 2, right: 14, left: 2, bottom: 2 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} horizontal={false} />
            <XAxis
              type="number"
              tick={{ fontSize: 10, fill: BI_COLORS.axis }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => (view === "brands" ? `${v}%` : `${v}`)}
            />
            <YAxis
              type="category"
              dataKey="label"
              interval={0}
              width={118}
              tick={{ fontSize: 10, fill: BI_COLORS.ink }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              wrapperStyle={TOOLTIP_WRAPPER_STYLE}
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const r = payload[0].payload;
                return (
                  <div className="rounded-xl bg-white text-zinc-900 px-3.5 py-2.5 shadow-lg border border-stone-200 text-xs max-w-[260px]">
                    <div className="font-semibold text-zinc-900 mb-1">{r.fullLabel}</div>
                    <div className="font-mono font-semibold text-teal-700">
                      {r.value} {r.unit}
                    </div>
                    <div className="text-[11px] text-stone-500 mt-1">{r.secondary}</div>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="value"
              fill={view === "subgroups" ? "#0F766E" : "#D97706"}
              radius={[0, 5, 5, 0]}
              barSize={15}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ============================================================================
 * 11. DEMAND VS STOCK VS ROP GROUPED BAR CHART (INVENTORY DECISION ENGINE)
 * ==========================================================================*/
export function DemandVsStockGroupedChart({
  rows,
  height = 280,
}: {
  rows: Array<{
    skuId: string;
    label: string;
    projectedDemand: number;
    currentStock: number;
    reorderPoint: number;
    status: "UNDERSTOCK" | "OPTIMAL" | "OVERSTOCK";
  }>;
  height?: number;
}) {
  const data = useMemo(
    () =>
      rows.slice(0, 12).map((r) => ({
        ...r,
        shortLabel: r.label.length > 16 ? r.label.slice(0, 15) + "…" : r.label,
      })),
    [rows]
  );

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} vertical={false} />
          <XAxis
            dataKey="shortLabel"
            tick={{ fontSize: 10, fill: BI_COLORS.axis }}
            axisLine={{ stroke: BI_COLORS.grid }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: BI_COLORS.axis }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            wrapperStyle={TOOLTIP_WRAPPER_STYLE}
            content={
              <CustomDarkTooltip
                titleFormatter={(_, row) => `${row?.skuId} · ${row?.label} (${row?.status})`}
                valueFormatter={(_, val) => `${Number(val).toLocaleString("id-ID")} unit`}
              />
            }
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar
            dataKey="projectedDemand"
            name="Proyeksi Permintaan ML"
            fill="#0F766E"
            radius={[5, 5, 0, 0]}
            maxBarSize={24}
          />
          <Bar
            dataKey="currentStock"
            name="Stok Gudang Saat Ini"
            fill="#4E79A7"
            radius={[5, 5, 0, 0]}
            maxBarSize={24}
          >
            {data.map((entry) => (
              <Cell
                key={entry.skuId}
                fill={
                  entry.status === "UNDERSTOCK"
                    ? BI_COLORS.crimson
                    : entry.status === "OVERSTOCK"
                    ? BI_COLORS.amber
                    : "#4E79A7"
                }
              />
            ))}
          </Bar>
          <Bar
            dataKey="reorderPoint"
            name="Reorder Point (ROP)"
            fill="#D6D3D1"
            radius={[5, 5, 0, 0]}
            maxBarSize={24}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ============================================================================
 * 12. CONFUSION MATRIX HEATMAP + CRISP-DM FUNNEL VISUAL CARDS
 * ==========================================================================*/
export function ConfusionMatrixHeatmap({
  thresholdOpt,
}: {
  thresholdOpt: {
    optimalThreshold: number;
    optimalTestF1: number;
    optimalTestAccuracyPct: number;
    optimalTestPrecisionPct: number;
    optimalTestRecallPct: number;
    optimalConfusionMatrix: { tn: number; fp: number; fn: number; tp: number };
  };
}) {
  const cm = thresholdOpt.optimalConfusionMatrix;
  const total = cm.tn + cm.fp + cm.fn + cm.tp;
  const pct = (v: number) => `${((v / Math.max(1, total)) * 100).toFixed(1)}%`;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5 text-center">
        <div className="rounded-xl bg-teal-50/70 border border-teal-200/70 p-3.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-700">
            True Negative (TN)
          </div>
          <div className="font-mono font-bold text-2xl text-slate-900 mt-1 tabular-nums">{cm.tn}</div>
          <div className="text-[11px] font-mono text-slate-600">{pct(cm.tn)} · Non-High Tepat</div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            False Positive (FP)
          </div>
          <div className="font-mono font-bold text-2xl text-slate-900 mt-1 tabular-nums">{cm.fp}</div>
          <div className="text-[11px] font-mono text-slate-500">{pct(cm.fp)} · Konservatif</div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            False Negative (FN)
          </div>
          <div className="font-mono font-bold text-2xl text-slate-900 mt-1 tabular-nums">{cm.fn}</div>
          <div className="text-[11px] font-mono text-slate-500">{pct(cm.fn)} · Terlewat</div>
        </div>
        <div className="rounded-xl bg-teal-700 text-white p-3.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-100">
            True Positive (TP)
          </div>
          <div className="font-mono font-bold text-2xl text-white mt-1 tabular-nums">{cm.tp}</div>
          <div className="text-[11px] font-mono text-teal-100">{pct(cm.tp)} · High-Demand Tepat</div>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2 text-center pt-1">
        <div className="rounded-lg bg-slate-50 border border-slate-200/70 py-2 px-1">
          <div className="text-[10px] text-slate-500">Threshold</div>
          <div className="font-mono font-semibold text-xs text-slate-900">{thresholdOpt.optimalThreshold}</div>
        </div>
        <div className="rounded-lg bg-slate-50 border border-slate-200/70 py-2 px-1">
          <div className="text-[10px] text-slate-500">F1-Score</div>
          <div className="font-mono font-semibold text-xs text-teal-700">{thresholdOpt.optimalTestF1}</div>
        </div>
        <div className="rounded-lg bg-slate-50 border border-slate-200/70 py-2 px-1">
          <div className="text-[10px] text-slate-500">Recall</div>
          <div className="font-mono font-semibold text-xs text-slate-900">{thresholdOpt.optimalTestRecallPct}%</div>
        </div>
        <div className="rounded-lg bg-slate-50 border border-slate-200/70 py-2 px-1">
          <div className="text-[10px] text-slate-500">Akurasi</div>
          <div className="font-mono font-semibold text-xs text-slate-900">{thresholdOpt.optimalTestAccuracyPct}%</div>
        </div>
      </div>
    </div>
  );
}

export function CrispDmFunnelVisual({
  stages,
  accent = BI_COLORS.slate,
}: {
  stages: Array<{ stage: string; rows: number; removed: number; reason: string }>;
  accent?: string;
}) {
  const maxRows = Math.max(1, stages[0]?.rows || 1);

  return (
    <div className="space-y-2.5">
      {stages.map((s, idx) => {
        const pct = Math.max(8, Math.round((s.rows / maxRows) * 100));
        return (
          <div key={s.stage} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-900 truncate">{s.stage}</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                {s.rows.toLocaleString("id-ID")}
                {s.removed > 0 && (
                  <span className="text-[10px] text-slate-400 ml-1.5">
                    (-{s.removed.toLocaleString("id-ID")})
                  </span>
                )}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: idx === stages.length - 1 ? "#0F766E" : accent,
                  opacity: idx === stages.length - 1 ? 1 : Math.max(0.45, 0.9 - idx * 0.1),
                }}
              />
            </div>
            <div className="text-[10.5px] text-slate-500 leading-snug">{s.reason}</div>
          </div>
        );
      })}
    </div>
  );
}

/* ============================================================================
 * 13. 5-CATEGORY FASHION MIX DONUT CHART (DISTINCT EDITORIAL FASHION PALETTE)
 * ==========================================================================*/
const CATEGORY_COLORS: Record<string, string> = {
  atasan: "#27272A",      // Obsidian Charcoal (distinct from Teal/Steel)
  sepatu: "#7E4E9C",      // Muted Royal Plum (distinct from Terracotta)
  outer_hijab: "#5A8F58", // Botanical Sage Olive (distinct from Petrol Teal)
  aksesoris: "#B84A6E",   // Dusty Berry Rose (distinct from Amber)
  bawahan: "#9C7A54",     // Warm Saddle Taupe
};

const CATEGORY_SHORT: Record<string, string> = {
  atasan: "Atasan & Dress",
  sepatu: "Sepatu",
  outer_hijab: "Outer & Knit",
  aksesoris: "Tas & Akses.",
  bawahan: "Bawahan",
};

export function CategoryMixDonutChart({
  categories,
  selectedCategory = null,
  onSelectCategory,
}: {
  categories: Array<{
    category: string;
    label: string;
    skuCount: number;
    sharePct: number;
    medianPriceUsd: number;
    medianVelocityPerYear: number;
    avgRating: number;
    highDemandSharePct: number;
  }>;
  selectedCategory?: string | null;
  onSelectCategory?: (category: string | null) => void;
}) {
  const data = useMemo(
    () =>
      [...categories]
        .sort((a, b) => b.skuCount - a.skuCount)
        .map((c) => ({
          ...c,
          shortName: CATEGORY_SHORT[c.category] || c.label.split(" (")[0],
          fill: CATEGORY_COLORS[c.category] || "#94A3B8",
        })),
    [categories]
  );

  const activeCat = useMemo(
    () => (selectedCategory ? data.find((d) => d.category === selectedCategory) || null : null),
    [data, selectedCategory]
  );

  const handleToggle = (cat: string) => {
    if (!onSelectCategory) return;
    onSelectCategory(selectedCategory === cat ? null : cat);
  };

  return (
    <div className="space-y-2.5">
      <div className="relative h-[182px]">
        <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center text-center">
          <div className="w-[90px] flex flex-col items-center justify-center">
            <div className="font-mono font-bold text-[19px] text-slate-900 tabular-nums leading-tight">
              {activeCat ? `${activeCat.sharePct}%` : `${data.length || 5}`}
            </div>
            <div className="text-[9px] uppercase tracking-[0.06em] text-slate-500 font-semibold truncate w-full mt-0.5">
              {activeCat ? activeCat.shortName : "Jenis Produk"}
            </div>
          </div>
        </div>
        <div className="relative z-10 w-full h-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="skuCount"
                nameKey="shortName"
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={77}
                paddingAngle={2.5}
                stroke="none"
                onClick={(entry: any) => {
                  if (entry?.category) handleToggle(entry.category);
                }}
              >
                {data.map((entry) => {
                  const dimmed = Boolean(selectedCategory && selectedCategory !== entry.category);
                  return (
                    <Cell
                      key={entry.category}
                      fill={entry.fill}
                      fillOpacity={dimmed ? 0.25 : 1}
                      className={onSelectCategory ? "cursor-pointer transition-opacity" : undefined}
                    />
                  );
                })}
              </Pie>
              <Tooltip
                allowEscapeViewBox={{ x: true, y: true }}
                wrapperStyle={{ zIndex: 50, pointerEvents: "none" }}
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const r = payload[0].payload;
                  return (
                    <div className="rounded-xl bg-white text-slate-900 px-3 py-2 shadow-xl border border-slate-200 text-xs min-w-[215px]">
                      <div className="font-semibold text-slate-900 mb-1 leading-snug">{r.label.split(" (")[0]}</div>
                      <div className="space-y-0.5">
                        <div className="flex justify-between gap-4 whitespace-nowrap">
                          <span className="text-slate-500">Volume SKU</span>
                          <span className="font-mono font-semibold text-teal-700">
                            {r.skuCount.toLocaleString("id-ID")} ({r.sharePct}%)
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 whitespace-nowrap">
                          <span className="text-slate-500">Kecepatan Med.</span>
                          <span className="font-mono">{r.medianVelocityPerYear}/thn</span>
                        </div>
                        <div className="flex justify-between gap-4 whitespace-nowrap">
                          <span className="text-slate-500">Median Harga</span>
                          <span className="font-mono">${r.medianPriceUsd}</span>
                        </div>
                        <div className="flex justify-between gap-4 whitespace-nowrap">
                          <span className="text-slate-500">High-Demand</span>
                          <span className="font-mono">{r.highDemandSharePct}%</span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="space-y-1">
        {data.map((c) => {
          const isActive = selectedCategory === c.category;
          const dimmed = Boolean(selectedCategory && !isActive);
          return (
            <button
              key={c.category}
              type="button"
              onClick={() => handleToggle(c.category)}
              className={`w-full rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 text-left transition-all ${
                onSelectCategory ? "cursor-pointer" : "cursor-default"
              } ${
                isActive
                  ? "bg-teal-50/90 border-teal-400"
                  : "bg-slate-50/70 border-slate-200/60 hover:border-slate-300"
              } ${dimmed ? "opacity-50" : "opacity-100"}`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.fill }} />
                <span className="text-[11px] font-medium text-slate-800 truncate">{c.shortName}</span>
              </span>
              <span className="font-mono text-[11px] font-semibold text-slate-900 tabular-nums shrink-0">
                {c.sharePct}%{" "}
                <span className="text-[10px] font-normal text-slate-400">({Math.round(c.medianVelocityPerYear)}/thn)</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
 * 14. ABC-XYZ VISUAL MATRIX HEATMAP + PARETO STACKED BAR (POWER BI TILE)
 * ==========================================================================*/
export function AbcXyzMiniHeatmapChart({
  abcSummary,
  matrixCells,
}: {
  abcSummary: Array<{ abcClass: string; skuCount: number; skuSharePct: number; revenueSharePct: number }>;
  matrixCells: Array<{
    cell: string;
    abcClass: string;
    xyzClass: string;
    skuCount: number;
    skuSharePct: number;
    revenueSharePct: number;
    recommendedServiceLevel: string;
    policyTitle: string;
  }>;
}) {
  const [activeCell, setActiveCell] = useState<string>("AX");

  const byCell = useMemo(() => {
    const map: Record<string, (typeof matrixCells)[number]> = {};
    for (const c of matrixCells || []) map[c.cell] = c;
    return map;
  }, [matrixCells]);

  const rows: Array<{ code: "A" | "B" | "C"; label: string; sub: string; color: string }> = [
    { code: "A", label: "Nilai Tinggi", sub: "80% nilai", color: "#0F766E" },
    { code: "B", label: "Menengah", sub: "15% nilai", color: "#D97706" },
    { code: "C", label: "Rendah", sub: "5% nilai", color: "#A8A29E" },
  ];

  const cols: Array<{ code: "X" | "Y" | "Z"; label: string }> = [
    { code: "X", label: "Stabil" },
    { code: "Y", label: "Musiman" },
    { code: "Z", label: "Fluktuatif" },
  ];

  const PRIORITY_META: Record<
    string,
    {
      tag: string;
      title: string;
      action: string;
      cellClass: string;
      badgeClass: string;
      valueClass: string;
      skuClass: string;
    }
  > = {
    AX: {
      tag: "P1 · Utama",
      title: "Prioritas 1 — Nilai Tinggi & Stabil",
      action: "Restok rutin otomatis (EOQ + Safety Stock tinggi) agar produk penopang utama tidak pernah kosong.",
      cellClass: "bg-[#0F766E] border-[#0D5F59] text-white",
      badgeClass: "bg-white/20 text-white",
      valueClass: "text-white",
      skuClass: "text-teal-100",
    },
    AY: {
      tag: "P2 · Musiman",
      title: "Prioritas 2 — Nilai Tinggi & Musiman",
      action: "Tambah stok pengaman menjelang puncak musim (Januari, Juli, Desember) lalu turunkan saat off-peak.",
      cellClass: "bg-teal-100/90 border-teal-400/80 text-teal-950",
      badgeClass: "bg-teal-700/15 text-teal-900",
      valueClass: "text-teal-950",
      skuClass: "text-teal-800/80",
    },
    AZ: {
      tag: "P2 · Waspada",
      title: "Prioritas 2 — Nilai Tinggi & Fluktuatif",
      action: "Pantau ketat per minggu dengan buffer CQR terkalibrasi; hindari pemesanan borongan sekaligus.",
      cellClass: "bg-amber-100/80 border-amber-400/80 text-amber-950",
      badgeClass: "bg-amber-700/15 text-amber-900",
      valueClass: "text-amber-950",
      skuClass: "text-amber-900/75",
    },
    BX: {
      tag: "P3 · Rutin",
      title: "Prioritas 3 — Nilai Menengah & Stabil",
      action: "Kelola dengan jadwal isi ulang berkala dan batas ROP standar secara efisien.",
      cellClass: "bg-[#EEF4FA] border-[#4E79A7]/50 text-slate-900",
      badgeClass: "bg-[#4E79A7]/15 text-[#2B4C7E]",
      valueClass: "text-slate-900",
      skuClass: "text-slate-600",
    },
    BY: {
      tag: "P3 · Buffer",
      title: "Prioritas 3 — Nilai Menengah & Musiman",
      action: "Sesuaikan kuantitas order mengikuti indeks musiman bulanan agar modal kerja tetap efisien.",
      cellClass: "bg-amber-50 border-amber-300/80 text-amber-950",
      badgeClass: "bg-amber-500/15 text-amber-800",
      valueClass: "text-zinc-900",
      skuClass: "text-stone-600",
    },
    BZ: {
      tag: "Selektif",
      title: "Pantau Selektif — Nilai Menengah & Fluktuatif",
      action: "Batasi stok gudang di level konservatif dan evaluasi ulang performa per triwulan.",
      cellClass: "bg-stone-100/90 border-stone-300 text-zinc-900",
      badgeClass: "bg-stone-300/60 text-stone-700",
      valueClass: "text-zinc-900",
      skuClass: "text-stone-500",
    },
    CX: {
      tag: "Minimum",
      title: "Stok Minimum — Nilai Rendah & Stabil",
      action: "Simpan persediaan minimum saja dengan pemesanan jarang agar biaya simpan tetap rendah.",
      cellClass: "bg-slate-50 border-slate-200 text-slate-800",
      badgeClass: "bg-slate-200/70 text-slate-600",
      valueClass: "text-slate-800",
      skuClass: "text-slate-500",
    },
    CY: {
      tag: "Terbatas",
      title: "Stok Terbatas — Nilai Rendah & Musiman",
      action: "Sediakan stok terbatas khusus periode puncak musim; hindari restok di luar musim ramai.",
      cellClass: "bg-stone-50 border-stone-200/90 text-stone-800",
      badgeClass: "bg-stone-200/70 text-stone-600",
      valueClass: "text-stone-800",
      skuClass: "text-stone-500",
    },
    CZ: {
      tag: "Deadstock",
      title: "Risiko Deadstock — Nilai Rendah & Fluktuatif",
      action: "Hindari penumpukan gudang; terapkan beli sesuai pesanan (make-to-order) atau promo clearance.",
      cellClass: "bg-red-50/90 border-red-300 text-red-900",
      badgeClass: "bg-red-600/15 text-red-700",
      valueClass: "text-red-700",
      skuClass: "text-red-700/80",
    },
  };

  const activeMeta = PRIORITY_META[activeCell] || PRIORITY_META.AX;
  const activeData = byCell[activeCell];

  return (
    <div className="space-y-3">
      {/* Kontribusi Nilai Portofolio (Tanpa Jargon A/B/C) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-stone-600">
          <span className="font-medium">Kontribusi Nilai Portofolio</span>
          <span className="font-mono text-[10.5px] text-zinc-700">Tinggi 80% · Menengah 15% · Rendah 5%</span>
        </div>
        <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-stone-100">
          {(abcSummary || []).map((a) => {
            const tier = rows.find((r) => r.code === a.abcClass);
            return (
              <div
                key={a.abcClass}
                style={{
                  width: `${a.revenueSharePct}%`,
                  backgroundColor: tier?.color || "#D6D3D1",
                }}
                title={`${tier?.label || a.abcClass}: ${a.skuSharePct}% SKU → ${a.revenueSharePct}% kontribusi nilai`}
                className="h-full transition-all"
              />
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-stone-500">
          {(abcSummary || []).map((a) => {
            const tier = rows.find((r) => r.code === a.abcClass);
            return (
              <span key={a.abcClass} className="inline-flex items-center gap-1">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: tier?.color || "#D6D3D1" }}
                />
                <span>{tier?.label}:</span>
                <b className="font-mono text-zinc-700">{a.skuSharePct}% SKU</b>
              </span>
            );
          })}
        </div>
      </div>

      {/* 3x3 Peta Prioritas Heatmap Interaktif */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-12 gap-1.5 text-center text-[10px] font-semibold text-stone-500">
          <div className="col-span-3 text-left pl-1 text-stone-400">Nilai \ Pola</div>
          {cols.map((col) => (
            <div key={col.code} className="col-span-3">
              {col.label}
            </div>
          ))}
        </div>

        {rows.map((r) => (
          <div key={r.code} className="grid grid-cols-12 gap-1.5 items-stretch">
            <div className="col-span-3 flex flex-col justify-center pl-1 pr-0.5 leading-tight">
              <span className="text-[10.5px] font-semibold text-zinc-800">{r.label}</span>
              <span className="text-[9.5px] font-mono text-stone-400">{r.sub}</span>
            </div>
            {cols.map((col) => {
              const key = `${r.code}${col.code}`;
              const c = byCell[key];
              const meta = PRIORITY_META[key];
              const isSelected = activeCell === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveCell(key)}
                  onMouseEnter={() => setActiveCell(key)}
                  className={`col-span-3 rounded-lg border px-1.5 py-2 text-center flex flex-col items-center justify-center transition-all cursor-pointer ${
                    meta.cellClass
                  } ${isSelected ? "ring-2 ring-zinc-900/75 ring-offset-1 shadow-sm" : "hover:brightness-[0.97]"}`}
                >
                  <span className={`px-1.5 py-0.5 rounded text-[8.5px] font-semibold leading-none ${meta.badgeClass}`}>
                    {meta.tag}
                  </span>
                  <div className={`font-mono font-bold text-xs tabular-nums leading-tight mt-1 ${meta.valueClass}`}>
                    {c ? `${c.revenueSharePct}%` : "—"}
                  </div>
                  <div className={`text-[9px] font-mono tabular-nums mt-0.5 ${meta.skuClass}`}>
                    {c ? `${c.skuCount.toLocaleString("id-ID")} SKU` : ""}
                  </div>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Panel Keterangan & Arahan Prioritas Interaktif */}
      <div className="rounded-lg bg-[#FAF9F7] border border-stone-200/90 px-3 py-2 text-[11px] space-y-0.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="font-semibold text-zinc-900">{activeMeta.title}</span>
          {activeData && (
            <span className="font-mono text-[10px] font-semibold text-teal-800 bg-teal-50 border border-teal-200/80 px-1.5 py-0.5 rounded">
              {activeData.skuCount.toLocaleString("id-ID")} SKU · SL {activeData.recommendedServiceLevel}
            </span>
          )}
        </div>
        <p className="text-[10.5px] text-stone-600 leading-snug">{activeMeta.action}</p>
      </div>
    </div>
  );
}

/* ============================================================================
 * 15. BUYER PANEL DONUT + 5-STAR RATING QUALITY BAR (POWER BI DUAL TILE)
 * ==========================================================================*/
const BUYER_COLORS = ["#0F766E", "#4E79A7", "#A8A29E", "#C84B31"];

export function BuyerAndRatingMiniPanel({
  segments,
  ratingDistribution,
  totalReviews = 16326,
}: {
  segments: Array<{
    clusterId: number;
    segmentName: string;
    buyerCount: number;
    buyerSharePct: number;
    txCount: number;
    txSharePct: number;
  }>;
  ratingDistribution: Array<{
    star: number;
    txCount: number;
    sharePct: number;
  }>;
  totalReviews?: number;
}) {
  const segData = useMemo(
    () =>
      (segments || []).map((s, i) => ({
        ...s,
        shortName: s.segmentName
          .replace("Power Buyers & Champions", "Power Reviewers")
          .replace("Active Loyal Repeaters", "Loyal Repeaters")
          .replace("Dormant & Occasional Buyers", "Dormant / Jarang")
          .replace("Critical / Quality-Sensitive Buyers", "Kritis (1–2★)"),
        fill: BUYER_COLORS[i % BUYER_COLORS.length],
      })),
    [segments]
  );

  const topShare = segData[0]?.txSharePct ?? 52.2;

  return (
    <div className="space-y-3.5">
      {/* Top Half: Mini Donut of 4 Buyer RFE Segments */}
      <div className="grid grid-cols-12 gap-2.5 items-center">
        <div className="col-span-5 relative h-[132px]">
          <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center text-center">
            <div className="font-mono font-bold text-base text-teal-700 tabular-nums leading-tight">
              {topShare}%
            </div>
            <div className="text-[9px] uppercase tracking-wider text-slate-500 font-medium">
              Top 13% User
            </div>
          </div>
          <div className="relative z-10 w-full h-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={segData}
                  dataKey="txCount"
                  nameKey="shortName"
                  cx="50%"
                  cy="50%"
                  innerRadius={36}
                  outerRadius={54}
                  paddingAngle={2.5}
                  stroke="none"
                >
                  {segData.map((entry) => (
                    <Cell key={entry.segmentName} fill={entry.fill} />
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
                        <div className="font-semibold text-slate-900 mb-1">{r.segmentName}</div>
                        <div className="flex justify-between gap-4 whitespace-nowrap">
                          <span className="text-slate-500">Porsi Ulasan</span>
                          <span className="font-mono font-semibold text-teal-700">
                            {r.txSharePct}% ({r.txCount.toLocaleString("id-ID")})
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 whitespace-nowrap">
                          <span className="text-slate-500">Porsi Panel</span>
                          <span className="font-mono">
                            {r.buyerSharePct}% ({r.buyerCount.toLocaleString("id-ID")} user)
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

        <div className="col-span-7 space-y-1">
          {segData.map((s) => (
            <div key={s.segmentName} className="flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.fill }} />
                <span className="text-slate-700 truncate">{s.shortName}</span>
              </span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                {s.txSharePct}%
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Half: 5-Star to 1-Star Rating Quality Distribution */}
      <div className="pt-2.5 border-t border-slate-100 space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-medium text-slate-700">Sebaran Rating Ulasan ({totalReviews.toLocaleString("id-ID")})</span>
          <span className="font-mono text-[10px] text-red-700">1–2★ Defect: 13,1%</span>
        </div>
        {(ratingDistribution || []).map((r) => {
          const isLow = r.star <= 2;
          return (
            <div key={r.star} className="flex items-center gap-2 text-[11px]">
              <span className="font-mono text-slate-600 w-7 shrink-0">{r.star}★</span>
              <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(3, r.sharePct)}%`,
                    backgroundColor: isLow
                      ? "#C84B31"
                      : r.star === 5
                      ? "#0F766E"
                      : r.star === 4
                      ? "#5FA8A0"
                      : "#E09F3E",
                  }}
                />
              </div>
              <span className="font-mono text-[10.5px] text-slate-700 tabular-nums w-11 text-right shrink-0">
                {r.sharePct.toFixed(1)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
 * 16. INVENTORY STATUS DONUT CHART (UNDERSTOCK / OPTIMAL / OVERSTOCK)
 * ==========================================================================*/
export function InventoryStatusDonutChart({
  understockCount,
  optimalCount,
  overstockCount,
  coveragePct,
}: {
  understockCount: number;
  optimalCount: number;
  overstockCount: number;
  coveragePct: number;
}) {
  const data = useMemo(
    () =>
      [
        { name: "Understock (Restock)", value: understockCount, fill: BI_COLORS.crimson },
        { name: "Optimal (Aman)", value: optimalCount, fill: BI_COLORS.statusGreen },
        { name: "Overstock (Surplus)", value: overstockCount, fill: BI_COLORS.amber },
      ].filter((d) => d.value > 0),
    [understockCount, optimalCount, overstockCount]
  );

  const total = understockCount + optimalCount + overstockCount;

  return (
    <div className="grid grid-cols-12 gap-3 items-center">
      <div className="col-span-5 relative h-[185px]">
        <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center text-center">
          <div className="font-mono font-bold text-xl text-slate-900 tabular-nums leading-tight">
            {coveragePct}%
          </div>
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-medium">
            Cakupan Stok
          </div>
        </div>
        <div className="relative z-10 w-full h-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data.length > 0 ? data : [{ name: "Kosong", value: 1, fill: "#E2E8F0" }]}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={78}
                paddingAngle={data.length > 1 ? 3 : 0}
                stroke="none"
              >
                {(data.length > 0 ? data : [{ name: "Kosong", value: 1, fill: "#E2E8F0" }]).map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip
                allowEscapeViewBox={{ x: true, y: true }}
                wrapperStyle={{ zIndex: 50, pointerEvents: "none" }}
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const r = payload[0].payload;
                  const pct = total > 0 ? Math.round((r.value / total) * 100) : 0;
                  return (
                    <div className="rounded-xl bg-white text-slate-900 px-3 py-2 shadow-xl border border-slate-200 text-xs">
                      <div className="font-semibold text-slate-900">{r.name}</div>
                      <div className="font-mono font-semibold text-slate-800 mt-0.5">
                        {r.value} SKU ({pct}%)
                      </div>
                    </div>
                  );
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="col-span-7 space-y-2">
        {[
          { label: "Understock · Restock", count: understockCount, color: BI_COLORS.crimson, tone: "text-red-700" },
          { label: "Optimal · Aman", count: optimalCount, color: BI_COLORS.statusGreen, tone: "text-emerald-700" },
          { label: "Overstock · Surplus", count: overstockCount, color: BI_COLORS.amber, tone: "text-amber-700" },
        ].map((item) => {
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          return (
            <div
              key={item.label}
              className="rounded-xl bg-slate-50/80 border border-slate-200/70 px-3 py-2 flex items-center justify-between gap-2"
            >
              <span className="inline-flex items-center gap-2 text-xs text-slate-700 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                <span className="truncate">{item.label}</span>
              </span>
              <span className={`font-mono font-semibold text-xs tabular-nums shrink-0 ${item.tone}`}>
                {item.count} SKU <span className="text-slate-400 font-normal">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
 * 17. INVENTORY FINANCIAL EXPOSURE HORIZONTAL BAR CHART (AT-RISK VS OVERSTOCK)
 * ==========================================================================*/
export function InventoryFinancialExposureChart({
  rows,
  height = 210,
}: {
  rows: Array<{
    skuId: string;
    brand: string;
    revenueAtRiskUsd: number;
    overstockValueUsd: number;
    status: "UNDERSTOCK" | "OPTIMAL" | "OVERSTOCK";
  }>;
  height?: number;
}) {
  const data = useMemo(
    () =>
      [...rows]
        .map((r) => ({
          ...r,
          exposureUsd: Math.round(Math.max(r.revenueAtRiskUsd, r.overstockValueUsd)),
          exposureType: r.revenueAtRiskUsd >= r.overstockValueUsd ? "Revenue at Risk" : "Overstock Lock-up",
          shortLabel: `${r.brand.length > 14 ? r.brand.slice(0, 13) + "…" : r.brand} (${r.skuId.slice(-4)})`,
        }))
        .filter((r) => r.exposureUsd > 0)
        .sort((a, b) => b.exposureUsd - a.exposureUsd)
        .slice(0, 8),
    [rows]
  );

  if (data.length === 0) {
    return (
      <div className="h-[185px] flex items-center justify-center rounded-xl bg-emerald-50/60 border border-emerald-200/70 text-xs text-emerald-800">
        Seluruh SKU berada pada status Optimal — tidak ada eksposur stok kritis.
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 18, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} horizontal={false} />
          <XAxis
            type="number"
            tick={{ fontSize: 10.5, fill: BI_COLORS.axis }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => (v >= 1000 ? `$${(v / 1000).toFixed(0)}k` : `$${v}`)}
          />
          <YAxis
            type="category"
            dataKey="shortLabel"
            width={132}
            tick={{ fontSize: 10.5, fill: BI_COLORS.ink }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            wrapperStyle={TOOLTIP_WRAPPER_STYLE}
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const r = payload[0].payload;
              return (
                <div className="rounded-xl bg-white text-slate-900 px-3 py-2 shadow-xl border border-slate-200 text-xs">
                  <div className="font-semibold text-slate-900">
                    {r.brand} <span className="font-mono text-slate-400">({r.skuId})</span>
                  </div>
                  <div className="flex justify-between gap-4 mt-1">
                    <span className="text-slate-500">{r.exposureType}</span>
                    <span className="font-mono font-semibold text-slate-900">
                      ${Number(r.exposureUsd).toLocaleString("en-US")}
                    </span>
                  </div>
                </div>
              );
            }}
          />
          <Bar dataKey="exposureUsd" name="Eksposur (USD)" radius={[0, 6, 6, 0]} barSize={16}>
            {data.map((entry) => (
              <Cell
                key={entry.skuId}
                fill={entry.status === "OVERSTOCK" ? BI_COLORS.amber : BI_COLORS.crimson}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
