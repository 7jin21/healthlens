/**
 * クライアント・サーバー共有のバリデーションスキーマ。
 * サーバー側検証が唯一の防御線（クライアント検証はUXのため）。
 */
import { z } from "zod";
import { USER_NOTE_MAX_CHARS } from "@/lib/ai/config";
import { METRIC_IDS } from "@/lib/health/metrics";

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "日付は YYYY-MM-DD 形式で入力してください");

// ---- Apple Health 日次メトリクス取込 ----

export const metricRowSchema = z.object({
  metric: z.enum(METRIC_IDS),
  date: isoDateSchema,
  value: z.number().finite(),
  unit: z.string().min(1).max(20),
});

export const metricImportSchema = z.object({
  rows: z.array(metricRowSchema).min(1).max(1000),
});

export type MetricImportInput = z.infer<typeof metricImportSchema>;

// ---- InBody ----

export const inbodySaveSchema = z
  .object({
    measured_on: isoDateSchema,
    weight_kg: z.number().min(10).max(400).nullable(),
    skeletal_muscle_kg: z.number().min(5).max(100).nullable(),
    body_fat_kg: z.number().min(0).max(200).nullable(),
    body_fat_pct: z.number().min(1).max(70).nullable(),
    bmi: z.number().min(8).max(80).nullable(),
    visceral_fat_level: z.number().min(1).max(30).nullable(),
    bmr_kcal: z.number().min(500).max(4000).nullable(),
    inbody_score: z.number().int().min(0).max(120).nullable(),
    source: z.enum(["manual", "ai_extract"]),
  })
  .refine(
    (d) =>
      d.weight_kg !== null ||
      d.skeletal_muscle_kg !== null ||
      d.body_fat_pct !== null ||
      d.bmi !== null,
    { message: "少なくとも1つの測定値を入力してください" },
  );

export type InBodySaveInput = z.infer<typeof inbodySaveSchema>;

// ---- 健康診断 ----

export const checkupItemSchema = z.object({
  item_code: z.string().min(1).max(60),
  item_name: z.string().min(1).max(100),
  value_num: z.number().finite().nullable(),
  value_text: z.string().max(50).nullable(),
  unit: z.string().max(30).nullable(),
  ref_low: z.number().finite().nullable(),
  ref_high: z.number().finite().nullable(),
  judgment: z.string().max(30).nullable(),
});

export const checkupSaveSchema = z.object({
  checkup_date: isoDateSchema,
  facility: z.string().max(100).nullable(),
  source: z.enum(["manual", "ai_extract"]),
  items: z.array(checkupItemSchema).min(1).max(80),
});

export type CheckupSaveInput = z.infer<typeof checkupSaveSchema>;
export type CheckupItemInput = z.infer<typeof checkupItemSchema>;

// ---- プロフィール ----

export const profileSchema = z.object({
  display_name: z.string().max(50).nullable(),
  birth_year: z.number().int().min(1900).max(2100).nullable(),
  sex: z.enum(["male", "female", "other"]).nullable(),
  height_cm: z.number().min(50).max(300).nullable(),
});

export type ProfileInput = z.infer<typeof profileSchema>;

// ---- AIレポート生成 ----

export const reportGenerateSchema = z.object({
  note: z
    .string()
    .max(
      USER_NOTE_MAX_CHARS,
      `メモは${USER_NOTE_MAX_CHARS}文字以内で入力してください`,
    )
    .optional(),
});

export type ReportGenerateInput = z.infer<typeof reportGenerateSchema>;

// ---- AI抽出結果（構造化出力のスキーマ） ----

export const inbodyExtractSchema = z.object({
  measured_on: z
    .string()
    .nullable()
    .describe("測定日 YYYY-MM-DD。読み取れなければnull"),
  weight_kg: z.number().nullable().describe("体重(kg)"),
  skeletal_muscle_kg: z.number().nullable().describe("骨格筋量(kg)。SMM"),
  body_fat_kg: z.number().nullable().describe("体脂肪量(kg)"),
  body_fat_pct: z.number().nullable().describe("体脂肪率(%)"),
  bmi: z.number().nullable().describe("BMI"),
  visceral_fat_level: z.number().nullable().describe("内臓脂肪レベル"),
  bmr_kcal: z.number().nullable().describe("基礎代謝量(kcal)"),
  inbody_score: z.number().nullable().describe("InBody点数"),
  notes: z
    .string()
    .nullable()
    .describe("読み取りに自信がない点や補足。なければnull"),
});

export type InBodyExtract = z.infer<typeof inbodyExtractSchema>;

export const checkupExtractItemSchema = z.object({
  name: z.string().describe("検査項目名（帳票の表記のまま）"),
  value: z
    .string()
    .describe("測定値。数値も文字列で（例: '12.3'、定性は '(-)' 等）"),
  unit: z.string().nullable().describe("単位（記載のまま）"),
  ref_range: z
    .string()
    .nullable()
    .describe("基準範囲（帳票記載のまま。例: '60～119'）"),
  judgment: z
    .string()
    .nullable()
    .describe("判定欄の記号（A/B/C等）。なければnull"),
});

export const checkupExtractSchema = z.object({
  checkup_date: z
    .string()
    .nullable()
    .describe("受診日 YYYY-MM-DD。読み取れなければnull"),
  facility: z.string().nullable().describe("実施機関名"),
  items: z.array(checkupExtractItemSchema).describe("すべての検査項目"),
  notes: z
    .string()
    .nullable()
    .describe("読み取りに自信がない点や補足。なければnull"),
});

export type CheckupExtract = z.infer<typeof checkupExtractSchema>;
