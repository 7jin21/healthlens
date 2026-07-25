/**
 * アプリで扱う日次メトリクスの定義。
 * mode は日次集計の方法:
 *  - sum:   1日の合計（デバイス間の重複はソース別合計の最大値を採用）
 *  - avg:   1日の平均
 *  - last:  その日の最後の測定値
 *  - sleep: 睡眠専用（Asleep区間の合計。終了時刻の日付に帰属）
 */
export type AggregationMode = "sum" | "avg" | "last" | "sleep";

export type MetricDef = {
  label: string;
  unit: string;
  decimals: number;
  mode: AggregationMode;
};

export const METRICS = {
  steps: { label: "歩数", unit: "歩", decimals: 0, mode: "sum" },
  distance_km: {
    label: "歩行+ランニング距離",
    unit: "km",
    decimals: 2,
    mode: "sum",
  },
  active_energy_kcal: {
    label: "アクティブエネルギー",
    unit: "kcal",
    decimals: 0,
    mode: "sum",
  },
  exercise_min: {
    label: "エクササイズ時間",
    unit: "分",
    decimals: 0,
    mode: "sum",
  },
  sleep_min: { label: "睡眠時間", unit: "分", decimals: 0, mode: "sleep" },
  resting_hr: {
    label: "安静時心拍数",
    unit: "bpm",
    decimals: 0,
    mode: "avg",
  },
  hrv_ms: { label: "心拍変動（HRV）", unit: "ms", decimals: 0, mode: "avg" },
  respiratory_rate: {
    label: "呼吸数",
    unit: "回/分",
    decimals: 1,
    mode: "avg",
  },
  vo2max: { label: "VO₂max", unit: "mL/kg/分", decimals: 1, mode: "last" },
  weight_kg: { label: "体重", unit: "kg", decimals: 2, mode: "last" },
  body_fat_pct: { label: "体脂肪率", unit: "%", decimals: 1, mode: "last" },
  bp_systolic: {
    label: "収縮期血圧",
    unit: "mmHg",
    decimals: 0,
    mode: "avg",
  },
  bp_diastolic: {
    label: "拡張期血圧",
    unit: "mmHg",
    decimals: 0,
    mode: "avg",
  },
  blood_glucose_mgdl: {
    label: "血糖",
    unit: "mg/dL",
    decimals: 0,
    mode: "avg",
  },
} as const satisfies Record<string, MetricDef>;

export type MetricId = keyof typeof METRICS;

export const METRIC_IDS = Object.keys(METRICS) as MetricId[];

export function isMetricId(value: string): value is MetricId {
  return value in METRICS;
}

export function metricDef(id: MetricId): MetricDef {
  return METRICS[id];
}
