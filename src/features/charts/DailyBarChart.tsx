"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDateShort, formatNumber } from "@/lib/utils";
import { ChartTooltip } from "./ChartTooltip";

export function DailyBarChart({
  data,
  unit,
  decimals = 0,
  height = 200,
  color = "var(--chart-1)",
}: {
  data: Array<{ date: string; value: number }>;
  unit: string;
  decimals?: number;
  height?: number;
  color?: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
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
          tickFormatter={(v: number) => formatNumber(v, decimals)}
          tick={{ fill: "var(--chart-muted)", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          content={<ChartTooltip unit={unit} decimals={decimals} />}
          cursor={{ fill: "var(--chart-band)" }}
        />
        <Bar
          dataKey="value"
          fill={color}
          radius={[4, 4, 0, 0]}
          maxBarSize={24}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
