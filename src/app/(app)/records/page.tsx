import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { UrlParamSelect } from "@/components/UrlParamSelect";
import { DailyBarChart } from "@/features/charts/DailyBarChart";
import {
  TrendLineChart,
  type TrendDatum,
  type TrendSeries,
} from "@/features/charts/TrendLineChart";
import {
  CHECKUP_CATEGORIES,
  findItemByCode,
  resolveStoredRefAndStatus,
  type ItemStatus,
} from "@/lib/checkup/items";
import { averageOf } from "@/lib/health/derived";
import { METRICS, METRIC_IDS, isMetricId, type MetricId } from "@/lib/health/metrics";
import { createClient } from "@/lib/supabase/server";
import { addDaysIso, formatDateJa, formatNumber, todayIso } from "@/lib/utils";
import type {
  CheckupReport,
  CheckupResult,
  InBodyRecord,
  Profile,
} from "@/types/db";

type RawSearchParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

const TABS = [
  { id: "metrics", label: "日々の指標" },
  { id: "inbody", label: "InBody" },
  { id: "checkup", label: "健康診断" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const STATUS_BADGE: Record<ItemStatus, { label: string; tone: BadgeTone }> = {
  normal: { label: "基準内", tone: "success" },
  high: { label: "高値", tone: "danger" },
  low: { label: "低値", tone: "warning" },
  attention: { label: "注意", tone: "warning" },
  not_evaluable: { label: "判定不能", tone: "neutral" },
  not_applicable: { label: "対象外", tone: "neutral" },
  unreadable: { label: "未読取", tone: "neutral" },
};

function refRangeLabel(low: number | null, high: number | null): string {
  if (low !== null && high !== null) return `${low}〜${high}`;
  if (high !== null) return `〜${high}`;
  if (low !== null) return `${low}〜`;
  return "—";
}

type ServerClient = Awaited<ReturnType<typeof createClient>>;

async function MetricsTab({
  supabase,
  userId,
  sp,
}: {
  supabase: ServerClient;
  userId: string;
  sp: RawSearchParams;
}) {
  const metricParam = first(sp.metric) ?? "";
  const metric: MetricId = isMetricId(metricParam) ? metricParam : "steps";
  const rangeDays = first(sp.range) === "365" ? 365 : 90;
  const def = METRICS[metric];
  const cutoff = addDaysIso(todayIso(), -rangeDays);

  const { data, error } = await supabase
    .from("metric_daily")
    .select("date,value")
    .eq("user_id", userId)
    .eq("metric", metric)
    .gte("date", cutoff)
    .order("date", { ascending: true })
    .limit(400);
  if (error) {
    return <Alert tone="error">データの読み込みに失敗しました。再読み込みしてください。</Alert>;
  }
  const rows = (data ?? []) as Array<{ date: string; value: number }>;
  const avg = averageOf(rows.map((r) => ({ date: r.date, value: r.value })));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <UrlParamSelect
          param="metric"
          ariaLabel="メトリクスを選択"
          value={metric}
          options={METRIC_IDS.map((id) => ({
            value: id,
            label: METRICS[id].label,
          }))}
        />
        <UrlParamSelect
          param="range"
          ariaLabel="表示期間を選択"
          value={String(rangeDays)}
          options={[
            { value: "90", label: "過去90日" },
            { value: "365", label: "過去1年" },
          ]}
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title={`${def.label}のデータがありません`}
          description="Apple ヘルスケアの書き出しファイルを取り込むと、日々の推移がここに表示されます。"
          action={
            <Link href="/import/apple-health" className={buttonClasses()}>
              ヘルスケアを取り込む
            </Link>
          }
        />
      ) : (
        <>
          <Card>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-zinc-900">
                {def.label}
              </h2>
              {avg !== null && (
                <p className="text-xs text-zinc-500">
                  期間平均 {formatNumber(avg, def.decimals)} {def.unit}・
                  {rows.length}日分
                </p>
              )}
            </div>
            {def.mode === "sum" || def.mode === "sleep" ? (
              <DailyBarChart
                data={rows}
                unit={def.unit}
                decimals={def.decimals}
                height={260}
              />
            ) : (
              <TrendLineChart
                data={rows.map((r) => ({ date: r.date, value: r.value }))}
                series={[
                  { key: "value", label: def.label, color: "var(--chart-1)" },
                ]}
                unit={def.unit}
                decimals={def.decimals}
                height={260}
              />
            )}
          </Card>
          <Card className="p-0">
            <h2 className="border-b border-zinc-200 px-4 py-3 text-sm font-semibold text-zinc-900">
              直近の記録
            </h2>
            <table className="w-full text-sm">
              <tbody>
                {[...rows]
                  .reverse()
                  .slice(0, 14)
                  .map((r) => (
                    <tr
                      key={r.date}
                      className="border-b border-zinc-100 last:border-0"
                    >
                      <td className="px-4 py-2 text-zinc-600">
                        {formatDateJa(r.date)}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums text-zinc-900">
                        {formatNumber(r.value, def.decimals)}{" "}
                        <span className="text-xs text-zinc-500">{def.unit}</span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}

async function InBodyTab({
  supabase,
  userId,
}: {
  supabase: ServerClient;
  userId: string;
}) {
  const { data, error } = await supabase
    .from("inbody_records")
    .select("*")
    .eq("user_id", userId)
    .order("measured_on", { ascending: true })
    .limit(100);
  if (error) {
    return <Alert tone="error">データの読み込みに失敗しました。再読み込みしてください。</Alert>;
  }
  const rows = (data ?? []) as InBodyRecord[];

  if (rows.length === 0) {
    return (
      <EmptyState
        title="InBodyの記録がありません"
        description="結果用紙を撮影するだけでAIが値を読み取ります。筋肉と脂肪の推移を追いましょう。"
        action={
          <Link href="/import/inbody" className={buttonClasses()}>
            InBodyを登録する
          </Link>
        }
      />
    );
  }

  const kgData: TrendDatum[] = rows.map((r) => ({
    date: r.measured_on,
    weight: r.weight_kg,
    smm: r.skeletal_muscle_kg,
  }));
  const kgSeries: TrendSeries[] = [
    ...(rows.some((r) => r.weight_kg !== null)
      ? [{ key: "weight", label: "体重", color: "var(--chart-1)" }]
      : []),
    ...(rows.some((r) => r.skeletal_muscle_kg !== null)
      ? [{ key: "smm", label: "骨格筋量", color: "var(--chart-2)" }]
      : []),
  ];
  const fatData = rows
    .filter((r) => r.body_fat_pct !== null)
    .map((r) => ({ date: r.measured_on, value: r.body_fat_pct }));

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-2">
        {kgSeries.length > 0 && (
          <Card>
            <h2 className="mb-3 text-sm font-semibold text-zinc-900">
              体重・骨格筋量
            </h2>
            <TrendLineChart data={kgData} series={kgSeries} unit="kg" decimals={1} />
          </Card>
        )}
        {fatData.length > 0 && (
          <Card>
            <h2 className="mb-3 text-sm font-semibold text-zinc-900">体脂肪率</h2>
            <TrendLineChart
              data={fatData}
              series={[
                { key: "value", label: "体脂肪率", color: "var(--chart-3)" },
              ]}
              unit="%"
              decimals={1}
            />
          </Card>
        )}
      </div>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-160 text-sm">
          <thead>
            <tr className="border-b border-zinc-200 text-left text-xs text-zinc-500">
              <th className="px-4 py-2.5 font-medium">測定日</th>
              <th className="px-3 py-2.5 text-right font-medium">体重</th>
              <th className="px-3 py-2.5 text-right font-medium">骨格筋量</th>
              <th className="px-3 py-2.5 text-right font-medium">体脂肪量</th>
              <th className="px-3 py-2.5 text-right font-medium">体脂肪率</th>
              <th className="px-3 py-2.5 text-right font-medium">内臓脂肪Lv</th>
              <th className="px-3 py-2.5 text-right font-medium">点数</th>
            </tr>
          </thead>
          <tbody>
            {[...rows].reverse().map((r) => {
              const cell = (v: number | null, decimals = 1) =>
                v !== null ? formatNumber(v, decimals) : "—";
              return (
                <tr key={r.id} className="border-b border-zinc-100 last:border-0">
                  <td className="px-4 py-2.5 text-zinc-900">
                    {formatDateJa(r.measured_on)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-zinc-700">
                    {cell(r.weight_kg)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-zinc-700">
                    {cell(r.skeletal_muscle_kg)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-zinc-700">
                    {cell(r.body_fat_kg)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-zinc-700">
                    {cell(r.body_fat_pct)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-zinc-700">
                    {cell(r.visceral_fat_level, 0)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-zinc-700">
                    {r.inbody_score !== null ? r.inbody_score : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

async function CheckupTab({
  supabase,
  userId,
  sp,
}: {
  supabase: ServerClient;
  userId: string;
  sp: RawSearchParams;
}) {
  const [reportsRes, profileRes] = await Promise.all([
    supabase
      .from("checkup_reports")
      .select("*")
      .eq("user_id", userId)
      .order("checkup_date", { ascending: false })
      .limit(20),
    supabase.from("profiles").select("sex").eq("id", userId).maybeSingle(),
  ]);
  if (reportsRes.error) {
    return <Alert tone="error">データの読み込みに失敗しました。再読み込みしてください。</Alert>;
  }
  const reports = (reportsRes.data ?? []) as CheckupReport[];
  const sex = ((profileRes.data ?? null) as Pick<Profile, "sex"> | null)?.sex ?? null;

  if (reports.length === 0) {
    return (
      <EmptyState
        title="健康診断の記録がありません"
        description="結果表のPDFや写真からAIが検査値を読み取ります。登録すると経年比較ができるようになります。"
        action={
          <Link href="/import/checkup" className={buttonClasses()}>
            健診を登録する
          </Link>
        }
      />
    );
  }

  const { data: resultsData, error: resultsError } = await supabase
    .from("checkup_results")
    .select("*")
    .in(
      "report_id",
      reports.map((r) => r.id),
    )
    .limit(1000);
  if (resultsError) {
    return <Alert tone="error">データの読み込みに失敗しました。再読み込みしてください。</Alert>;
  }
  const allResults = (resultsData ?? []) as CheckupResult[];

  const reportParam = first(sp.report);
  const selectedReport =
    reports.find((r) => r.id === reportParam) ?? reports[0];
  const selectedResults = allResults.filter(
    (r) => r.report_id === selectedReport.id,
  );

  const categoryOrder = (code: string): number => {
    const def = findItemByCode(code);
    if (!def) return CHECKUP_CATEGORIES.length;
    return CHECKUP_CATEGORIES.indexOf(
      def.category as (typeof CHECKUP_CATEGORIES)[number],
    );
  };
  const sortedResults = [...selectedResults].sort(
    (a, b) =>
      categoryOrder(a.item_code) - categoryOrder(b.item_code) ||
      a.item_name.localeCompare(b.item_name, "ja"),
  );

  // 推移チャート用: 数値の項目コード一覧（出現順）
  const numericCodes = [
    ...new Set(
      allResults.filter((r) => r.value_num !== null).map((r) => r.item_code),
    ),
  ].sort((a, b) => categoryOrder(a) - categoryOrder(b));

  const itemParam = first(sp.item);
  const selectedItemCode =
    numericCodes.find((c) => c === itemParam) ?? numericCodes[0] ?? null;

  let historyChart: React.ReactNode = null;
  if (selectedItemCode) {
    const reportDateById = new Map(reports.map((r) => [r.id, r.checkup_date]));
    const historyPoints = allResults
      .filter((r) => r.item_code === selectedItemCode && r.value_num !== null)
      .map((r) => ({
        date: reportDateById.get(r.report_id) ?? "",
        value: r.value_num,
        row: r,
      }))
      .filter((p) => p.date !== "")
      .sort((a, b) => a.date.localeCompare(b.date));
    const latestRow = historyPoints.at(-1)?.row;
    const resolved = latestRow ? resolveStoredRefAndStatus(latestRow, sex) : null;
    const def = findItemByCode(selectedItemCode);
    const itemLabel = def?.name ?? latestRow?.item_name ?? selectedItemCode;
    const unit = latestRow?.unit ?? def?.unit ?? "";

    historyChart = (
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-zinc-900">検査値の推移</h2>
          <UrlParamSelect
            param="item"
            ariaLabel="検査項目を選択"
            value={selectedItemCode}
            options={numericCodes.map((code) => ({
              value: code,
              label:
                findItemByCode(code)?.name ??
                allResults.find((r) => r.item_code === code)?.item_name ??
                code,
            }))}
          />
        </div>
        {historyPoints.length >= 2 ? (
          <>
            <TrendLineChart
              data={historyPoints.map((p) => ({ date: p.date, value: p.value }))}
              series={[
                { key: "value", label: itemLabel, color: "var(--chart-1)" },
              ]}
              unit={unit}
              decimals={1}
              refBand={
                resolved
                  ? { low: resolved.refLow, high: resolved.refHigh }
                  : null
              }
            />
            <p className="mt-2 text-xs text-zinc-500">
              薄いグレーの帯は基準範囲（
              {refRangeLabel(resolved?.refLow ?? null, resolved?.refHigh ?? null)}
              {unit && ` ${unit}`}）。
            </p>
          </>
        ) : (
          <p className="py-6 text-center text-sm text-zinc-500">
            {itemLabel}
            の記録は1回分のみです。健診を2回以上登録すると推移が表示されます。
          </p>
        )}
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <UrlParamSelect
          param="report"
          ariaLabel="受診回を選択"
          value={selectedReport.id}
          options={reports.map((r) => ({
            value: r.id,
            label: `${formatDateJa(r.checkup_date)}${r.facility ? `（${r.facility}）` : ""}`,
          }))}
        />
        <Link
          href="/import/checkup"
          className={buttonClasses({ variant: "secondary", size: "sm" })}
        >
          新しい健診を登録
        </Link>
      </div>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-140 text-sm">
          <thead>
            <tr className="border-b border-zinc-200 text-left text-xs text-zinc-500">
              <th className="px-4 py-2.5 font-medium">検査項目</th>
              <th className="px-3 py-2.5 text-right font-medium">結果</th>
              <th className="px-3 py-2.5 text-right font-medium">基準範囲</th>
              <th className="px-3 py-2.5 font-medium">判定</th>
            </tr>
          </thead>
          <tbody>
            {sortedResults.map((r) => {
              const { status, refLow, refHigh, def } = resolveStoredRefAndStatus(
                r,
                sex,
              );
              const badge = STATUS_BADGE[status];
              const outOfRange =
                status === "high" || status === "low" || status === "attention";
              return (
                <tr key={r.id} className="border-b border-zinc-100 last:border-0">
                  <td className="px-4 py-2.5 text-zinc-900">
                    {def?.name ?? r.item_name}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right tabular-nums ${outOfRange ? "font-semibold text-zinc-900" : "text-zinc-700"}`}
                  >
                    {r.value_num !== null
                      ? formatNumber(r.value_num, 2)
                      : (r.value_text ?? "—")}
                    {r.unit && (
                      <span className="ml-1 text-xs text-zinc-500">{r.unit}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-zinc-500">
                    {refRangeLabel(refLow, refHigh)}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-1.5">
                      <Badge tone={badge.tone}>{badge.label}</Badge>
                      {r.judgment && (
                        <span className="text-xs text-zinc-500">
                          {r.judgment}
                        </span>
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {historyChart}
    </div>
  );
}

export default async function RecordsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const sp = await searchParams;
  const tabParam = first(sp.tab);
  const tab: TabId = TABS.some((t) => t.id === tabParam)
    ? (tabParam as TabId)
    : "metrics";
  const saved = first(sp.saved) === "1";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <div>
      <PageHeader title="記録" description="取り込んだデータの推移と一覧。" />
      {saved && (
        <Alert tone="success" className="mb-4">
          保存しました。一覧に反映されています。
        </Alert>
      )}
      <div
        role="tablist"
        aria-label="記録の種類"
        className="mb-6 flex gap-1 border-b border-zinc-200"
      >
        {TABS.map((t) => (
          <Link
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            href={`/records?tab=${t.id}`}
            className={
              tab === t.id
                ? "-mb-px border-b-2 border-primary-700 px-4 py-2.5 text-sm font-semibold text-primary-800"
                : "px-4 py-2.5 text-sm font-medium text-zinc-500 hover:text-zinc-800"
            }
          >
            {t.label}
          </Link>
        ))}
      </div>

      {tab === "metrics" && (
        <MetricsTab supabase={supabase} userId={user.id} sp={sp} />
      )}
      {tab === "inbody" && <InBodyTab supabase={supabase} userId={user.id} />}
      {tab === "checkup" && (
        <CheckupTab supabase={supabase} userId={user.id} sp={sp} />
      )}
    </div>
  );
}
