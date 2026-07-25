export function cn(
  ...parts: Array<string | false | null | undefined>
): string {
  return parts.filter(Boolean).join(" ");
}

export function formatNumber(value: number, decimals = 0): string {
  return value.toLocaleString("ja-JP", {
    maximumFractionDigits: decimals,
    minimumFractionDigits: 0,
  });
}

/** "2026-07-21" -> "7/21" */
export function formatDateShort(isoDate: string): string {
  const [, m, d] = isoDate.split("-");
  return `${Number(m)}/${Number(d)}`;
}

/** "2026-07-21" -> "2026年7月21日" */
export function formatDateJa(isoDate: string): string {
  const [y, m, d] = isoDate.split("-");
  return `${y}年${Number(m)}月${Number(d)}日`;
}

/** ISO日時文字列 -> "2026年7月21日" （ローカルタイムゾーン） */
export function formatTimestampJa(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 実行環境ローカルの今日の日付を YYYY-MM-DD で返す */
export function todayIso(): string {
  const d = new Date();
  return toIsoDate(d);
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

/** 分 -> "7時間30分" */
export function formatMinutesAsHours(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}分`;
  return m === 0 ? `${h}時間` : `${h}時間${m}分`;
}
