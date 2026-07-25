import { formatDateJa, formatNumber } from "@/lib/utils";

type TooltipEntry = {
  value?: number | string | Array<number | string>;
  name?: string | number;
  color?: string;
  dataKey?: string | number;
};

export type ChartTooltipProps = {
  active?: boolean;
  label?: string | number;
  payload?: TooltipEntry[];
  unit: string;
  decimals: number;
  seriesLabels?: Record<string, string>;
};

export function ChartTooltip({
  active,
  label,
  payload,
  unit,
  decimals,
  seriesLabels,
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm shadow-sm">
      <p className="mb-1 text-xs text-zinc-500">
        {typeof label === "string" ? formatDateJa(label) : label}
      </p>
      {payload.map((entry, i) => {
        const raw = entry.value;
        const num = typeof raw === "number" ? raw : null;
        const key = String(entry.dataKey ?? entry.name ?? i);
        const name = seriesLabels?.[key] ?? String(entry.name ?? "");
        return (
          <p key={key} className="flex items-center gap-2 text-zinc-800">
            {payload.length > 1 && (
              <span
                className="inline-block size-2.5 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
            )}
            {name && payload.length > 1 && (
              <span className="text-zinc-600">{name}</span>
            )}
            <span className="font-semibold">
              {num !== null ? formatNumber(num, decimals) : String(raw ?? "")}
            </span>
            <span className="text-xs text-zinc-500">{unit}</span>
          </p>
        );
      })}
    </div>
  );
}
