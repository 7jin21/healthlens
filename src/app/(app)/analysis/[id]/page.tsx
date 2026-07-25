import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DeleteReportButton } from "@/features/analysis/DeleteReportButton";
import { ReportMarkdown } from "@/features/analysis/ReportMarkdown";
import { METRICS, isMetricId } from "@/lib/health/metrics";
import { createClient } from "@/lib/supabase/server";
import { formatDateJa } from "@/lib/utils";
import type { AiReport } from "@/types/db";

function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

function InputSummary({ summary }: { summary: Record<string, unknown> }) {
  const items: string[] = [];

  const period = summary.period;
  if (
    period &&
    typeof period === "object" &&
    "from" in period &&
    "to" in period &&
    typeof period.from === "string" &&
    typeof period.to === "string"
  ) {
    items.push(
      `活動データの対象期間: ${formatDateJa(period.from)}〜${formatDateJa(period.to)}`,
    );
  }
  const metricLabels = asStringArray(summary.metrics).map((m) =>
    isMetricId(m) ? METRICS[m].label : m,
  );
  if (metricLabels.length > 0) {
    items.push(`メトリクス: ${metricLabels.join("、")}`);
  }
  if (typeof summary.metric_days === "number") {
    items.push(`日次データ: ${summary.metric_days} 件`);
  }
  if (typeof summary.inbody_count === "number") {
    items.push(`InBody: ${summary.inbody_count} 回分`);
  }
  const checkupDates = asStringArray(summary.checkup_dates);
  if (checkupDates.length > 0) {
    items.push(`健診: ${checkupDates.map(formatDateJa).join("、")}`);
  }
  const dangerFlags = asStringArray(summary.danger_flags);
  if (dangerFlags.length > 0) {
    items.push(`危険域の検出: ${dangerFlags.join(" / ")}`);
  }

  if (items.length === 0) return null;
  return (
    <details className="rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm">
      <summary className="cursor-pointer font-medium text-zinc-700">
        分析に使用したデータ
      </summary>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-zinc-600">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </details>
  );
}

export default async function ReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("ai_reports")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  const report = (data ?? null) as AiReport | null;
  if (!report) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-2 flex items-center justify-between gap-3">
        <Link
          href="/analysis"
          className="text-sm font-medium text-zinc-500 hover:text-zinc-800"
        >
          ← AI分析に戻る
        </Link>
        <DeleteReportButton reportId={report.id} />
      </div>

      <h1 className="text-xl font-bold text-zinc-900">{report.title}</h1>
      <p className="mt-1 mb-4 text-xs text-zinc-500">
        {new Date(report.created_at).toLocaleString("ja-JP")} 生成
        {report.model && `・${report.model}`}
      </p>

      {report.input_summary && <InputSummary summary={report.input_summary} />}

      <Card className="mt-4 p-6 md:p-8">
        <ReportMarkdown content={report.content_md} />
      </Card>

      <Alert tone="info" className="mt-4">
        このレポートはAIによる参考情報であり、医療上の診断ではありません。数値の解釈に不安がある場合や体調の変化がある場合は、医療機関に相談してください。
      </Alert>

      <div className="mt-6 flex gap-3">
        <Link href="/analysis" className={buttonClasses({ variant: "secondary" })}>
          新しいレポートを作成する
        </Link>
      </div>
    </div>
  );
}
