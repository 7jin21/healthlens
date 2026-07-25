import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";
import { getAuthedContext, jsonError, UNAUTHORIZED } from "@/lib/api";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_PDF_BYTES,
  type AllowedImageType,
} from "@/lib/ai/config";
import {
  ExtractError,
  extractFromDocument,
  type ExtractFile,
} from "@/lib/ai/extract";
import { checkAndLogAiUsage } from "@/lib/rate-limit";

const RETRY_HINT = "再試行するか、手動入力をご利用ください。";

/**
 * 抽出APIの共通ハンドラ: 認証 → レート制限 → ファイル検証 → AI構造化抽出。
 */
export async function handleExtractRequest<Schema extends z.ZodType>(
  request: Request,
  params: { schema: Schema; instruction: string },
): Promise<NextResponse> {
  const ctx = await getAuthedContext();
  if (!ctx) return UNAUTHORIZED();
  const { supabase, user } = ctx;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError("リクエスト形式が不正です。", 400);
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return jsonError("ファイルが添付されていません。", 400);
  }

  const isPdf = file.type === "application/pdf";
  const isImage = (ALLOWED_IMAGE_TYPES as readonly string[]).includes(
    file.type,
  );
  if (!isPdf && !isImage) {
    return jsonError(
      "対応形式は JPEG / PNG / WebP / PDF です。別の形式で保存し直してください。",
      400,
    );
  }
  const maxBytes = isPdf ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
  if (file.size > maxBytes) {
    return jsonError(
      `ファイルが大きすぎます（上限 ${Math.round(maxBytes / 1024 / 1024)}MB）。解像度を下げて再度お試しください。`,
      400,
    );
  }

  try {
    const usage = await checkAndLogAiUsage(supabase, user.id, "extract");
    if (!usage.ok) return jsonError(usage.message, 429);
  } catch (e) {
    console.error("extract rate-limit check failed", {
      userId: user.id,
      error: e instanceof Error ? e.message : e,
    });
    return jsonError("時間をおいて再試行してください。", 500);
  }

  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  const extractFile: ExtractFile = isPdf
    ? { kind: "pdf", base64 }
    : { kind: "image", mediaType: file.type as AllowedImageType, base64 };

  try {
    const draft = await extractFromDocument({
      schema: params.schema,
      instruction: params.instruction,
      file: extractFile,
    });
    return NextResponse.json({ draft });
  } catch (e) {
    if (e instanceof ExtractError) {
      return jsonError(e.message, e.status);
    }
    if (e instanceof Anthropic.APIError) {
      console.error("extract API error", {
        userId: user.id,
        status: e.status,
        message: e.message,
      });
      if (e.status === 429) {
        return jsonError(`AIが混み合っています。${RETRY_HINT}`, 502);
      }
      return jsonError(`AIの読み取りに失敗しました。${RETRY_HINT}`, 502);
    }
    console.error("extract failed", {
      userId: user.id,
      error: e instanceof Error ? e.message : e,
    });
    return jsonError(`読み取り処理に失敗しました。${RETRY_HINT}`, 500);
  }
}
