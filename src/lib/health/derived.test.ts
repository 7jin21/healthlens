import { describe, expect, it } from "vitest";
import {
  ageFromBirthYear,
  averageOf,
  bmi,
  ffmi,
  latestOf,
  monthlyAverages,
  roundTo,
  slopePerWeek,
} from "./derived";

describe("bmi", () => {
  it("身長・体重からBMIを計算する", () => {
    expect(bmi(70, 175)).toBe(22.9);
    expect(bmi(50, 160)).toBe(19.5);
  });
});

describe("ffmi", () => {
  it("除脂肪量指数を計算する", () => {
    // 70kg・体脂肪20% → 除脂肪56kg / 1.75^2 = 18.3
    expect(ffmi(70, 20, 175)).toBe(18.3);
  });
});

describe("slopePerWeek", () => {
  it("週あたりの変化量を最小二乗法で求める", () => {
    const slope = slopePerWeek([
      { date: "2026-01-01", value: 70 },
      { date: "2026-01-08", value: 69 },
    ]);
    expect(slope).toBeCloseTo(-1, 5);
  });

  it("点が1つ以下なら null", () => {
    expect(slopePerWeek([])).toBeNull();
    expect(slopePerWeek([{ date: "2026-01-01", value: 70 }])).toBeNull();
  });

  it("日付が1種類しかなければ null", () => {
    expect(
      slopePerWeek([
        { date: "2026-01-01", value: 70 },
        { date: "2026-01-01", value: 71 },
      ]),
    ).toBeNull();
  });
});

describe("averageOf / latestOf", () => {
  it("空配列は null", () => {
    expect(averageOf([])).toBeNull();
    expect(latestOf([])).toBeNull();
  });

  it("最新日付の点を返す", () => {
    const latest = latestOf([
      { date: "2026-01-02", value: 2 },
      { date: "2026-01-05", value: 5 },
      { date: "2026-01-03", value: 3 },
    ]);
    expect(latest).toEqual({ date: "2026-01-05", value: 5 });
  });
});

describe("monthlyAverages", () => {
  it("YYYY-MM単位で平均し、月順に並べる", () => {
    const result = monthlyAverages(
      [
        { date: "2026-02-01", value: 8000 },
        { date: "2026-01-10", value: 6000 },
        { date: "2026-01-20", value: 10000 },
      ],
      0,
    );
    expect(result).toEqual([
      { month: "2026-01", avg: 8000, days: 2 },
      { month: "2026-02", avg: 8000, days: 1 },
    ]);
  });

  it("空配列は空配列を返す", () => {
    expect(monthlyAverages([], 0)).toEqual([]);
  });

  it("指定桁で丸める", () => {
    const result = monthlyAverages(
      [
        { date: "2026-01-01", value: 70.12 },
        { date: "2026-01-02", value: 70.55 },
      ],
      2,
    );
    expect(result[0].avg).toBeCloseTo(70.34, 2);
  });
});

describe("roundTo / ageFromBirthYear", () => {
  it("指定桁で丸める", () => {
    expect(roundTo(1.005, 2)).toBeCloseTo(1.0, 5);
    expect(roundTo(123.456, 1)).toBe(123.5);
  });

  it("生まれ年から年齢を概算する", () => {
    expect(ageFromBirthYear(1990, new Date("2026-07-01"))).toBe(36);
  });
});
