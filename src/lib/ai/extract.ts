import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { createAnthropic } from "./client";
import {
  AI_MODEL,
  EXTRACT_MAX_TOKENS,
  EXTRACT_TIMEOUT_MS,
  type AllowedImageType,
} from "./config";
import { EXTRACT_SYSTEM } from "./prompts";

export class ExtractError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ExtractError";
  }
}

export type ExtractFile =
  | { kind: "image"; mediaType: AllowedImageType; base64: string }
  | { kind: "pdf"; base64: string };

/**
 * 画像/PDFからの構造化抽出。出力はJSONスキーマで強制し、zodで検証して返す。
 */
export async function extractFromDocument<Schema extends z.ZodType>(params: {
  schema: Schema;
  instruction: string;
  file: ExtractFile;
}): Promise<z.infer<Schema>> {
  const client = createAnthropic(EXTRACT_TIMEOUT_MS);

  const fileBlock: Anthropic.ContentBlockParam =
    params.file.kind === "pdf"
      ? {
          type: "document",
          source: {
            type: "base64",
            media_type: "application/pdf",
            data: params.file.base64,
          },
        }
      : {
          type: "image",
          source: {
            type: "base64",
            media_type: params.file.mediaType,
            data: params.file.base64,
          },
        };

  const response = await client.messages.parse({
    model: AI_MODEL,
    max_tokens: EXTRACT_MAX_TOKENS,
    system: EXTRACT_SYSTEM,
    messages: [
      {
        role: "user",
        content: [fileBlock, { type: "text", text: params.instruction }],
      },
    ],
    output_config: {
      format: zodOutputFormat(params.schema),
    },
  });

  if (response.stop_reason === "refusal") {
    throw new ExtractError(
      "この画像の読み取りは実行できませんでした。別の画像を試すか、手動入力をご利用ください。",
      422,
    );
  }
  if (response.stop_reason === "max_tokens") {
    throw new ExtractError(
      "帳票の情報量が多すぎて読み取りきれませんでした。範囲を絞って撮影し直すか、手動入力をご利用ください。",
      422,
    );
  }

  const parsed = response.parsed_output;
  if (!parsed) {
    throw new ExtractError(
      "読み取り結果の解析に失敗しました。もう一度お試しください。",
      502,
    );
  }
  return parsed;
}
