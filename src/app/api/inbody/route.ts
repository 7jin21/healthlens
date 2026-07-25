import { NextResponse } from "next/server";
import { getAuthedContext, jsonError, UNAUTHORIZED } from "@/lib/api";
import { inbodySaveSchema } from "@/lib/schemas";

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

  const parsed = inbodySaveSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      parsed.error.issues[0]?.message ?? "入力内容が不正です。",
      400,
    );
  }

  const { error } = await supabase.from("inbody_records").upsert(
    {
      user_id: user.id,
      ...parsed.data,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,measured_on" },
  );

  if (error) {
    console.error("inbody save failed", { userId: user.id, error: error.message });
    return jsonError("保存に失敗しました。時間をおいて再試行してください。", 500);
  }

  return NextResponse.json({ ok: true });
}
