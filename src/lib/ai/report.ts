/**
 * AI総合ヘルスチェックのデータパッケージ構築とレポート生成。
 *
 * 派生指標（BMI・FFMI・移動平均・トレンド勾配・基準値超過）はここで決定論的に計算し、
 * AIには「解釈」だけをさせる。数値のハルシネーションを構造的に防ぐための設計。
 */
import {
  ageFromBirthYear,
  averageOf,
  bmi,
  ffmi,
  latestOf,
  monthlyAverages,
  roundTo,
  slopePerWeek,
  type MonthlyPoint,
  type Point,
} from "@/lib/health/derived";
import { METRICS, type MetricId, isMetricId } from "@/lib/health/metrics";
import { resolveStoredRefAndStatus } from "@/lib/checkup/items";
import type { createClient } from "@/lib/supabase/server";
import type {
  CheckupReport,
  CheckupResult,
  InBodyRecord,
  ItemStatus,
  Profile,
} from "@/types/db";
import { addDaysIso, todayIso } from "@/lib/utils";
import { createAnthropic } from "./client";
import {
  AI_MODEL,
  MAX_HEALTH_DATA_CHARS,
  REPORT_MAX_TOKENS,
  REPORT_TIMEOUT_MS,
  USER_NOTE_MAX_CHARS,
} from "./config";
import { REPORT_SYSTEM, buildReportUserPrompt } from "./prompts";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

type MetricRowSlim = {
  metric: string;
  date: string;
  value: number;
  unit: string;
};

export class NoHealthDataError extends Error {
  constructor() {
    super(
      "分析できるデータがありません。まずヘルスケア・InBody・健診のいずれかを取り込んでください。",
    );
    this.name = "NoHealthDataError";
  }
}

export type ReportGenerationResult = {
  title: string;
  contentMd: string;
  model: string;
  inputSummary: Record<string, unknown>;
};

const DAILY_SERIES_METRICS: MetricId[] = [
  "steps",
  "sleep_min",
  "resting_hr",
  "weight_kg",
];

// 長期トレンド用に月次集計へ落とすメトリクス（年1回の健診と突き合わせるため約2年分）
const LONG_TERM_METRICS: MetricId[] = ["steps", "sleep_min", "weight_kg"];
const LONG_TERM_DAYS = 730;
const LONG_TERM_MAX_MONTHS = 24;

function pointsFor(
  rows: Array<{ metric: string; date: string; value: number }>,
  metric: MetricId,
): Point[] {
  return rows
    .filter((r) => r.metric === metric)
    .map((r) => ({ date: r.date, value: r.value }));
}

function avgSince(points: Point[], sinceIso: string): number | null {
  return averageOf(points.filter((p) => p.date >= sinceIso));
}

function summarizeMetric(points: Point[], metric: MetricId) {
  const def = METRICS[metric];
  const today = todayIso();
  const latest = latestOf(points);
  const avg7 = avgSince(points, addDaysIso(today, -7));
  const avg28 = avgSince(points, addDaysIso(today, -28));
  const avg90 = avgSince(points, addDaysIso(today, -90));
  const slope = slopePerWeek(points.filter((p) => p.date >= addDaysIso(today, -90)));
  const r = (v: number | null) => (v === null ? null : roundTo(v, def.decimals));
  return {
    label: def.label,
    unit: def.unit,
    latest: latest ? { date: latest.date, value: latest.value } : null,
    avg_7d: r(avg7),
    avg_28d: r(avg28),
    avg_90d: r(avg90),
    trend_per_week_90d: slope === null ? null : roundTo(slope, Math.min(def.decimals + 1, 3)),
    days_recorded: points.length,
  };
}

export type CheckupItemPacked = {
  code: string;
  name: string;
  value: number | string | null;
  unit: string | null;
  ref_low: number | null;
  ref_high: number | null;
  judgment: string | null;
  status: ItemStatus;
};

function packCheckupItem(
  item: CheckupResult,
  sex: Profile["sex"],
): CheckupItemPacked {
  const { status, refLow, refHigh } = resolveStoredRefAndStatus(item, sex);
  return {
    code: item.item_code,
    name: item.item_name,
    value: item.value_num ?? item.value_text,
    unit: item.unit,
    ref_low: refLow,
    ref_high: refHigh,
    judgment: item.judgment,
    status,
  };
}

/**
 * Markdown から「## 見出し」セクションの本文を取り出す（次の ## まで）。
 * 見つからない・本文が空なら null。
 */
export function extractMarkdownSection(
  md: string,
  heading: string,
): string | null {
  const lines = md.split("\n");
  const start = lines.findIndex((l) => l.trim() === `## ${heading}`);
  if (start === -1) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (lines[i].startsWith("## ")) {
      end = i;
      break;
    }
  }
  const body = lines
    .slice(start + 1, end)
    .join("\n")
    .trim();
  return body || null;
}

export type CheckupTrendEntry = {
  code: string;
  name: string;
  unit: string | null;
  series: Array<{ d: string; v: number }>;
  change_from_previous: number;
  latest_status: CheckupItemPacked["status"];
};

/**
 * 健診項目ごとの経年系列を決定論的に組み立てる。
 * 数値の測定が2回以上ある項目のみ。基準値外の項目を先頭に並べる。
 */
export function buildCheckupItemTrends(
  checkups: Array<{ date: string; items: CheckupItemPacked[] }>,
): CheckupTrendEntry[] {
  const byCode = new Map<
    string,
    {
      name: string;
      unit: string | null;
      series: Array<{ d: string; v: number }>;
      latestStatus: CheckupItemPacked["status"];
    }
  >();
  for (const rep of checkups) {
    for (const item of rep.items) {
      if (typeof item.value !== "number") continue;
      const entry = byCode.get(item.code) ?? {
        name: item.name,
        unit: item.unit,
        series: [],
        latestStatus: item.status,
      };
      entry.series.push({ d: rep.date, v: item.value });
      entry.name = item.name;
      entry.unit = item.unit;
      entry.latestStatus = item.status;
      byCode.set(item.code, entry);
    }
  }
  return [...byCode.entries()]
    .filter(([, e]) => e.series.length >= 2)
    .map(([code, e]) => ({
      code,
      name: e.name,
      unit: e.unit,
      series: e.series,
      change_from_previous: roundTo(
        e.series[e.series.length - 1].v - e.series[e.series.length - 2].v,
        2,
      ),
      latest_status: e.latestStatus,
    }))
    .sort((a, b) => {
      const aAbnormal = a.latest_status !== "normal" ? 0 : 1;
      const bAbnormal = b.latest_status !== "normal" ? 0 : 1;
      if (aAbnormal !== bAbnormal) return aAbnormal - bAbnormal;
      return a.code.localeCompare(b.code);
    });
}

/** 明らかに危険域の値を決定論的に検出する */
function computeDangerFlags(
  latestCheckupItems: CheckupItemPacked[],
  metricSummaries: Record<string, ReturnType<typeof summarizeMetric>>,
): string[] {
  const flags: string[] = [];
  const byCode = new Map(latestCheckupItems.map((i) => [i.code, i]));
  const num = (code: string): number | null => {
    const v = byCode.get(code)?.value;
    return typeof v === "number" ? v : null;
  };

  const sbp = num("sbp");
  if (sbp !== null && sbp >= 180) flags.push(`収縮期血圧 ${sbp} mmHg（≥180）`);
  const dbp = num("dbp");
  if (dbp !== null && dbp >= 110) flags.push(`拡張期血圧 ${dbp} mmHg（≥110）`);
  const fbs = num("fbs");
  if (fbs !== null && fbs >= 200) flags.push(`空腹時血糖 ${fbs} mg/dL（≥200）`);
  const hba1c = num("hba1c");
  if (hba1c !== null && hba1c >= 8.0) flags.push(`HbA1c ${hba1c}%（≥8.0）`);
  const ast = num("ast");
  if (ast !== null && ast >= 100) flags.push(`AST ${ast} U/L（≥100）`);
  const alt = num("alt");
  if (alt !== null && alt >= 100) flags.push(`ALT ${alt} U/L（≥100）`);
  const egfr = num("egfr");
  if (egfr !== null && egfr < 45) flags.push(`eGFR ${egfr}（<45）`);
  const hgb = num("hgb");
  if (hgb !== null && hgb < 10) flags.push(`ヘモグロビン ${hgb} g/dL（<10）`);

  const bpSys = metricSummaries["bp_systolic"];
  if (bpSys?.avg_7d !== null && bpSys?.avg_7d !== undefined && bpSys.avg_7d >= 180) {
    flags.push(`自己測定の収縮期血圧7日平均 ${bpSys.avg_7d} mmHg（≥180）`);
  }
  return flags;
}

export async function buildHealthDataPackage(
  supabase: ServerClient,
  userId: string,
): Promise<{
  json: string;
  inputSummary: Record<string, unknown>;
  hasAnyData: boolean;
}> {
  const today = todayIso();
  const metricCutoff = addDaysIso(today, -180);
  const longTermCutoff = addDaysIso(today, -LONG_TERM_DAYS);

  const [profileRes, metricsRes, longMetricsRes, inbodyRes, reportsRes, prevReportRes] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase
        .from("metric_daily")
        .select("metric,date,value,unit")
        .eq("user_id", userId)
        .gte("date", metricCutoff)
        .order("date", { ascending: true })
        .limit(5000),
      supabase
        .from("metric_daily")
        .select("metric,date,value")
        .eq("user_id", userId)
        .in("metric", LONG_TERM_METRICS)
        .gte("date", longTermCutoff)
        .order("date", { ascending: true })
        .limit(3000),
      supabase
        .from("inbody_records")
        .select("*")
        .eq("user_id", userId)
        .order("measured_on", { ascending: false })
        .limit(24),
      supabase
        .from("checkup_reports")
        .select("*")
        .eq("user_id", userId)
        .order("checkup_date", { ascending: false })
        .limit(5),
      supabase
        .from("ai_reports")
        .select("created_at,content_md")
        .eq("user_id", userId)
        .eq("kind", "comprehensive")
        .order("created_at", { ascending: false })
        .limit(1),
    ]);

  for (const res of [
    profileRes,
    metricsRes,
    longMetricsRes,
    inbodyRes,
    reportsRes,
    prevReportRes,
  ]) {
    if (res.error) {
      throw new Error(`データの読み込みに失敗しました: ${res.error.message}`);
    }
  }

  const profile = (profileRes.data ?? null) as Profile | null;
  const metricRows = (metricsRes.data ?? []) as MetricRowSlim[];
  const longMetricRows = (longMetricsRes.data ?? []) as Array<{
    metric: string;
    date: string;
    value: number;
  }>;
  const inbodyRecords = (inbodyRes.data ?? []) as InBodyRecord[];
  const checkupReports = (reportsRes.data ?? []) as CheckupReport[];
  const prevReportRow = (prevReportRes.data?.[0] ?? null) as {
    created_at: string;
    content_md: string;
  } | null;

  let checkupResults: CheckupResult[] = [];
  if (checkupReports.length > 0) {
    const { data, error } = await supabase
      .from("checkup_results")
      .select("*")
      .in(
        "report_id",
        checkupReports.map((r) => r.id),
      )
      .limit(500);
    if (error) {
      throw new Error(`健診データの読み込みに失敗しました: ${error.message}`);
    }
    checkupResults = (data ?? []) as CheckupResult[];
  }

  const hasAnyData =
    metricRows.length > 0 ||
    inbodyRecords.length > 0 ||
    checkupReports.length > 0;

  // ---- メトリクスの要約 ----
  const presentMetrics = [...new Set(metricRows.map((r) => r.metric))].filter(
    isMetricId,
  );
  const metricSummaries: Record<string, ReturnType<typeof summarizeMetric>> =
    {};
  for (const m of presentMetrics) {
    metricSummaries[m] = summarizeMetric(pointsFor(metricRows, m), m);
  }

  // 直近28日の日次系列（主要4メトリクスのみ、プロンプトを圧縮）
  const dailyCutoff = addDaysIso(today, -28);
  const dailySeries: Record<string, Array<{ d: string; v: number }>> = {};
  for (const m of DAILY_SERIES_METRICS) {
    if (!presentMetrics.includes(m)) continue;
    dailySeries[m] = metricRows
      .filter((r) => r.metric === m && r.date >= dailyCutoff)
      .map((r) => ({ d: r.date, v: r.value }));
  }

  // ---- InBody（新しい順で取得済み → 古い順に並べ直す） ----
  const inbodyAsc = [...inbodyRecords].sort((a, b) =>
    a.measured_on.localeCompare(b.measured_on),
  );
  const inbodyPacked = inbodyAsc.map((r) => ({
    date: r.measured_on,
    weight_kg: r.weight_kg,
    skeletal_muscle_kg: r.skeletal_muscle_kg,
    body_fat_kg: r.body_fat_kg,
    body_fat_pct: r.body_fat_pct,
    bmi: r.bmi,
    visceral_fat_level: r.visceral_fat_level,
    bmr_kcal: r.bmr_kcal,
    inbody_score: r.inbody_score,
  }));

  // ---- 健診（新しい順で取得済み → 古い順に並べ直す） ----
  const resultsByReport = new Map<string, CheckupResult[]>();
  for (const r of checkupResults) {
    const list = resultsByReport.get(r.report_id) ?? [];
    list.push(r);
    resultsByReport.set(r.report_id, list);
  }
  const checkupsAsc = [...checkupReports].sort((a, b) =>
    a.checkup_date.localeCompare(b.checkup_date),
  );
  const checkupsPacked = checkupsAsc.map((rep) => ({
    date: rep.checkup_date,
    facility: rep.facility,
    items: (resultsByReport.get(rep.id) ?? []).map((i) =>
      packCheckupItem(i, profile?.sex ?? null),
    ),
  }));

  // ---- 派生指標（決定論的に計算） ----
  const computed: Record<string, unknown> = {};
  const latestInbody = inbodyAsc.at(-1) ?? null;
  const prevInbody = inbodyAsc.at(-2) ?? null;
  const heightCm = profile?.height_cm ?? null;

  const latestWeightPoint = latestOf(pointsFor(metricRows, "weight_kg"));
  const weightForBmi = latestInbody?.weight_kg ?? latestWeightPoint?.value ?? null;
  if (heightCm && weightForBmi) {
    computed.bmi_current = bmi(weightForBmi, heightCm);
  }
  if (heightCm && latestInbody?.weight_kg && latestInbody?.body_fat_pct) {
    computed.ffmi_current = ffmi(
      latestInbody.weight_kg,
      latestInbody.body_fat_pct,
      heightCm,
    );
  }
  if (latestInbody && prevInbody) {
    const delta = (
      a: number | null,
      b: number | null,
      decimals: number,
    ): number | null =>
      a !== null && b !== null ? roundTo(a - b, decimals) : null;
    computed.inbody_change_since_previous = {
      from: prevInbody.measured_on,
      to: latestInbody.measured_on,
      weight_kg: delta(latestInbody.weight_kg, prevInbody.weight_kg, 1),
      skeletal_muscle_kg: delta(
        latestInbody.skeletal_muscle_kg,
        prevInbody.skeletal_muscle_kg,
        1,
      ),
      body_fat_kg: delta(latestInbody.body_fat_kg, prevInbody.body_fat_kg, 1),
      body_fat_pct: delta(
        latestInbody.body_fat_pct,
        prevInbody.body_fat_pct,
        1,
      ),
      visceral_fat_level: delta(
        latestInbody.visceral_fat_level,
        prevInbody.visceral_fat_level,
        0,
      ),
    };
  }

  // ---- 健診項目の経年系列（数値2回以上の項目のみ） ----
  const itemTrends = buildCheckupItemTrends(checkupsPacked);
  if (itemTrends.length > 0) {
    computed.checkup_item_trends = itemTrends;
  }

  // ---- 直近2回の健診の間の活動量（同一期間の突き合わせ用） ----
  if (checkupsPacked.length >= 2) {
    const from = checkupsPacked.at(-2)!.date;
    const to = checkupsPacked.at(-1)!.date;
    const inInterval = (metric: MetricId): Point[] =>
      pointsFor(longMetricRows, metric).filter(
        (p) => p.date >= from && p.date <= to,
      );
    const steps = inInterval("steps");
    const sleep = inInterval("sleep_min");
    const weight = inInterval("weight_kg");
    const avg = (pts: Point[], decimals: number): number | null => {
      const v = averageOf(pts);
      return v === null ? null : roundTo(v, decimals);
    };
    computed.activity_between_last_checkups = {
      from,
      to,
      note: "averages over daily records available within the interval",
      steps_avg: avg(steps, 0),
      steps_days: steps.length,
      sleep_min_avg: avg(sleep, 0),
      sleep_days: sleep.length,
      weight_start: weight.at(0) ?? null,
      weight_end: weight.at(-1) ?? null,
      weight_change_kg:
        weight.length >= 2
          ? roundTo(weight.at(-1)!.value - weight.at(0)!.value, 1)
          : null,
    };
  }

  // ---- 長期の月次推移（約2年分。年1回の健診との突き合わせ用） ----
  const longTermMonthly: Record<string, MonthlyPoint[]> = {};
  for (const m of LONG_TERM_METRICS) {
    const pts = pointsFor(longMetricRows, m);
    if (pts.length === 0) continue;
    longTermMonthly[m] = monthlyAverages(pts, METRICS[m].decimals).slice(
      -LONG_TERM_MAX_MONTHS,
    );
  }
  if (Object.keys(longTermMonthly).length > 0) {
    computed.long_term_monthly = longTermMonthly;
  }

  const latestCheckup = checkupsPacked.at(-1) ?? null;
  const outOfRange =
    latestCheckup?.items.filter(
      (i) => i.status === "high" || i.status === "low" || i.status === "attention",
    ) ?? [];
  const dangerFlags = computeDangerFlags(
    latestCheckup?.items ?? [],
    metricSummaries,
  );
  computed.latest_checkup_out_of_range = outOfRange;
  computed.danger_flags = dangerFlags;

  // ---- 前回レポート（優先アクションの振り返り用） ----
  const previousReport = prevReportRow
    ? {
        generated_on: prevReportRow.created_at.slice(0, 10),
        priority_actions_md: extractMarkdownSection(
          prevReportRow.content_md,
          "今後90日の優先アクション",
        )?.slice(0, 2000) ?? null,
      }
    : null;

  const pkg = {
    generated_on: today,
    note: "value units are as labeled. computed values are pre-calculated by the app.",
    profile: profile
      ? {
          age: profile.birth_year ? ageFromBirthYear(profile.birth_year) : null,
          sex: profile.sex,
          height_cm: profile.height_cm,
        }
      : null,
    previous_report: previousReport,
    activity_metrics: {
      period: { from: metricCutoff, to: today },
      summaries: metricSummaries,
      daily_last_28d: dailySeries,
    },
    inbody: inbodyPacked,
    checkups: checkupsPacked,
    computed,
  };

  // 上限超過時は古い健診 → 日次系列 → 長期月次の順に間引く
  let json = JSON.stringify(pkg);
  while (json.length > MAX_HEALTH_DATA_CHARS && pkg.checkups.length > 2) {
    pkg.checkups.shift();
    json = JSON.stringify(pkg);
  }
  if (json.length > MAX_HEALTH_DATA_CHARS) {
    pkg.activity_metrics.daily_last_28d = {};
    json = JSON.stringify(pkg);
  }
  if (json.length > MAX_HEALTH_DATA_CHARS) {
    delete pkg.computed.long_term_monthly;
    json = JSON.stringify(pkg);
  }

  const inputSummary: Record<string, unknown> = {
    period: { from: metricCutoff, to: today },
    metrics: presentMetrics,
    metric_days: metricRows.length,
    inbody_count: inbodyPacked.length,
    checkup_dates: checkupsPacked.map((c) => c.date),
    out_of_range_count: outOfRange.length,
    danger_flags: dangerFlags,
    previous_report_date: previousReport?.generated_on ?? null,
  };

  return { json, inputSummary, hasAnyData };
}

export async function generateHealthReport(
  supabase: ServerClient,
  userId: string,
  userNote?: string,
): Promise<ReportGenerationResult> {
  const { json, inputSummary, hasAnyData } = await buildHealthDataPackage(
    supabase,
    userId,
  );
  if (!hasAnyData) throw new NoHealthDataError();

  const note =
    userNote?.trim().slice(0, USER_NOTE_MAX_CHARS) || undefined;
  inputSummary.user_note = note ?? null;

  const client = createAnthropic(REPORT_TIMEOUT_MS);
  const response = await client.messages.create({
    model: AI_MODEL,
    max_tokens: REPORT_MAX_TOKENS,
    thinking: { type: "adaptive" },
    system: REPORT_SYSTEM,
    messages: [{ role: "user", content: buildReportUserPrompt(json, note) }],
  });

  if (response.stop_reason === "refusal") {
    throw new Error(
      "レポートの生成が実行できませんでした。時間をおいて再試行してください。",
    );
  }

  const contentMd = response.content
    .filter((b): b is Extract<typeof b, { type: "text" }> => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();

  if (!contentMd) {
    throw new Error(
      "レポートの生成に失敗しました。時間をおいて再試行してください。",
    );
  }

  const now = new Date();
  const title = `${now.getFullYear()}年${now.getMonth() + 1}月の総合ヘルスチェック`;

  return { title, contentMd, model: response.model, inputSummary };
}
