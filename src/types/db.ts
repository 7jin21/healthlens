export type Sex = "male" | "female" | "other";

/**
 * 健診項目の判定状態。
 * normal/high/low = 基準範囲による判定, attention = 定性陽性等,
 * not_evaluable = 値はあるが基準がなく判定不能, not_applicable = 対象外（将来用）,
 * unreadable = 値を読み取れなかった（読込失敗）
 */
export type ItemStatus =
  | "normal"
  | "high"
  | "low"
  | "attention"
  | "not_evaluable"
  | "not_applicable"
  | "unreadable";

export type StatusBasis =
  | "reported_range"
  | "catalog_range"
  | "qualitative"
  | "none";

export type RefSource = "reported" | "catalog";

export type Profile = {
  id: string;
  display_name: string | null;
  birth_year: number | null;
  sex: Sex | null;
  height_cm: number | null;
  created_at: string;
  updated_at: string;
};

export type MetricDailyRow = {
  id: number;
  user_id: string;
  metric: string;
  date: string;
  value: number;
  unit: string;
  source: string;
  created_at: string;
  updated_at: string;
};

export type InBodyRecord = {
  id: string;
  user_id: string;
  measured_on: string;
  weight_kg: number | null;
  skeletal_muscle_kg: number | null;
  body_fat_kg: number | null;
  body_fat_pct: number | null;
  bmi: number | null;
  visceral_fat_level: number | null;
  bmr_kcal: number | null;
  inbody_score: number | null;
  extra: Record<string, unknown> | null;
  source: "manual" | "ai_extract";
  created_at: string;
  updated_at: string;
};

export type CheckupReport = {
  id: string;
  user_id: string;
  checkup_date: string;
  facility: string | null;
  notes: string | null;
  source: "manual" | "ai_extract";
  created_at: string;
  updated_at: string;
};

export type CheckupResult = {
  id: number;
  report_id: string;
  user_id: string;
  item_code: string;
  item_name: string;
  value_num: number | null;
  value_text: string | null;
  unit: string | null;
  ref_low: number | null;
  ref_high: number | null;
  judgment: string | null;
  // 判定状態モデル（00002）。保存時に確定。既存行は null（読み取り時に計算でフォールバック）
  status: ItemStatus | null;
  status_basis: StatusBasis | null;
  ref_source: RefSource | null;
  applied_ref_low: number | null;
  applied_ref_high: number | null;
  applied_sex: Sex | null;
  catalog_version: string | null;
  created_at: string;
};

export type AiReport = {
  id: string;
  user_id: string;
  kind: string;
  title: string;
  content_md: string;
  input_summary: Record<string, unknown> | null;
  model: string | null;
  created_at: string;
};
