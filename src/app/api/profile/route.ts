import { NextResponse } from "next/server";
import { getAuthedContext, jsonError, UNAUTHORIZED } from "@/lib/api";
import { evaluateCheckupItem } from "@/lib/checkup/items";
import { profileSchema } from "@/lib/schemas";
import type { CheckupResult, Sex } from "@/types/db";

type SupabaseCtx = NonNullable<Awaited<ReturnType<typeof getAuthedContext>>>;

/**
 * 性別変更時、保存済みの健診判定（カタログ基準値は性別依存）を全件再計算する。
 * 失敗しても判定が古いまま残るだけで、該当健診の再保存でも再確定されるため、
 * プロフィール保存自体は成功として扱いログのみ残す。
 */
async function recomputeCheckupStatuses(
  supabase: SupabaseCtx["supabase"],
  userId: string,
  sex: Sex | null,
): Promise<void> {
  const { data, error } = await supabase
    .from("checkup_results")
    .select("id,item_code,value_num,value_text,ref_low,ref_high")
    .eq("user_id", userId)
    .limit(2000);
  if (error) {
    console.error("checkup status recompute: fetch failed", {
      userId,
      error: error.message,
    });
    return;
  }
  const rows = (data ?? []) as Pick<
    CheckupResult,
    "id" | "item_code" | "value_num" | "value_text" | "ref_low" | "ref_high"
  >[];

  const CHUNK = 25;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const results = await Promise.all(
      chunk.map((row) =>
        supabase
          .from("checkup_results")
          .update(evaluateCheckupItem(row, sex))
          .eq("id", row.id)
          .eq("user_id", userId),
      ),
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      console.error("checkup status recompute: update failed", {
        userId,
        error: failed.error.message,
      });
      return;
    }
  }
}

export async function PUT(request: Request) {
  const ctx = await getAuthedContext();
  if (!ctx) return UNAUTHORIZED();
  const { supabase, user } = ctx;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("リクエスト形式が不正です。", 400);
  }

  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      parsed.error.issues[0]?.message ?? "入力内容が不正です。",
      400,
    );
  }

  // 性別が変わったかを保存前に把握する（カタログ基準値の再計算判定用）
  const { data: current } = await supabase
    .from("profiles")
    .select("sex")
    .eq("id", user.id)
    .maybeSingle();
  const prevSex = (current?.sex ?? null) as Sex | null;

  const { error } = await supabase.from("profiles").upsert({
    id: user.id,
    ...parsed.data,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    console.error("profile save failed", { userId: user.id, error: error.message });
    return jsonError("保存に失敗しました。時間をおいて再試行してください。", 500);
  }

  if (prevSex !== parsed.data.sex) {
    await recomputeCheckupStatuses(supabase, user.id, parsed.data.sex);
  }

  return NextResponse.json({ ok: true });
}
