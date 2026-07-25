/**
 * AI関連の設定を1箇所に集約する。モデル変更はこのファイル（または環境変数）だけで済む。
 */
export const AI_MODEL = process.env.AI_MODEL ?? "claude-opus-4-8";

export const EXTRACT_MAX_TOKENS = 4000;
export const REPORT_MAX_TOKENS = 8000;

// レート制限（1ユーザー・1日あたり。日境界はUTC）
export const DAILY_REPORT_LIMIT = 10;
export const DAILY_EXTRACT_LIMIT = 30;

// 外部APIタイムアウト
export const EXTRACT_TIMEOUT_MS = 90_000;
export const REPORT_TIMEOUT_MS = 240_000;

// アップロード上限（Claude APIの制約: 画像5MB / PDF 32MB。安全側に設定）
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_PDF_BYTES = 10 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

// AIへ渡す健康データJSONの上限文字数（超過時は古いデータから間引く）
export const MAX_HEALTH_DATA_CHARS = 60_000;

// レポート生成時にユーザーが添えるメモの上限文字数
export const USER_NOTE_MAX_CHARS = 500;
