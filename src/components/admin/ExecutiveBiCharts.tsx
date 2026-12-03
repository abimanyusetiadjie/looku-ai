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
  ink: "#141414",
  emerald: "#1F5E3B",
  emeraldSoft: "#EDF5F0",
  terracotta: "#B85D3B",
  terracottaSoft: "#FDF3EE",
  amber: "#C27803",
  amberSoft: "#FEF7EA",
  slate: "#475569",
  slateMuted: "#94A3B8",
  crimson: "#B91C1C",
  crimsonSoft: "#FEF2F2",
  grid: "#ECEAE5",
  axis: "#787570",
};

const CLUSTER_COLORS: Record<string, string> = {
  "Flagship High-Volume Best-Sellers": BI_COLORS.emerald,
  "Value & Emerging Everyday Basics": "#334155",
  "Premium Mid-High Ticket Brands": BI_COLORS.amber,
  "Quality-Risk & Low-Rating Assortment": BI_COLORS.crimson,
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
    <div className="rounded-xl bg-[#141414]/95 text-white px-3.5 py-2.5 shadow-xl border border-white/10 text-xs max-w-[260px]">
      {title && <div className="font-semibold text-white mb-1.5 leading-snug">{title}</div>}
      <div className="space-y-1">
        {payload
          .filter((entry) => entry.value !== null && entry.value !== undefined)
          .map((entry, idx) => (
            <div key={`${entry.dataKey}-${idx}`} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-white/75 truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color || entry.fill || "#fff" }}
                />
                <span className="truncate">{entry.name}</span>
              </span>
              <span className="font-mono font-semibold text-white tabular-nums shrink-0">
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
    const histRows = historical.map((h) => ({
      month: h.month,
      label: shortMonth(h.month),
      actual: h.orders,
      forecast: lastHist && h.month === lastHist.month ? h.orders : null,
      ciRange: null as [number, number] | null,
      lower: null as number | null,
      upper: null as number | null,
      avgRating: h.avgRating ?? null,
    }));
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
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 12, right: 14, left: -12, bottom: 4 }}>
          <defs>
            <linearGradient id="histAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={BI_COLORS.ink} stopOpacity={0.18} />
              <stop offset="95%" stopColor={BI_COLORS.ink} stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="forecastBandFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={BI_COLORS.terracotta} stopOpacity={0.22} />
              <stop offset="100%" stopColor={BI_COLORS.terracotta} stopOpacity={0.08} />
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
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const row = payload[0]?.payload;
              return (
                <div className="rounded-xl bg-[#141414]/95 text-white px-3.5 py-2.5 shadow-xl border border-white/10 text-xs">
                  <div className="font-mono font-semibold text-white mb-1">{row.month}</div>
                  {row.actual !== null && (
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-white/75">Transaksi Aktual</span>
                      <span className="font-mono font-semibold">{row.actual.toLocaleString("id-ID")}</span>
                    </div>
                  )}
                  {row.forecast !== null && row.actual === null && (
                    <>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[#F0B499]">Proyeksi Holt-Winters</span>
                        <span className="font-mono font-semibold">{row.forecast.toLocaleString("id-ID")}</span>
                      </div>
                      {row.lower !== null && row.upper !== null && (
                        <div className="flex items-center justify-between gap-4 text-[11px] text-white/65 mt-0.5">
                          <span>Rentang 95% CI</span>
                          <span className="font-mono">
                            {row.lower} – {row.upper}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                  {row.avgRating && (
                    <div className="flex items-center justify-between gap-4 text-[11px] text-white/65 mt-0.5">
                      <span>Rating Rata-Rata</span>
                      <span className="font-mono">{row.avgRating} / 5.0</span>
                    </div>
                  )}
                </div>
              );
            }}
          />
          {splitLabel && (
            <ReferenceLine
              x={splitLabel}
              stroke={BI_COLORS.terracotta}
              strokeDasharray="4 4"
              strokeWidth={1.5}
              label={{
                value: "Forecast +6 Bln",
                position: "insideTopRight",
                fill: BI_COLORS.terracotta,
                fontSize: 10,
                fontWeight: 600,
              }}
            />
          )}
          <Area
            type="monotone"
            dataKey="ciRange"
            name="Rentang 95% CI"
            stroke="none"
            fill="url(#forecastBandFill)"
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="actual"
            name="Historis Aktual"
            stroke={BI_COLORS.ink}
            strokeWidth={2.2}
            fill="url(#histAreaFill)"
            dot={false}
            activeDot={{ r: 4, fill: BI_COLORS.ink }}
          />
          <Line
            type="monotone"
            dataKey="forecast"
            name="Proyeksi Holt-Winters"
            stroke={BI_COLORS.terracotta}
            strokeWidth={2.4}
            strokeDasharray="5 4"
            dot={{ r: 3, fill: BI_COLORS.terracotta, strokeWidth: 0 }}
            activeDot={{ r: 5, fill: BI_COLORS.terracotta }}
          />
        </ComposedChart>
      </ResponsiveContainer>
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
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const row = payload[0].payload;
              return (
                <div className="rounded-xl bg-[#141414]/95 text-white px-3.5 py-2.5 shadow-xl text-xs">
                  <div className="font-semibold mb-1">{row.monthLabel}</div>
                  <div className="flex justify-between gap-4">
                    <span className="text-white/70">Indeks Musiman</span>
                    <span className="font-mono font-semibold">{Number(row.seasonalityIndex).toFixed(3)}×</span>
                  </div>
                  <div className="flex justify-between gap-4 mt-0.5">
                    <span className="text-white/70">Rata-Rata / Bln</span>
                    <span className="font-mono">{Number(row.avgOrders).toFixed(1)} transaksi</span>
                  </div>
                  <div className="text-[11px] text-[#F0B499] mt-1 pt-1 border-t border-white/10">
                    {row.tier}
                  </div>
                </div>
              );
            }}
          />
          <Bar dataKey="seasonalityIndex" name="Indeks Musiman" radius={[6, 6, 0, 0]} maxBarSize={32}>
            {data.map((entry) => (
              <Cell
                key={entry.monthNum}
                fill={
                  entry.seasonalityIndex >= 1.1
                    ? BI_COLORS.terracotta
                    : entry.seasonalityIndex >= 0.98
                    ? BI_COLORS.emerald
                    : BI_COLORS.slateMuted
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
 * 3. K-MEANS 4-CLUSTER PORTFOLIO DONUT CHART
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
      segments.map((s) => ({
        ...s,
        shortName: CLUSTER_SHORT[s.segmentName] || s.segmentName,
        fill: CLUSTER_COLORS[s.segmentName] || BI_COLORS.slate,
      })),
    [segments]
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
      <div className="sm:col-span-5 relative h-[220px]">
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
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const row = payload[0].payload;
                return (
                  <div className="rounded-xl bg-[#141414]/95 text-white px-3.5 py-2.5 shadow-xl text-xs max-w-[230px]">
                    <div className="font-semibold mb-1">{row.segmentName}</div>
                    <div className="flex justify-between gap-4">
                      <span className="text-white/70">Volume SKU</span>
                      <span className="font-mono font-semibold">
                        {row.skuCount.toLocaleString("id-ID")} ({row.sharePct}%)
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-white/70">Median Harga</span>
                      <span className="font-mono">${row.medianPriceUsd}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-white/70">Median Ulasan</span>
                      <span className="font-mono">{row.medianReviews.toLocaleString("id-ID")}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-white/70">Avg Rating</span>
                      <span className="font-mono">★ {row.avgRating}</span>
                    </div>
                  </div>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <div className="font-mono font-bold text-xl text-[#141414] tabular-nums">
            {totalSkus.toLocaleString("id-ID")}
          </div>
          <div className="text-[10px] uppercase tracking-[0.08em] text-[#66635E] font-medium">
            SKU Bersih
          </div>
        </div>
      </div>

      <div className="sm:col-span-7 space-y-2.5">
        {data.map((seg) => (
          <div
            key={seg.segmentName}
            className="rounded-xl bg-[#FAF9F7] border border-black/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 mt-1"
                style={{ backgroundColor: seg.fill }}
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#141414] truncate">{seg.shortName}</div>
                <div className="text-[11px] text-[#66635E] font-mono tabular-nums">
                  Med ${seg.medianPriceUsd} · ★ {seg.avgRating} · {seg.highDemandSharePct}% High-Demand
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono font-semibold text-xs text-[#141414] tabular-nums">
                {seg.sharePct}%
              </div>
              <div className="text-[10px] font-mono text-[#8E8A84] tabular-nums">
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
          const shortVar = s.variable
            .replace(" & Non-Linearitas (1–5)", "")
            .replace(" (Word/Char TF-IDF OOF & SVD)", "")
            .replace(" (Store OOF & Stats)", "")
            .replace(" (cat_l4 / Subgroup)", "")
            .replace(" & Posisi Relatif (USD)", " (USD)");
          return {
            ...s,
            shortVar,
            color:
              s.directionSpearman === null
                ? BI_COLORS.slate
                : s.directionSpearman >= 0.2
                ? BI_COLORS.emerald
                : s.directionSpearman <= -0.2
                ? BI_COLORS.terracotta
                : BI_COLORS.amber,
          };
        }),
    [shapItems]
  );

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 10, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 28]}
            tick={{ fontSize: 10, fill: BI_COLORS.axis }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${v}%`}
          />
          <YAxis
            type="category"
            dataKey="shortVar"
            width={168}
            tick={{ fontSize: 11, fill: BI_COLORS.ink }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const row = payload[0].payload;
              return (
                <div className="rounded-xl bg-[#141414]/95 text-white px-3.5 py-2.5 shadow-xl text-xs max-w-[260px]">
                  <div className="font-semibold mb-1">{row.variable}</div>
                  <div className="flex justify-between gap-4">
                    <span className="text-white/70">Kontribusi SHAP</span>
                    <span className="font-mono font-semibold">{row.importancePct}%</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-white/70">Mean |SHAP|</span>
                    <span className="font-mono">{row.meanAbsShap}</span>
                  </div>
                  {row.directionSpearman !== null && (
                    <div className="flex justify-between gap-4">
                      <span className="text-white/70">Spearman ρ</span>
                      <span className="font-mono">{row.directionSpearman}</span>
                    </div>
                  )}
                  <div className="text-[11px] text-[#A7E0BE] mt-1 pt-1 border-t border-white/10">
                    {row.directionLabel}
                  </div>
                </div>
              );
            }}
          />
          <Bar dataKey="importancePct" name="Kontribusi SHAP" radius={[0, 6, 6, 0]} barSize={18}>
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
            tick={{ fontSize: 11, fill: BI_COLORS.terracotta }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${v}%`}
          />
          <Tooltip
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
            radius={[6, 6, 0, 0]}
            maxBarSize={42}
          >
            {priceBands.map((b) => (
              <Cell
                key={b.band}
                fill={b.band === "$25–$40" ? BI_COLORS.ink : "#D6D3CD"}
              />
            ))}
          </Bar>
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="highDemandSharePct"
            name="Porsi High-Demand (%)"
            stroke={BI_COLORS.terracotta}
            strokeWidth={2.5}
            dot={{ r: 4, fill: BI_COLORS.terracotta, strokeWidth: 2, stroke: "#fff" }}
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
          <ReferenceLine x={45} stroke="#D6D3CD" strokeDasharray="4 4" />
          <ReferenceLine y={2.7} stroke="#D6D3CD" strokeDasharray="4 4" />
          <Tooltip
            cursor={{ strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const p = payload[0].payload;
              return (
                <div className="rounded-xl bg-[#141414]/95 text-white px-3.5 py-2.5 shadow-xl text-xs max-w-[250px]">
                  <div className="text-[10px] uppercase tracking-wider text-white/60">{p.brand}</div>
                  <div className="font-semibold leading-snug mb-1.5 line-clamp-2">{p.name}</div>
                  <div className="flex justify-between gap-4">
                    <span className="text-white/70">Harga</span>
                    <span className="font-mono font-semibold">${p.x}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-white/70">Ulasan Aktual</span>
                    <span className="font-mono font-semibold">{p.rawReviews.toLocaleString("id-ID")}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-white/70">Rating</span>
                    <span className="font-mono">★ {p.rating}</span>
                  </div>
                  <div className="text-[11px] text-[#A7E0BE] mt-1 pt-1 border-t border-white/10">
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
      ? { a: "5-Fold CV R²", b: "Hold-Out Test R²", colA: BI_COLORS.slateMuted, colB: BI_COLORS.ink, suffix: "", domain: [0.35, 0.6] as [number, number] }
      : mode === "clf"
      ? { a: "5-Fold CV AUC", b: "Hold-Out Test AUC", colA: BI_COLORS.slateMuted, colB: BI_COLORS.emerald, suffix: "", domain: [0.72, 0.81] as [number, number] }
      : { a: "Hold-Out MAPE (%)", b: "Rolling CV MAPE (%)", colA: BI_COLORS.terracotta, colB: BI_COLORS.ink, suffix: "%", domain: [0, 30] as [number, number] };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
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
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              mode === tab.id
                ? "bg-[#141414] text-white"
                : "bg-[#FAF9F7] text-[#66635E] hover:text-[#141414] border border-black/[0.08]"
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
  overallR2 = 0.5456,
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
        <BarChart data={data} layout="vertical" margin={{ top: 20, right: 24, left: 6, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={BI_COLORS.grid} horizontal={false} />
          <XAxis
            type="number"
            domain={[0.35, 0.66]}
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
            stroke={BI_COLORS.terracotta}
            strokeDasharray="4 4"
            label={{ value: `Avg ${overallR2}`, position: "top", fill: BI_COLORS.terracotta, fontSize: 10 }}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const r = payload[0].payload;
              return (
                <div className="rounded-xl bg-[#141414]/95 text-white px-3.5 py-2.5 shadow-xl text-xs">
                  <div className="font-semibold mb-1">{r.label}</div>
                  <div className="flex justify-between gap-4">
                    <span className="text-white/70">Test Sub-R²</span>
                    <span className="font-mono font-semibold">{r.r2}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-white/70">MAE (Log)</span>
                    <span className="font-mono">{r.maeLog}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-white/70">Sampel Test</span>
                    <span className="font-mono">{r.testCount} SKU</span>
                  </div>
                </div>
              );
            }}
          />
          <Bar dataKey="r2" name="Test Sub-R²" radius={[0, 6, 6, 0]} barSize={20}>
            {data.map((entry) => (
              <Cell
                key={entry.category}
                fill={entry.r2 >= overallR2 ? BI_COLORS.emerald : BI_COLORS.slate}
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
            domain={[3, 8.6]}
            tick={{ fontSize: 11, fill: BI_COLORS.axis }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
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
            stroke={BI_COLORS.ink}
            strokeWidth={2.5}
            dot={{ r: 4, fill: BI_COLORS.ink }}
          />
          <Line
            type="monotone"
            dataKey="meanPredictedLog"
            name="Prediksi ML Log-Demand"
            stroke={BI_COLORS.terracotta}
            strokeWidth={2.5}
            strokeDasharray="5 4"
            dot={{ r: 4, fill: BI_COLORS.terracotta }}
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
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setView("subgroups")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
            view === "subgroups"
              ? "bg-[#141414] text-white"
              : "bg-[#FAF9F7] text-[#66635E] border border-black/[0.08]"
          }`}
        >
          Top 8 Sub-Kategori (Kecepatan)
        </button>
        <button
          type="button"
          onClick={() => setView("brands")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
            view === "brands"
              ? "bg-[#141414] text-white"
              : "bg-[#FAF9F7] text-[#66635E] border border-black/[0.08]"
          }`}
        >
          Top 8 Brand (Porsi High-Demand)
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
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const r = payload[0].payload;
                return (
                  <div className="rounded-xl bg-[#141414]/95 text-white px-3.5 py-2.5 shadow-xl text-xs max-w-[250px]">
                    <div className="font-semibold mb-1">{r.fullLabel}</div>
                    <div className="font-mono font-semibold text-[#A7E0BE]">
                      {r.value} {r.unit}
                    </div>
                    <div className="text-[11px] text-white/70 mt-1">{r.secondary}</div>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="value"
              fill={view === "subgroups" ? BI_COLORS.ink : BI_COLORS.emerald}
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
            fill={BI_COLORS.ink}
            radius={[5, 5, 0, 0]}
            maxBarSize={24}
          />
          <Bar
            dataKey="currentStock"
            name="Stok Gudang Saat Ini"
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
                    : BI_COLORS.emerald
                }
              />
            ))}
          </Bar>
          <Bar
            dataKey="reorderPoint"
            name="Reorder Point (ROP)"
            fill={BI_COLORS.slateMuted}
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
        <div className="rounded-xl bg-[#EDF5F0] border border-[#1F5E3B]/20 p-3.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#1F5E3B]">
            True Negative (TN)
          </div>
          <div className="font-mono font-bold text-2xl text-[#141414] mt-1 tabular-nums">{cm.tn}</div>
          <div className="text-[11px] font-mono text-[#1F5E3B]">{pct(cm.tn)} · Non-High Tepat</div>
        </div>
        <div className="rounded-xl bg-[#FEF7EA] border border-[#C27803]/20 p-3.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#C27803]">
            False Positive (FP)
          </div>
          <div className="font-mono font-bold text-2xl text-[#141414] mt-1 tabular-nums">{cm.fp}</div>
          <div className="text-[11px] font-mono text-[#C27803]">{pct(cm.fp)} · Alarm Konservatif</div>
        </div>
        <div className="rounded-xl bg-[#FEF2F2] border border-[#B91C1C]/20 p-3.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#B91C1C]">
            False Negative (FN)
          </div>
          <div className="font-mono font-bold text-2xl text-[#141414] mt-1 tabular-nums">{cm.fn}</div>
          <div className="text-[11px] font-mono text-[#B91C1C]">{pct(cm.fn)} · Terlewat</div>
        </div>
        <div className="rounded-xl bg-[#1F5E3B] text-white p-3.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-white/75">
            True Positive (TP)
          </div>
          <div className="font-mono font-bold text-2xl text-white mt-1 tabular-nums">{cm.tp}</div>
          <div className="text-[11px] font-mono text-[#A7E0BE]">{pct(cm.tp)} · High-Demand Tepat</div>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2 text-center pt-1">
        <div className="rounded-lg bg-[#FAF9F7] border border-black/[0.06] py-2 px-1">
          <div className="text-[10px] text-[#66635E]">Threshold</div>
          <div className="font-mono font-semibold text-xs text-[#141414]">{thresholdOpt.optimalThreshold}</div>
        </div>
        <div className="rounded-lg bg-[#FAF9F7] border border-black/[0.06] py-2 px-1">
          <div className="text-[10px] text-[#66635E]">F1-Score</div>
          <div className="font-mono font-semibold text-xs text-[#1F5E3B]">{thresholdOpt.optimalTestF1}</div>
        </div>
        <div className="rounded-lg bg-[#FAF9F7] border border-black/[0.06] py-2 px-1">
          <div className="text-[10px] text-[#66635E]">Recall</div>
          <div className="font-mono font-semibold text-xs text-[#141414]">{thresholdOpt.optimalTestRecallPct}%</div>
        </div>
        <div className="rounded-lg bg-[#FAF9F7] border border-black/[0.06] py-2 px-1">
          <div className="text-[10px] text-[#66635E]">Akurasi</div>
          <div className="font-mono font-semibold text-xs text-[#141414]">{thresholdOpt.optimalTestAccuracyPct}%</div>
        </div>
      </div>
    </div>
  );
}

export function CrispDmFunnelVisual({
  stages,
  accent = BI_COLORS.ink,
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
              <span className="font-medium text-[#141414] truncate">{s.stage}</span>
              <span className="font-mono font-semibold text-[#141414] tabular-nums shrink-0">
                {s.rows.toLocaleString("id-ID")}
                {s.removed > 0 && (
                  <span className="text-[10px] text-[#B85D3B] ml-1.5">
                    (-{s.removed.toLocaleString("id-ID")})
                  </span>
                )}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#EFECE7] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: idx === stages.length - 1 ? BI_COLORS.emerald : accent,
                  opacity: idx === stages.length - 1 ? 1 : Math.max(0.42, 1 - idx * 0.1),
                }}
              />
            </div>
            <div className="text-[10.5px] text-[#66635E] leading-snug">{s.reason}</div>
          </div>
        );
      })}
    </div>
  );
}
