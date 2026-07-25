/**
 * 健康診断の標準項目カタログ。
 * - 項目名の表記ゆれ（AST/GOT、γ-GTP/GGT等）を標準コードに正規化し、経年比較を可能にする
 * - 基準値は日本人間ドック学会・特定健診の一般的な基準を目安として収録
 * - 帳票に基準範囲の記載がある場合はそちらを優先する（カタログはフォールバック）
 */
import type {
  ItemStatus,
  RefSource,
  Sex,
  StatusBasis,
} from "@/types/db";

export type { ItemStatus };

/**
 * カタログ版数。項目・基準値を変更したら日付を更新する。
 * 保存済み判定の catalog_version に記録され、どの基準で判定したかを追跡できる。
 */
export const CHECKUP_CATALOG_VERSION = "2026-07";

export type CheckupItemDef = {
  code: string;
  name: string;
  category: string;
  unit: string | null;
  refLow: number | null;
  refHigh: number | null;
  refLowFemale?: number | null;
  refHighFemale?: number | null;
  aliases: string[];
};

export const CHECKUP_CATEGORIES = [
  "身体計測",
  "血圧",
  "脂質",
  "糖代謝",
  "肝機能",
  "腎機能・尿酸",
  "血算",
  "尿検査",
  "炎症",
] as const;

export const CHECKUP_ITEMS: CheckupItemDef[] = [
  // 身体計測
  { code: "bmi", name: "BMI", category: "身体計測", unit: "kg/m²", refLow: 18.5, refHigh: 24.9, aliases: ["体格指数", "BODYMASSINDEX"] },
  { code: "waist_cm", name: "腹囲", category: "身体計測", unit: "cm", refLow: null, refHigh: 84.9, refHighFemale: 89.9, aliases: ["ウエスト周囲径", "腹囲径"] },
  // 血圧
  { code: "sbp", name: "収縮期血圧", category: "血圧", unit: "mmHg", refLow: 90, refHigh: 129, aliases: ["最高血圧", "血圧上", "収縮期"] },
  { code: "dbp", name: "拡張期血圧", category: "血圧", unit: "mmHg", refLow: 60, refHigh: 84, aliases: ["最低血圧", "血圧下", "拡張期"] },
  // 脂質
  { code: "ldl", name: "LDLコレステロール", category: "脂質", unit: "mg/dL", refLow: 60, refHigh: 119, aliases: ["LDLC", "LDLCHO", "悪玉コレステロール"] },
  { code: "hdl", name: "HDLコレステロール", category: "脂質", unit: "mg/dL", refLow: 40, refHigh: 119, aliases: ["HDLC", "HDLCHO", "善玉コレステロール"] },
  { code: "tg", name: "中性脂肪", category: "脂質", unit: "mg/dL", refLow: 30, refHigh: 149, aliases: ["TG", "トリグリセライド", "トリグリセリド", "TRIGLYCERIDE"] },
  { code: "total_chol", name: "総コレステロール", category: "脂質", unit: "mg/dL", refLow: 140, refHigh: 199, aliases: ["TCHO", "TC", "総コレ", "CHOLESTEROL"] },
  { code: "non_hdl", name: "Non-HDLコレステロール", category: "脂質", unit: "mg/dL", refLow: 90, refHigh: 149, aliases: ["NONHDL", "NONHDLC"] },
  // 糖代謝
  { code: "fbs", name: "空腹時血糖", category: "糖代謝", unit: "mg/dL", refLow: 70, refHigh: 99, aliases: ["血糖", "FBS", "GLU", "グルコース", "空腹時血糖値", "血糖値"] },
  { code: "hba1c", name: "HbA1c", category: "糖代謝", unit: "%", refLow: 4.6, refHigh: 5.5, aliases: ["ヘモグロビンA1C", "HBA1CNGSP", "グリコヘモグロビン"] },
  // 肝機能
  { code: "ast", name: "AST（GOT）", category: "肝機能", unit: "U/L", refLow: null, refHigh: 30, aliases: ["AST", "GOT", "ASTGOT"] },
  { code: "alt", name: "ALT（GPT）", category: "肝機能", unit: "U/L", refLow: null, refHigh: 30, aliases: ["ALT", "GPT", "ALTGPT"] },
  { code: "ggtp", name: "γ-GTP", category: "肝機能", unit: "U/L", refLow: null, refHigh: 50, aliases: ["ΓGTP", "ΓGT", "GGT", "GGTP", "ガンマGTP", "ガンマGT"] },
  { code: "alp", name: "ALP", category: "肝機能", unit: "U/L", refLow: 38, refHigh: 113, aliases: ["アルカリフォスファターゼ", "アルカリホスファターゼ"] },
  { code: "t_bil", name: "総ビリルビン", category: "肝機能", unit: "mg/dL", refLow: 0.4, refHigh: 1.5, aliases: ["TBIL", "ビリルビン", "総ビル"] },
  { code: "alb", name: "アルブミン", category: "肝機能", unit: "g/dL", refLow: 3.9, refHigh: 5.1, aliases: ["ALB"] },
  { code: "tp", name: "総蛋白", category: "肝機能", unit: "g/dL", refLow: 6.5, refHigh: 7.9, aliases: ["TP", "総タンパク", "総たんぱく"] },
  // 腎機能・尿酸
  { code: "cre", name: "クレアチニン", category: "腎機能・尿酸", unit: "mg/dL", refLow: 0.65, refHigh: 1.07, refLowFemale: 0.46, refHighFemale: 0.79, aliases: ["CRE", "CR", "CREATININE"] },
  { code: "egfr", name: "eGFR", category: "腎機能・尿酸", unit: "mL/分/1.73m²", refLow: 60, refHigh: null, aliases: ["EGFR", "推算GFR", "糸球体濾過量"] },
  { code: "ua", name: "尿酸", category: "腎機能・尿酸", unit: "mg/dL", refLow: 2.1, refHigh: 7.0, aliases: ["UA", "URICACID"] },
  { code: "bun", name: "尿素窒素", category: "腎機能・尿酸", unit: "mg/dL", refLow: 8, refHigh: 20, aliases: ["BUN", "UN"] },
  // 血算
  { code: "wbc", name: "白血球数", category: "血算", unit: "10³/μL", refLow: 3.1, refHigh: 8.4, aliases: ["WBC", "白血球"] },
  { code: "rbc", name: "赤血球数", category: "血算", unit: "10⁶/μL", refLow: 4.35, refHigh: 5.55, refLowFemale: 3.86, refHighFemale: 4.92, aliases: ["RBC", "赤血球"] },
  { code: "hgb", name: "ヘモグロビン", category: "血算", unit: "g/dL", refLow: 13.7, refHigh: 16.8, refLowFemale: 11.6, refHighFemale: 14.8, aliases: ["HGB", "HB", "血色素", "血色素量"] },
  { code: "hct", name: "ヘマトクリット", category: "血算", unit: "%", refLow: 40.7, refHigh: 50.1, refLowFemale: 35.1, refHighFemale: 44.4, aliases: ["HCT", "HT"] },
  { code: "plt", name: "血小板数", category: "血算", unit: "10⁴/μL", refLow: 15.8, refHigh: 34.8, aliases: ["PLT", "血小板"] },
  { code: "mcv", name: "MCV", category: "血算", unit: "fL", refLow: 83.6, refHigh: 98.2, aliases: ["平均赤血球容積"] },
  // 尿検査（定性）
  { code: "u_protein", name: "尿蛋白", category: "尿検査", unit: null, refLow: null, refHigh: null, aliases: ["尿タンパク", "尿たんぱく", "URINEPROTEIN"] },
  { code: "u_glucose", name: "尿糖", category: "尿検査", unit: null, refLow: null, refHigh: null, aliases: ["URINEGLUCOSE"] },
  { code: "u_blood", name: "尿潜血", category: "尿検査", unit: null, refLow: null, refHigh: null, aliases: ["尿潜血反応", "URINEBLOOD"] },
  // 炎症
  { code: "crp", name: "CRP", category: "炎症", unit: "mg/dL", refLow: null, refHigh: 0.14, aliases: ["C反応性蛋白", "C反応性タンパク"] },
];

export function normalizeItemName(s: string): string {
  return s
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[\s\-–—―・.,:：、。()（）\[\]{}「」/／]/g, "");
}

const NORMALIZED_LOOKUP: Map<string, CheckupItemDef> = (() => {
  const map = new Map<string, CheckupItemDef>();
  for (const def of CHECKUP_ITEMS) {
    map.set(normalizeItemName(def.name), def);
    for (const alias of def.aliases) {
      map.set(normalizeItemName(alias), def);
    }
  }
  return map;
})();

export function matchCheckupItem(name: string): CheckupItemDef | null {
  return NORMALIZED_LOOKUP.get(normalizeItemName(name)) ?? null;
}

export function findItemByCode(code: string): CheckupItemDef | null {
  return CHECKUP_ITEMS.find((d) => d.code === code) ?? null;
}

/** 性別を考慮した基準範囲を返す */
export function refRangeFor(
  def: CheckupItemDef,
  sex: Sex | null,
): { low: number | null; high: number | null } {
  if (sex === "female") {
    return {
      low: def.refLowFemale !== undefined ? def.refLowFemale : def.refLow,
      high: def.refHighFemale !== undefined ? def.refHighFemale : def.refHigh,
    };
  }
  return { low: def.refLow, high: def.refHigh };
}

/**
 * 帳票記載の基準範囲文字列を low/high に解析する。
 * 例: "60～119" "60-119" "≦30" "30以下" "60以上" "(-)"
 */
export function parseRefRange(s: string): {
  low: number | null;
  high: number | null;
} {
  const t = s.normalize("NFKC").replace(/\s/g, "");
  const range = t.match(/^(\d+(?:\.\d+)?)[~〜～\-ー–—](\d+(?:\.\d+)?)$/);
  if (range) return { low: Number(range[1]), high: Number(range[2]) };
  const below = t.match(/^(?:≦|≤|<|以下:?)?(\d+(?:\.\d+)?)(?:以下|未満)$/);
  if (below) return { low: null, high: Number(below[1]) };
  const belowPrefix = t.match(/^(?:≦|≤|<)(\d+(?:\.\d+)?)$/);
  if (belowPrefix) return { low: null, high: Number(belowPrefix[1]) };
  const above = t.match(/^(\d+(?:\.\d+)?)以上$/);
  if (above) return { low: Number(above[1]), high: null };
  const abovePrefix = t.match(/^(?:≧|≥|>)(\d+(?:\.\d+)?)$/);
  if (abovePrefix) return { low: Number(abovePrefix[1]), high: null };
  return { low: null, high: null };
}

/** 保存時に確定する判定の全情報（checkup_results の判定列と同じ形） */
export type CheckupEvaluation = {
  status: ItemStatus;
  status_basis: StatusBasis;
  ref_source: RefSource | null;
  applied_ref_low: number | null;
  applied_ref_high: number | null;
  applied_sex: Sex | null;
  catalog_version: string;
};

/**
 * 検査項目の判定と根拠を確定する（保存時・再計算時に使用）。
 * 基準範囲は帳票記載を優先し、なければカタログ（性別考慮）で補完する。
 */
export function evaluateCheckupItem(
  item: {
    item_code: string;
    value_num: number | null;
    value_text: string | null;
    ref_low: number | null;
    ref_high: number | null;
  },
  sex: Sex | null,
): CheckupEvaluation {
  const def = findItemByCode(item.item_code);
  let refSource: RefSource | null = null;
  let refLow: number | null = null;
  let refHigh: number | null = null;
  if (item.ref_low !== null || item.ref_high !== null) {
    refSource = "reported";
    refLow = item.ref_low;
    refHigh = item.ref_high;
  } else if (def) {
    const fallback = refRangeFor(def, sex);
    if (fallback.low !== null || fallback.high !== null) {
      refSource = "catalog";
      refLow = fallback.low;
      refHigh = fallback.high;
    }
  }

  const status = judgeValue({
    valueNum: item.value_num,
    valueText: item.value_text,
    refLow,
    refHigh,
  });

  let basis: StatusBasis = "none";
  if (
    item.value_num !== null &&
    (status === "normal" || status === "high" || status === "low")
  ) {
    basis = refSource === "reported" ? "reported_range" : "catalog_range";
  } else if (
    item.value_num === null &&
    (status === "normal" || status === "attention")
  ) {
    basis = "qualitative";
  }

  return {
    status,
    status_basis: basis,
    ref_source: refSource,
    applied_ref_low: refLow,
    applied_ref_high: refHigh,
    applied_sex: refSource === "catalog" ? sex : null,
    catalog_version: CHECKUP_CATALOG_VERSION,
  };
}

/**
 * 検査項目の基準範囲と判定を読み取り時に計算する。
 * 表示には resolveStoredRefAndStatus（保存済み判定を優先）を使うこと。
 */
export function resolveRefAndStatus(
  item: {
    item_code: string;
    value_num: number | null;
    value_text: string | null;
    ref_low: number | null;
    ref_high: number | null;
  },
  sex: Sex | null,
): {
  status: ItemStatus;
  refLow: number | null;
  refHigh: number | null;
  def: CheckupItemDef | null;
} {
  const ev = evaluateCheckupItem(item, sex);
  return {
    status: ev.status,
    refLow: ev.applied_ref_low,
    refHigh: ev.applied_ref_high,
    def: findItemByCode(item.item_code),
  };
}

/**
 * 表示用: 保存済みの判定（status 列）があればそれを使い、
 * なければ（00002 適用前の既存行）読み取り時に計算する。
 */
export function resolveStoredRefAndStatus(
  item: {
    item_code: string;
    value_num: number | null;
    value_text: string | null;
    ref_low: number | null;
    ref_high: number | null;
    status?: ItemStatus | null;
    applied_ref_low?: number | null;
    applied_ref_high?: number | null;
  },
  sex: Sex | null,
): {
  status: ItemStatus;
  refLow: number | null;
  refHigh: number | null;
  def: CheckupItemDef | null;
} {
  if (item.status) {
    return {
      status: item.status,
      refLow: item.applied_ref_low ?? null,
      refHigh: item.applied_ref_high ?? null,
      def: findItemByCode(item.item_code),
    };
  }
  return resolveRefAndStatus(item, sex);
}

/**
 * 検査値の基準範囲判定。
 * - 数値でない値（定性: (-) 等）は「(-)以外を注意」として扱う
 * - 値はあるが基準がない → not_evaluable（判定不能）
 * - 値そのものがない → unreadable（読込失敗・未読取）
 */
export function judgeValue(params: {
  valueNum: number | null;
  valueText: string | null;
  refLow: number | null;
  refHigh: number | null;
}): "normal" | "high" | "low" | "attention" | "not_evaluable" | "unreadable" {
  const { valueNum, valueText, refLow, refHigh } = params;
  if (valueNum !== null) {
    if (refHigh !== null && valueNum > refHigh) return "high";
    if (refLow !== null && valueNum < refLow) return "low";
    if (refLow === null && refHigh === null) return "not_evaluable";
    return "normal";
  }
  if (valueText) {
    const t = valueText.normalize("NFKC").replace(/\s/g, "");
    if (t === "") return "unreadable";
    if (t === "(-)" || t === "-" || t === "陰性") return "normal";
    if (t === "(±)" || t === "±" || t.includes("+") || t === "陽性")
      return "attention";
    return "not_evaluable";
  }
  return "unreadable";
}
