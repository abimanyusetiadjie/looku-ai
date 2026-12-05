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
  ink: "#1E293B",          // Calm Slate-800 for crisp primary text & axes
  emerald: "#2563EB",      // Primary Calm Royal Blue (Stripe/Vercel data accent)
  emeraldSoft: "#EFF6FF",  // Ice Blue tint
  terracotta: "#60A5FA",   // Secondary Sky Blue (forecast / comparison accent)
  terracottaSoft: "#DBEAFE",
  amber: "#D97706",        // Semantic Watch / Overstock ONLY
  amberSoft: "#FEF3C7",
  slate: "#64748B",        // Neutral Slate-500
  slateMuted: "#CBD5E1",   // Soft Slate-300 for baseline / muted bars
  crimson: "#DC2626",      // Semantic Understock / Risk ONLY
  crimsonSoft: "#FEE2E2",
  statusGreen: "#15803D",  // Semantic Healthy Stock ONLY
  grid: "#F1F5F9",         // Hairline near-invisible grid
  axis: "#64748B",         // Clean Slate-500 tick labels
};

// Monochromatic Blue -> Slate 4-step ramp (Zero rainbow clash)
const CLUSTER_COLORS: Record<string, string> = {
  "Flagship High-Volume Best-Sellers": "#2563EB",
  "Value & Emerging Everyday Basics": "#60A5FA",
  "Premium Mid-High Ticket Brands": "#94A3B8",
  "Quality-Risk & Low-Rating Assortment": "#CBD5E1",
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
                  style={{ backgroundColor: entry.color || entry.fill || "#2563EB" }}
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
 * 1. HISTORICAL 38M + 6M HOLT-WINTERS FORECAST AREA & CONFIDENCE BAND CHART
 * ==========================================================================*/
export function SalesForecastAreaChart({
  historical,
  forecast,
  height = 300,
}: {
  historical: Array<{ month: string; orders: number; uniqueProducts?: number; avgRating?: number }>;
  forecast: Array<{ month: string; predictedOrders: number; lowerBound: number; upperBound: number }>;
  height?: number;
}) {
  const data = useMemo(() => {
    const lastHist = historical[historical.length - 1];
    const histRows = historical.map((h) => {
      const isBridge = Boolean(lastHist && h.month === lastHist.month);
      return {
        month: h.month,
        label: shortMonth(h.month),
        actual: h.orders,
        forecast: isBridge ? h.orders : null,
        ciRange: isBridge ? ([h.orders, h.orders] as [number, number]) : null,
        lower: null as number | null,
        upper: null as number | null,
        avgRating: h.avgRating ?? null,
      };
    });
    const futRows = forecast.map((f) => ({
      month: f.month,
      label: shortMonth(f.month),
      actual: null,
      forecast: Math.round(f.predictedOrders),
      ciRange: [Math.round(f.lowerBound), Math.round(f.upperBound)] as [number, number],
      lower: Math.round(f.lowerBound),
      upper: Math.round(f.upperBound),
      avgRating: null,
    }));
    return [...histRows, ...futRows];
  }, [historical, forecast]);

  const splitLabel = historical.length > 0 ? shortMonth(historical[historical.length - 1].month) : "";

  return (
    <div className="space-y-2">
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 20, right: 16, left: -12, bottom: 4 }}>
            <defs>
              <linearGradient id="histAreaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#2563EB" stopOpacity={0.14} />
                <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id="forecastBandFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#60A5FA" stopOpacity={0.24} />
                <stop offset="100%" stopColor="#60A5FA" stopOpacity={0.06} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: BI_COLORS.axis }}
              axisLine={{ stroke: BI_COLORS.grid }}
              tickLine={false}
              interval={4}
            />
            <YAxis
              tick={{ fontSize: 11, fill: BI_COLORS.axis }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              wrapperStyle={TOOLTIP_WRAPPER_STYLE}
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null;
                const row = payload[0]?.payload;
                return (
                  <div className="rounded-xl bg-white text-slate-900 px-3.5 py-2.5 shadow-lg border border-slate-200 text-xs min-w-[205px]">
                    <div className="font-semibold text-slate-900 mb-1">
                      {shortMonth(row.month)} <span className="font-mono font-normal text-slate-400">({row.month})</span>
                    </div>
                    {row.actual !== null && (
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-slate-500">Ulasan Terverifikasi</span>
                        <span className="font-mono font-semibold text-blue-700">{row.actual.toLocaleString("id-ID")}</span>
                      </div>
                    )}
                    {row.forecast !== null && row.actual === null && (
                      <>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-slate-500">Proyeksi Holt-Winters</span>
                          <span className="font-mono font-semibold text-blue-700">{row.forecast.toLocaleString("id-ID")}</span>
                        </div>
                        {row.lower !== null && row.upper !== null && (
                          <div className="flex items-center justify-between gap-4 text-[11px] text-slate-500 mt-0.5">
                            <span>95% Prediction Interval</span>
                            <span className="font-mono">
                              {row.lower} – {row.upper}
                            </span>
                          </div>
                        )}
                      </>
                    )}
                    {row.avgRating && (
                      <div className="flex items-center justify-between gap-4 text-[11px] text-slate-500 mt-0.5">
                        <span>Rating Rata-Rata</span>
                        <span className="font-mono">★ {row.avgRating}</span>
                      </div>
                    )}
                  </div>
                );
              }}
            />
            {splitLabel && (
              <ReferenceLine
                x={splitLabel}
                stroke="#94A3B8"
                strokeDasharray="4 4"
                strokeWidth={1.25}
                label={{
                  value: "Forecast +6 Bln",
                  position: "top",
                  fill: "#475569",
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
              stroke="#2563EB"
              strokeWidth={2.2}
              fill="url(#histAreaFill)"
              dot={false}
              activeDot={{ r: 4, fill: "#2563EB" }}
            />
            <Line
              type="monotone"
              dataKey="forecast"
              name="Proyeksi Holt-Winters"
              stroke="#60A5FA"
              strokeWidth={2.2}
              strokeDasharray="5 4"
              dot={{ r: 3, fill: "#2563EB", strokeWidth: 0 }}
              activeDot={{ r: 5, fill: "#2563EB" }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 rounded-full bg-blue-600" />
          Ulasan Terverifikasi (38 bln)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 border-t-2 border-dashed border-blue-400" />
          Proyeksi Holt-Winters (+6 bln)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-sm bg-blue-200/70 border border-blue-300/60" />
          95% Prediction Interval (PI)
        </span>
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
            tick={{ fontSize: 11, fill: BI_COLORS.axis }}
            axisLine={{ stroke: BI_COLORS.grid }}
            tickLine={false}
          />
          <YAxis
            domain={[0.7, 1.38]}
            tick={{ fontSize: 11, fill: BI_COLORS.axis }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${Number(v).toFixed(1)}×`}
          />
          <ReferenceLine
            y={1.0}
            stroke={BI_COLORS.axis}
            strokeDasharray="4 4"
            label={{
              value: "Baseline 1,00×",
              position: "insideTopRight",
              fill: BI_COLORS.axis,
              fontSize: 10,
            }}
          />
          <Tooltip
            wrapperStyle={TOOLTIP_WRAPPER_STYLE}
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const row = payload[0].payload;
              return (
                <div className="rounded-xl bg-white text-slate-900 px-3.5 py-2.5 shadow-lg border border-slate-200 text-xs">
                  <div className="font-semibold text-slate-900 mb-1">{row.monthLabel}</div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Indeks Musiman</span>
                    <span className="font-mono font-semibold text-blue-700">{Number(row.seasonalityIndex).toFixed(3)}×</span>
                  </div>
                  <div className="flex justify-between gap-4 mt-0.5">
                    <span className="text-slate-500">Rata-Rata / Bln</span>
                    <span className="font-mono text-slate-800">{Number(row.avgOrders).toFixed(1)} ulasan</span>
                  </div>
                  <div className="text-[11px] text-slate-600 mt-1 pt-1 border-t border-slate-100">
                    {row.tier}
                  </div>
                </div>
              );
            }}
          />
          <Bar dataKey="seasonalityIndex" name="Indeks Musiman" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={32}>
            {data.map((entry) => (
              <Cell
                key={entry.monthNum}
                fill={
                  entry.seasonalityIndex >= 1.1
                    ? "#2563EB"
                    : entry.seasonalityIndex >= 0.98
                    ? "#93C5FD"
                    : "#CBD5E1"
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
 * 3. K-MEANS 4-CLUSTER PORTFOLIO DONUT CHART (FIXED Z-INDEX TOOLTIP LAYER)
 * ==========================================================================*/
export function PortfolioDonutChart({
  segments,
  totalSkus = 8156,
}: {
  segments: Array<{
    clusterId: number;
    segmentName: string;
    skuCount: number;
    sharePct: number;
    medianPriceUsd: number;
    medianReviews: number;
    avgRating: number;
    highDemandSharePct: number;
  }>;
  totalSkus?: number;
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

  return (
    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
      <div className="sm:col-span-5 relative h-[220px]">
        {/* Center Donut KPI placed BELOW chart layer (z-0) so hover tooltip ALWAYS renders cleanly on top */}
        <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center">
          <div className="font-mono font-bold text-xl text-slate-900 tabular-nums">
            {totalSkus.toLocaleString("id-ID")}
          </div>
          <div className="text-[10px] uppercase tracking-[0.08em] text-slate-500 font-medium">
            SKU Bersih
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
              >
                {data.map((entry) => (
                  <Cell key={entry.segmentName} fill={entry.fill} />
                ))}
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
                          <span className="font-mono font-semibold text-blue-700 tabular-nums">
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
        {data.map((seg) => (
          <div
            key={seg.segmentName}
            className="rounded-xl bg-slate-50/80 border border-slate-200/70 px-3.5 py-2.5 flex items-center justify-between gap-3"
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
          </div>
        ))}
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
                ? "#2563EB"
                : "#94A3B8",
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
                    <span className="font-mono font-semibold text-blue-700">{row.importancePct}%</span>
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
          <Bar dataKey="importancePct" name="Kontribusi SHAP" fill="#2563EB" radius={[0, 6, 6, 0]} barSize={18}>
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
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={priceBands} margin={{ top: 12, right: 12, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} vertical={false} />
          <XAxis
            dataKey="band"
            tick={{ fontSize: 11, fill: BI_COLORS.axis }}
            axisLine={{ stroke: BI_COLORS.grid }}
            tickLine={false}
          />
          <YAxis
            yAxisId="left"
            tick={{ fontSize: 11, fill: BI_COLORS.axis }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={[0, 36]}
            tick={{ fontSize: 11, fill: "#2563EB" }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${v}%`}
          />
          <Tooltip
            wrapperStyle={TOOLTIP_WRAPPER_STYLE}
            content={
              <CustomDarkTooltip
                titleFormatter={(l) => `Segmen Harga ${l} USD`}
                valueFormatter={(name, val) =>
                  name.includes("High-Demand")
                    ? `${val}%`
                    : `${Number(val).toLocaleString("id-ID")} SKU`
                }
              />
            }
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar
            yAxisId="left"
            dataKey="skuCount"
            name="Jumlah SKU"
            fill="#CBD5E1"
            radius={[6, 6, 0, 0]}
            maxBarSize={42}
          >
            {priceBands.map((b) => (
              <Cell
                key={b.band}
                fill={b.band === "$25–$40" ? "#93C5FD" : "#CBD5E1"}
              />
            ))}
          </Bar>
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="highDemandSharePct"
            name="Porsi High-Demand (%)"
            stroke="#2563EB"
            strokeWidth={2.4}
            dot={{ r: 4, fill: "#2563EB", strokeWidth: 2, stroke: "#fff" }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ============================================================================
 * 6. 2D K-MEANS PORTFOLIO QUADRANT SCATTER CHART (REAL STRATIFIED SKUs)
 * ==========================================================================*/
export function PortfolioScatterChart({
  catalogSummaries,
  height = 310,
}: {
  catalogSummaries: Array<{
    id: string;
    name: string;
    brand: string;
    priceUsd: number;
    reviewCount: number;
    rating: number;
    mlSegmentName: string;
  }>;
  height?: number;
}) {
  const clusterSeries = useMemo(() => {
    const groups: Record<string, Array<{ x: number; y: number; name: string; brand: string; rating: number; rawReviews: number; seg: string }>> = {};
    const names = Object.keys(CLUSTER_COLORS);
    for (const n of names) groups[n] = [];

    // Deterministic stratified sampling (up to 60 SKUs per cluster) so chart stays silky smooth
    const counts: Record<string, number> = {};
    for (let i = 0; i < catalogSummaries.length; i++) {
      const s = catalogSummaries[i];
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
    return names.map((seg) => ({
      seg,
      shortName: CLUSTER_SHORT[seg] || seg,
      color: CLUSTER_COLORS[seg],
      points: groups[seg] || [],
    }));
  }, [catalogSummaries]);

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
          <ReferenceLine x={45} stroke="#CBD5E1" strokeDasharray="4 4" />
          <ReferenceLine y={2.7} stroke="#CBD5E1" strokeDasharray="4 4" />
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
                    <span className="font-mono font-semibold text-blue-700">{p.rawReviews.toLocaleString("id-ID")}</span>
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
      ? { a: "5-Fold CV R²", b: "Hold-Out Test R²", colA: "#CBD5E1", colB: "#2563EB", suffix: "", domain: [0.15, 0.45] as [number, number] }
      : mode === "clf"
      ? { a: "5-Fold CV AUC", b: "Hold-Out Test AUC", colA: "#CBD5E1", colB: "#2563EB", suffix: "", domain: [0.65, 0.8] as [number, number] }
      : { a: "Hold-Out MAPE (%)", b: "Rolling CV MAPE (%)", colA: "#2563EB", colB: "#94A3B8", suffix: "%", domain: [0, 30] as [number, number] };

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
                ? "bg-white text-blue-700 font-semibold shadow-sm"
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
                    <span className="font-mono font-semibold text-blue-700">{r.r2}</span>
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
          <Bar dataKey="r2" name="Test Sub-R²" fill="#2563EB" radius={[0, 6, 6, 0]} barSize={20}>
            {data.map((entry) => (
              <Cell
                key={entry.category}
                fill={entry.r2 >= overallR2 ? "#2563EB" : "#CBD5E1"}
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
            stroke="#2563EB"
            strokeWidth={2.4}
            strokeDasharray="5 4"
            dot={{ r: 4, fill: "#2563EB" }}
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
  height = 265,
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
    skuCount: number;
    medianPriceUsd: number;
    medianVelocityPerYear: number;
    highDemandSharePct: number;
  }>;
  height?: number;
}) {
  const [view, setView] = useState<"subgroups" | "brands">("subgroups");

  const data = useMemo(() => {
    if (view === "subgroups") {
      return [...subgroups]
        .sort((a, b) => b.medianVelocityPerYear - a.medianVelocityPerYear)
        .slice(0, 8)
        .map((s) => ({
          label: s.subgroup.length > 22 ? s.subgroup.slice(0, 21) + "…" : s.subgroup,
          fullLabel: s.subgroup,
          value: s.medianVelocityPerYear,
          secondary: `${s.skuCount} SKU · Med $${s.medianPriceUsd} · ${s.highDemandSharePct}% High-Demand`,
          unit: "ulasan/thn",
        }));
    }
    return [...topBrands]
      .sort((a, b) => b.highDemandSharePct - a.highDemandSharePct)
      .slice(0, 8)
      .map((b) => ({
        label: b.brand.length > 20 ? b.brand.slice(0, 19) + "…" : b.brand,
        fullLabel: b.brand,
        value: b.highDemandSharePct,
        secondary: `${b.skuCount} SKU · Med $${b.medianPriceUsd} · ★ ${b.avgRating}`,
        unit: "% High-Demand",
      }));
  }, [view, topBrands, subgroups]);

  return (
    <div className="space-y-3">
      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
        <button
          type="button"
          onClick={() => setView("subgroups")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
            view === "subgroups"
              ? "bg-white text-blue-700 font-semibold shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Top 8 Sub-Kategori
        </button>
        <button
          type="button"
          onClick={() => setView("brands")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
            view === "brands"
              ? "bg-white text-blue-700 font-semibold shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Top 8 Brand
        </button>
      </div>

      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 20, left: 6, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} horizontal={false} />
            <XAxis
              type="number"
              tick={{ fontSize: 10.5, fill: BI_COLORS.axis }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => (view === "brands" ? `${v}%` : `${v}`)}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={145}
              tick={{ fontSize: 11, fill: BI_COLORS.ink }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              wrapperStyle={TOOLTIP_WRAPPER_STYLE}
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const r = payload[0].payload;
                return (
                  <div className="rounded-xl bg-white text-slate-900 px-3.5 py-2.5 shadow-lg border border-slate-200 text-xs max-w-[250px]">
                    <div className="font-semibold text-slate-900 mb-1">{r.fullLabel}</div>
                    <div className="font-mono font-semibold text-blue-700">
                      {r.value} {r.unit}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">{r.secondary}</div>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="value"
              fill={view === "subgroups" ? "#2563EB" : "#60A5FA"}
              radius={[0, 6, 6, 0]}
              barSize={18}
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
            fill="#2563EB"
            radius={[5, 5, 0, 0]}
            maxBarSize={24}
          />
          <Bar
            dataKey="currentStock"
            name="Stok Gudang Saat Ini"
            fill="#93C5FD"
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
                    : "#93C5FD"
                }
              />
            ))}
          </Bar>
          <Bar
            dataKey="reorderPoint"
            name="Reorder Point (ROP)"
            fill="#CBD5E1"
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
        <div className="rounded-xl bg-blue-50/70 border border-blue-200/70 p-3.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-blue-700">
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
        <div className="rounded-xl bg-blue-600 text-white p-3.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-blue-100">
            True Positive (TP)
          </div>
          <div className="font-mono font-bold text-2xl text-white mt-1 tabular-nums">{cm.tp}</div>
          <div className="text-[11px] font-mono text-blue-100">{pct(cm.tp)} · High-Demand Tepat</div>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2 text-center pt-1">
        <div className="rounded-lg bg-slate-50 border border-slate-200/70 py-2 px-1">
          <div className="text-[10px] text-slate-500">Threshold</div>
          <div className="font-mono font-semibold text-xs text-slate-900">{thresholdOpt.optimalThreshold}</div>
        </div>
        <div className="rounded-lg bg-slate-50 border border-slate-200/70 py-2 px-1">
          <div className="text-[10px] text-slate-500">F1-Score</div>
          <div className="font-mono font-semibold text-xs text-blue-700">{thresholdOpt.optimalTestF1}</div>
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
                  backgroundColor: idx === stages.length - 1 ? "#2563EB" : accent,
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
