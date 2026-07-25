"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDateShort, formatNumber } from "@/lib/utils";
import { ChartTooltip } from "./ChartTooltip";

export type TrendSeries = {
  key: string;
  label: string;
  color: string;
};

export type TrendDatum = { date: string } & Record<
  string,
  number | string | null | undefined
>;

export function TrendLineChart({
  data,
  series,
  unit,
  decimals = 0,
  refBand,
  height = 240,
}: {
  data: TrendDatum[];
  series: TrendSeries[];
  unit: string;
  decimals?: number;
  /** 基準範囲バンド（検査値チャート用） */
  refBand?: { low: number | null; high: number | null } | null;
  height?: number;
}) {
  const seriesLabels = Object.fromEntries(series.map((s) => [s.key, s.label]));

  return (
    <div>
      {series.length >= 2 && (
        <div className="mb-2 flex flex-wrap gap-4">
          {series.map((s) => (
            <span
              key={s.key}
              className="flex items-center gap-1.5 text-xs text-zinc-600"
            >
              <span
                className="inline-block h-0.5 w-4 rounded-full"
                style={{ backgroundColor: s.color }}
              />
              {s.label}
            </span>
          ))}
        </div>
      )}
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis
            dataKey="date"
            tickFormatter={formatDateShort}
            tick={{ fill: "var(--chart-muted)", fontSize: 11 }}
            axisLine={{ stroke: "var(--chart-axis)" }}
            tickLine={false}
            minTickGap={28}
          />
          <YAxis
            width={44}
            domain={["auto", "auto"]}
            tickFormatter={(v: number) => formatNumber(v, decimals)}
            tick={{ fill: "var(--chart-muted)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          {refBand && (refBand.low !== null || refBand.high !== null) && (
            <ReferenceArea
              y1={refBand.low ?? undefined}
              y2={refBand.high ?? undefined}
              fill="var(--chart-band)"
              fillOpacity={1}
              stroke="none"
              ifOverflow="extendDomain"
            />
          )}
          <Tooltip
            content={
              <ChartTooltip
                unit={unit}
                decimals={decimals}
                seriesLabels={seriesLabels}
              />
            }
            cursor={{ stroke: "var(--chart-axis)", strokeWidth: 1 }}
          />
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              stroke={s.color}
              strokeWidth={2}
              strokeLinecap="round"
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "#ffffff" }}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
