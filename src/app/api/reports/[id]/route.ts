import { NextResponse } from "next/server";
import { getAuthedContext, jsonError, UNAUTHORIZED } from "@/lib/api";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await getAuthedContext();
  if (!ctx) return UNAUTHORIZED();
  const { supabase, user } = ctx;

  const { id } = await params;

  const { error } = await supabase
    .from("ai_reports")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    console.error("report delete failed", { userId: user.id, error: error.message });
    return jsonError("削除に失敗しました。再試行してください。", 500);
  }

  return NextResponse.json({ ok: true });
}
