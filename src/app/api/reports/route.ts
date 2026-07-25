import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { getAuthedContext, jsonError, UNAUTHORIZED } from "@/lib/api";
import { NoHealthDataError, generateHealthReport } from "@/lib/ai/report";
import { reportGenerateSchema } from "@/lib/schemas";
import { checkAndLogAiUsage } from "@/lib/rate-limit";

export const maxDuration = 300;

export async function POST(req: Request) {
  const ctx = await getAuthedContext();
  if (!ctx) return UNAUTHORIZED();
  const { supabase, user } = ctx;

  // メモは任意。ボディなしの呼び出しも従来通り許可する
  let note: string | undefined;
  const rawBody = await req.text().catch(() => "");
  if (rawBody) {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody);
    } catch {
      return jsonError("リクエストの形式が不正です。", 400);
    }
    const parsed = reportGenerateSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message ?? "入力が不正です。",
        400,
      );
    }
    note = parsed.data.note?.trim() || undefined;
  }

  try {
    const usage = await checkAndLogAiUsage(supabase, user.id, "report");
    if (!usage.ok) return jsonError(usage.message, 429);
  } catch (e) {
    console.error("report rate-limit check failed", {
      userId: user.id,
      error: e instanceof Error ? e.message : e,
    });
    return jsonError("時間をおいて再試行してください。", 500);
  }

  try {
    const result = await generateHealthReport(supabase, user.id, note);

    const { data, error } = await supabase
      .from("ai_reports")
      .insert({
        user_id: user.id,
        kind: "comprehensive",
        title: result.title,
        content_md: result.contentMd,
        input_summary: result.inputSummary,
        model: result.model,
      })
      .select("id")
      .single();

    if (error || !data) {
      console.error("report insert failed", {
        userId: user.id,
        error: error?.message,
      });
      return jsonError(
        "レポートの保存に失敗しました。再試行してください。",
        500,
      );
    }

    return NextResponse.json({ id: (data as { id: string }).id });
  } catch (e) {
    if (e instanceof NoHealthDataError) {
      return jsonError(e.message, 400);
    }
    if (e instanceof Anthropic.APIError) {
      console.error("report API error", {
        userId: user.id,
        status: e.status,
        message: e.message,
      });
      return jsonError(
        "AIの応答に失敗しました。時間をおいて再試行してください。",
        502,
      );
    }
    console.error("report generation failed", {
      userId: user.id,
      error: e instanceof Error ? e.message : e,
    });
    return jsonError(
      e instanceof Error
        ? e.message
        : "レポートの生成に失敗しました。時間をおいて再試行してください。",
      500,
    );
  }
}
