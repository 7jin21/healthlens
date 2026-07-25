import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  CameraIcon,
  FileIcon,
  SparklesIcon,
  UploadIcon,
} from "@/components/icons";
import { StatCard } from "@/features/dashboard/StatCard";
import { DailyBarChart } from "@/features/charts/DailyBarChart";
import {
  TrendLineChart,
  type TrendDatum,
  type TrendSeries,
} from "@/features/charts/TrendLineChart";
import { resolveStoredRefAndStatus } from "@/lib/checkup/items";
import { averageOf, latestOf, type Point } from "@/lib/health/derived";
import { createClient } from "@/lib/supabase/server";
import {
  addDaysIso,
  formatDateJa,
  formatDateShort,
  formatMinutesAsHours,
  formatNumber,
  todayIso,
} from "@/lib/utils";
import type {
  AiReport,
  CheckupReport,
  CheckupResult,
  InBodyRecord,
  Profile,
} from "@/types/db";

type MetricRowSlim = { metric: string; date: string; value: number };

function excerptOf(markdown: string, length = 100): string {
  const plain = markdown
    .replace(/^#{1,6}\s+.*$/gm, "")
    .replace(/[*_`>#|-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > length ? `${plain.slice(0, length)}…` : plain;
}

function Onboarding() {
  const steps = [
    {
      href: "/import/apple-health",
      icon: UploadIcon,
      title: "Apple ヘルスケアを取り込む",
      description:
        "iPhoneの書き出しファイルから歩数・睡眠・心拍・体重の履歴を一括登録。",
    },
    {
      href: "/import/inbody",
      icon: CameraIcon,
      title: "InBodyを登録する",
      description: "結果用紙を撮影するだけ。AIが骨格筋量・体脂肪率を読み取ります。",
    },
    {
      href: "/import/checkup",
      icon: FileIcon,
      title: "健康診断を登録する",
      description: "結果表のPDF・写真から検査値をAIが読み取り、経年比較できる形に。",
    },
  ];
  return (
    <div className="py-4">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-zinc-900">
          ようこそ、HealthLensへ
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600">
          Apple ヘルスケア・InBody・健康診断。バラバラに眠っている健康データを1か所に集めると、AIが専門家パネルの視点で横断分析します。
          <strong className="font-semibold text-zinc-800">
            どれか1つ取り込むだけ
          </strong>
          でAIヘルスチェックを試せます。
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {steps.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="group flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-5 transition-colors hover:border-primary-600"
          >
            <span className="flex size-10 items-center justify-center rounded-lg bg-primary-50 text-primary-700">
              <s.icon className="size-5" />
            </span>
            <div>
              <p className="font-semibold text-zinc-900">{s.title}</p>
              <p className="mt-1 text-sm text-zinc-600">{s.description}</p>
            </div>
            <span className="mt-auto text-sm font-medium text-primary-700 group-hover:underline">
              取り込む →
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const today = todayIso();
  const cutoff90 = addDaysIso(today, -90);
  const cutoff28 = addDaysIso(today, -28);

  const [profileRes, metricsRes, inbodyRes, checkupRes, reportRes] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("metric_daily")
        .select("metric,date,value")
        .eq("user_id", user.id)
        .gte("date", cutoff90)
        .order("date", { ascending: true })
        .limit(3000),
      supabase
        .from("inbody_records")
        .select("*")
        .eq("user_id", user.id)
        .order("measured_on", { ascending: false })
        .limit(12),
      supabase
        .from("checkup_reports")
        .select("*")
        .eq("user_id", user.id)
        .order("checkup_date", { ascending: false })
        .limit(1),
      supabase
        .from("ai_reports")
        .select("id,title,created_at,content_md")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1),
    ]);

  const profile = (profileRes.data ?? null) as Profile | null;
  const metrics = (metricsRes.data ?? []) as MetricRowSlim[];
  const inbodyRecords = (inbodyRes.data ?? []) as InBodyRecord[];
  const latestCheckup = ((checkupRes.data ?? [])[0] ?? null) as CheckupReport | null;
  const latestReport = ((reportRes.data ?? [])[0] ?? null) as Pick<
    AiReport,
    "id" | "title" | "created_at" | "content_md"
  > | null;

  const hasAnyData =
    metrics.length > 0 || inbodyRecords.length > 0 || latestCheckup !== null;
  if (!hasAnyData) return <Onboarding />;

  let outOfRangeCount: number | null = null;
  if (latestCheckup) {
    const { data } = await supabase
      .from("checkup_results")
      .select(
        "item_code,value_num,value_text,ref_low,ref_high,status,applied_ref_low,applied_ref_high",
      )
      .eq("report_id", latestCheckup.id)
      .limit(100);
    const results = (data ?? []) as Pick<
      CheckupResult,
      | "item_code"
      | "value_num"
      | "value_text"
      | "ref_low"
      | "ref_high"
      | "status"
      | "applied_ref_low"
      | "applied_ref_high"
    >[];
    outOfRangeCount = results.filter((r) => {
      const { status } = resolveStoredRefAndStatus(r, profile?.sex ?? null);
      return status === "high" || status === "low" || status === "attention";
    }).length;
  }

  const pointsFor = (metric: string): Point[] =>
    metrics
      .filter((r) => r.metric === metric)
      .map((r) => ({ date: r.date, value: r.value }));

  const steps = pointsFor("steps");
  const sleep = pointsFor("sleep_min");
  const restingHr = pointsFor("resting_hr");
  const weight = pointsFor("weight_kg");

  const stepsLatest = latestOf(steps);
  const stepsAvg28 = averageOf(steps.filter((p) => p.date >= cutoff28));
  const sleepLatest = latestOf(sleep);
  const sleepAvg7 = averageOf(sleep.filter((p) => p.date >= addDaysIso(today, -7)));
  const hrAvg7 = averageOf(
    restingHr.filter((p) => p.date >= addDaysIso(today, -7)),
  );
  const weightLatest = latestOf(weight);
  const weightAvg28 = averageOf(weight.filter((p) => p.date >= cutoff28));

  // 体重(ヘルスケア) + 骨格筋量(InBody) を同一軸(kg)で重ねる
  const weightChartMap = new Map<string, TrendDatum>();
  for (const p of weight) {
    weightChartMap.set(p.date, { date: p.date, weight: p.value });
  }
  let hasSmm = false;
  for (const r of inbodyRecords) {
    if (r.measured_on < cutoff90 || r.skeletal_muscle_kg === null) continue;
    hasSmm = true;
    const cur = weightChartMap.get(r.measured_on) ?? { date: r.measured_on };
    weightChartMap.set(r.measured_on, {
      ...cur,
      smm: r.skeletal_muscle_kg,
      ...(cur.weight === undefined && r.weight_kg !== null
        ? { weight: r.weight_kg }
        : {}),
    });
  }
  const weightChartData = [...weightChartMap.values()].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const weightSeries: TrendSeries[] = [
    { key: "weight", label: "体重", color: "var(--chart-1)" },
    ...(hasSmm
      ? [{ key: "smm", label: "骨格筋量", color: "var(--chart-2)" }]
      : []),
  ];

  const stepsChartData = steps
    .filter((p) => p.date >= cutoff28)
    .map((p) => ({ date: p.date, value: p.value }));

  const latestInbody = inbodyRecords[0] ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-zinc-900">ダッシュボード</h1>
        <Link href="/analysis" className={buttonClasses({ size: "sm" })}>
          <SparklesIcon className="size-4" />
          AIヘルスチェック
        </Link>
      </div>

      {(stepsLatest || sleepLatest || hrAvg7 !== null || weightLatest) && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {stepsLatest && (
            <StatCard
              label={`歩数（${formatDateShort(stepsLatest.date)}）`}
              value={formatNumber(stepsLatest.value)}
              unit="歩"
              sub={
                stepsAvg28 !== null
                  ? `28日平均 ${formatNumber(stepsAvg28)} 歩`
                  : undefined
              }
              href="/records?metric=steps"
            />
          )}
          {sleepLatest && (
            <StatCard
              label={`睡眠（${formatDateShort(sleepLatest.date)}）`}
              value={formatMinutesAsHours(sleepLatest.value)}
              sub={
                sleepAvg7 !== null
                  ? `7日平均 ${formatMinutesAsHours(sleepAvg7)}`
                  : undefined
              }
              href="/records?metric=sleep_min"
            />
          )}
          {hrAvg7 !== null && (
            <StatCard
              label="安静時心拍（7日平均）"
              value={formatNumber(hrAvg7)}
              unit="bpm"
              href="/records?metric=resting_hr"
            />
          )}
          {weightLatest && (
            <StatCard
              label={`体重（${formatDateShort(weightLatest.date)}）`}
              value={formatNumber(weightLatest.value, 1)}
              unit="kg"
              sub={
                weightAvg28 !== null
                  ? `28日平均 ${formatNumber(weightAvg28, 1)} kg`
                  : undefined
              }
              href="/records?metric=weight_kg"
            />
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-sm font-semibold text-zinc-900">
            体重と骨格筋量（90日）
          </h2>
          {weightChartData.length > 0 ? (
            <TrendLineChart
              data={weightChartData}
              series={weightSeries}
              unit="kg"
              decimals={1}
            />
          ) : (
            <p className="py-8 text-center text-sm text-zinc-500">
              体重データがまだありません。
              <Link
                href="/import/apple-health"
                className="text-primary-700 underline"
              >
                ヘルスケアを取り込む
              </Link>
              か、InBodyを登録すると表示されます。
            </p>
          )}
        </Card>
        <Card>
          <h2 className="mb-3 text-sm font-semibold text-zinc-900">
            歩数（28日）
          </h2>
          {stepsChartData.length > 0 ? (
            <DailyBarChart data={stepsChartData} unit="歩" />
          ) : (
            <p className="py-8 text-center text-sm text-zinc-500">
              歩数データがまだありません。
              <Link
                href="/import/apple-health"
                className="text-primary-700 underline"
              >
                ヘルスケアを取り込む
              </Link>
              と表示されます。
            </p>
          )}
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="flex flex-col">
          <h2 className="text-sm font-semibold text-zinc-900">最新のInBody</h2>
          {latestInbody ? (
            <>
              <p className="mt-1 text-xs text-zinc-500">
                {formatDateJa(latestInbody.measured_on)}
              </p>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[
                  { label: "体重", v: latestInbody.weight_kg, unit: "kg" },
                  {
                    label: "骨格筋",
                    v: latestInbody.skeletal_muscle_kg,
                    unit: "kg",
                  },
                  {
                    label: "体脂肪率",
                    v: latestInbody.body_fat_pct,
                    unit: "%",
                  },
                ].map((x) => (
                  <div key={x.label} className="rounded-lg bg-zinc-50 py-2">
                    <dt className="text-[11px] text-zinc-500">{x.label}</dt>
                    <dd className="text-sm font-semibold text-zinc-900">
                      {x.v !== null ? `${formatNumber(x.v, 1)}${x.unit}` : "—"}
                    </dd>
                  </div>
                ))}
              </dl>
              <Link
                href="/records?tab=inbody"
                className="mt-auto pt-3 text-sm font-medium text-primary-700 hover:underline"
              >
                推移を見る →
              </Link>
            </>
          ) : (
            <>
              <p className="mt-2 flex-1 text-sm text-zinc-600">
                結果用紙を撮影するだけで、筋肉と脂肪の推移を追えます。
              </p>
              <Link
                href="/import/inbody"
                className="pt-3 text-sm font-medium text-primary-700 hover:underline"
              >
                登録する →
              </Link>
            </>
          )}
        </Card>

        <Card className="flex flex-col">
          <h2 className="text-sm font-semibold text-zinc-900">最新の健康診断</h2>
          {latestCheckup ? (
            <>
              <p className="mt-1 text-xs text-zinc-500">
                {formatDateJa(latestCheckup.checkup_date)}
                {latestCheckup.facility ? `・${latestCheckup.facility}` : ""}
              </p>
              <div className="mt-3">
                {outOfRangeCount !== null && outOfRangeCount > 0 ? (
                  <Badge tone="warning">
                    基準範囲外 {outOfRangeCount} 項目
                  </Badge>
                ) : (
                  <Badge tone="success">すべて基準範囲内</Badge>
                )}
              </div>
              <Link
                href="/records?tab=checkup"
                className="mt-auto pt-3 text-sm font-medium text-primary-700 hover:underline"
              >
                詳細を見る →
              </Link>
            </>
          ) : (
            <>
              <p className="mt-2 flex-1 text-sm text-zinc-600">
                結果表を読み込むと、検査値の経年比較ができるようになります。
              </p>
              <Link
                href="/import/checkup"
                className="pt-3 text-sm font-medium text-primary-700 hover:underline"
              >
                登録する →
              </Link>
            </>
          )}
        </Card>

        <Card className="flex flex-col">
          <h2 className="text-sm font-semibold text-zinc-900">AIヘルスチェック</h2>
          {latestReport ? (
            <>
              <p className="mt-1 text-xs text-zinc-500">
                {new Date(latestReport.created_at).toLocaleDateString("ja-JP")}
              </p>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-zinc-600">
                {excerptOf(latestReport.content_md)}
              </p>
              <Link
                href={`/analysis/${latestReport.id}`}
                className="mt-auto pt-3 text-sm font-medium text-primary-700 hover:underline"
              >
                レポートを読む →
              </Link>
            </>
          ) : (
            <>
              <p className="mt-2 flex-1 text-sm text-zinc-600">
                取り込んだ全データを、AIが3つの専門的視点で横断分析します。
              </p>
              <Link
                href="/analysis"
                className="pt-3 text-sm font-medium text-primary-700 hover:underline"
              >
                実行する →
              </Link>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
