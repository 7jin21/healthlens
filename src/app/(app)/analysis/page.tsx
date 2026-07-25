import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { GenerateReportButton } from "@/features/analysis/GenerateReportButton";
import { DAILY_REPORT_LIMIT } from "@/lib/ai/config";
import { getAiUsageToday } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { formatTimestampJa } from "@/lib/utils";
import type { AiReport } from "@/types/db";

export const metadata = { title: "AI分析" };

function excerptOf(markdown: string, length = 140): string {
  const plain = markdown
    .replace(/^#{1,6}\s+.*$/gm, "")
    .replace(/[*_`>#|-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > length ? `${plain.slice(0, length)}…` : plain;
}

export default async function AnalysisPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [usage, metricCount, inbodyCount, checkupCount, reportsRes] =
    await Promise.all([
      getAiUsageToday(supabase, user.id),
      supabase
        .from("metric_daily")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id),
      supabase
        .from("inbody_records")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id),
      supabase
        .from("checkup_reports")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id),
      supabase
        .from("ai_reports")
        .select("id,title,created_at,content_md")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

  const hasData =
    (metricCount.count ?? 0) > 0 ||
    (inbodyCount.count ?? 0) > 0 ||
    (checkupCount.count ?? 0) > 0;
  const remaining = Math.max(0, DAILY_REPORT_LIMIT - usage.report);
  const reports = (reportsRes.data ?? []) as Pick<
    AiReport,
    "id" | "title" | "created_at" | "content_md"
  >[];

  return (
    <div>
      <PageHeader
        title="AI分析"
        description="取り込んだ全データを、予防医学・体組成・生活習慣の3つの専門的視点で横断分析します。"
      />

      <Card className="mb-6">
        <h2 className="text-sm font-semibold text-zinc-900">
          総合ヘルスチェックを実行
        </h2>
        <p className="mt-1 mb-4 text-sm text-zinc-600">
          入力に使われるのは、あなたが取り込んだヘルスケア・InBody・健診データのみです。結果は保存され、いつでも読み返せます。
        </p>
        <GenerateReportButton remaining={remaining} hasData={hasData} />
      </Card>

      <h2 className="mb-3 text-sm font-semibold text-zinc-900">
        過去のレポート
      </h2>
      {reports.length === 0 ? (
        <EmptyState
          title="まだレポートがありません"
          description="上のボタンから最初のヘルスチェックを実行すると、ここに履歴が並びます。"
        />
      ) : (
        <div className="flex flex-col gap-3">
          {reports.map((r) => (
            <Link
              key={r.id}
              href={`/analysis/${r.id}`}
              className="rounded-xl border border-zinc-200 bg-white p-5 transition-colors hover:border-primary-600"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold text-zinc-900">{r.title}</p>
                <p className="text-xs text-zinc-500">
                  {formatTimestampJa(r.created_at)}
                </p>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                {excerptOf(r.content_md)}
              </p>
            </Link>
          ))}
        </div>
      )}

      <p className="mt-8 text-xs leading-relaxed text-zinc-400">
        AI分析は医療上の診断ではなく、参考情報です。体調に不安がある場合は医療機関に相談してください。
      </p>
    </div>
  );
}
