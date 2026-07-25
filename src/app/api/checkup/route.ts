import { NextResponse } from "next/server";
import { getAuthedContext, jsonError, UNAUTHORIZED } from "@/lib/api";
import { evaluateCheckupItem } from "@/lib/checkup/items";
import { checkupSaveSchema } from "@/lib/schemas";
import type { Sex } from "@/types/db";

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

  const parsed = checkupSaveSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      parsed.error.issues[0]?.message ?? "入力内容が不正です。",
      400,
    );
  }

  // 判定はサーバー側で保存時に確定する（性別はプロフィールから取得）
  const { data: profileRow, error: profileError } = await supabase
    .from("profiles")
    .select("sex")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) {
    console.error("checkup save: profile fetch failed", {
      userId: user.id,
      error: profileError.message,
    });
    return jsonError("保存に失敗しました。時間をおいて再試行してください。", 500);
  }
  const sex = (profileRow?.sex ?? null) as Sex | null;

  const items = parsed.data.items.map((item) => ({
    ...item,
    ...evaluateCheckupItem(item, sex),
  }));

  // レポート+項目の保存はDB関数でアトミックに行う（途中失敗時の不整合を防ぐ）
  const { data, error } = await supabase.rpc("save_checkup_report", {
    p_checkup_date: parsed.data.checkup_date,
    p_facility: parsed.data.facility,
    p_source: parsed.data.source,
    p_items: items,
  });

  if (error) {
    console.error("checkup save failed", { userId: user.id, error: error.message });
    return jsonError("保存に失敗しました。時間をおいて再試行してください。", 500);
  }

  return NextResponse.json({ reportId: data });
}
