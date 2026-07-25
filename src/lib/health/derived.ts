/**
 * 派生指標の決定論的計算。
 * AIに渡す前にコードで計算することで、数値のハルシネーションを防ぐ。
 */
export type Point = { date: string; value: number };

export function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

export function averageOf(points: Point[]): number | null {
  if (points.length === 0) return null;
  const sum = points.reduce((acc, p) => acc + p.value, 0);
  return sum / points.length;
}

export function latestOf(points: Point[]): Point | null {
  if (points.length === 0) return null;
  return points.reduce((a, b) => (b.date > a.date ? b : a));
}

/**
 * 最小二乗法による1週間あたりの変化量。
 * 点が2つ未満、または日付が1種類しかない場合は null。
 */
export function slopePerWeek(points: Point[]): number | null {
  if (points.length < 2) return null;
  const base = Date.parse(`${points[0].date}T00:00:00Z`);
  const xs = points.map(
    (p) => (Date.parse(`${p.date}T00:00:00Z`) - base) / 86_400_000,
  );
  const ys = points.map((p) => p.value);
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }
  if (den === 0) return null;
  return (num / den) * 7;
}

export function bmi(weightKg: number, heightCm: number): number {
  const h = heightCm / 100;
  return roundTo(weightKg / (h * h), 1);
}

/**
 * FFMI（除脂肪量指数）= 除脂肪体重(kg) / 身長(m)^2
 * 筋肉量の多寡を身長で正規化した指標。男性の平均はおよそ18前後。
 */
export function ffmi(
  weightKg: number,
  bodyFatPct: number,
  heightCm: number,
): number {
  const leanMass = weightKg * (1 - bodyFatPct / 100);
  const h = heightCm / 100;
  return roundTo(leanMass / (h * h), 1);
}

export function ageFromBirthYear(
  birthYear: number,
  now: Date = new Date(),
): number {
  return now.getFullYear() - birthYear;
}

export type MonthlyPoint = { month: string; avg: number; days: number };

/**
 * 日次データ点を月単位（YYYY-MM）で平均する。
 * 月の区切りは日付文字列の先頭7文字（デバイスローカル日付のまま。UTC変換しない）。
 */
export function monthlyAverages(
  points: Point[],
  decimals: number,
): MonthlyPoint[] {
  const byMonth = new Map<string, { sum: number; days: number }>();
  for (const p of points) {
    const month = p.date.slice(0, 7);
    const acc = byMonth.get(month) ?? { sum: 0, days: 0 };
    acc.sum += p.value;
    acc.days += 1;
    byMonth.set(month, acc);
  }
  return [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, { sum, days }]) => ({
      month,
      avg: roundTo(sum / days, decimals),
      days,
    }));
}
