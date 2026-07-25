import { NextResponse } from "next/server";
import { getAuthedContext, jsonError, UNAUTHORIZED } from "@/lib/api";
import { metricImportSchema } from "@/lib/schemas";

export async function POST(request: Request) {
  const ctx = await getAuthedContext();
  if (!ctx) return UNAUTHORIZED();
  const { supabase, user } = ctx;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("リクエスト形式が不正です。", 400);
  }

  const parsed = metricImportSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("取込データの形式が不正です。", 400);
  }

  const rows = parsed.data.rows.map((r) => ({
    user_id: user.id,
    metric: r.metric,
    date: r.date,
    value: r.value,
    unit: r.unit,
    source: "apple_health",
    updated_at: new Date().toISOString(),
  }));

  const { error } = await supabase
    .from("metric_daily")
    .upsert(rows, { onConflict: "user_id,metric,date" });

  if (error) {
    console.error("metric import failed", { userId: user.id, error: error.message });
    return jsonError("保存に失敗しました。時間をおいて再試行してください。", 500);
  }

  return NextResponse.json({ saved: rows.length });
}
