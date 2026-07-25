import type { createClient } from "@/lib/supabase/server";
import { DAILY_EXTRACT_LIMIT, DAILY_REPORT_LIMIT } from "@/lib/ai/config";

type ServerClient = Awaited<ReturnType<typeof createClient>>;
type AiUsageKind = "report" | "extract";

function utcDayStartIso(): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

/**
 * AI呼び出しの日次レート制限。上限内なら使用ログを1件記録して通す。
 */
export async function checkAndLogAiUsage(
  supabase: ServerClient,
  userId: string,
  kind: AiUsageKind,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const limit = kind === "report" ? DAILY_REPORT_LIMIT : DAILY_EXTRACT_LIMIT;

  const { count, error } = await supabase
    .from("ai_usage_log")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("kind", kind)
    .gte("created_at", utcDayStartIso());

  if (error) {
    throw new Error(`AI使用状況の確認に失敗しました: ${error.message}`);
  }

  if ((count ?? 0) >= limit) {
    return {
      ok: false,
      message: `本日のAI利用上限（${limit}回）に達しました。明日また利用できます。`,
    };
  }

  const { error: insertError } = await supabase
    .from("ai_usage_log")
    .insert({ user_id: userId, kind });
  if (insertError) {
    throw new Error(`AI使用ログの記録に失敗しました: ${insertError.message}`);
  }

  return { ok: true };
}

export async function getAiUsageToday(
  supabase: ServerClient,
  userId: string,
): Promise<{ report: number; extract: number }> {
  const since = utcDayStartIso();
  const [reports, extracts] = await Promise.all([
    supabase
      .from("ai_usage_log")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("kind", "report")
      .gte("created_at", since),
    supabase
      .from("ai_usage_log")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("kind", "extract")
      .gte("created_at", since),
  ]);
  return { report: reports.count ?? 0, extract: extracts.count ?? 0 };
}
