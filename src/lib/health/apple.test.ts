import { describe, expect, it } from "vitest";
import {
  DailyAggregator,
  RecordTagScanner,
  convertValue,
  parseHealthTimestamp,
  parseRecordTag,
  type ParsedRecord,
} from "./apple";

function record(overrides: Partial<ParsedRecord>): ParsedRecord {
  return {
    type: "HKQuantityTypeIdentifierStepCount",
    value: "1000",
    unit: "count",
    startDate: "2024-01-02 08:00:00 +0900",
    endDate: "2024-01-02 08:10:00 +0900",
    sourceName: "iPhone",
    ...overrides,
  };
}

describe("parseRecordTag", () => {
  it("開始タグから属性を抽出し、エンティティを復号する", () => {
    const tag =
      '<Record type="HKQuantityTypeIdentifierStepCount" sourceName="jin&amp;iPhone" unit="count" startDate="2024-01-02 08:00:00 +0900" endDate="2024-01-02 08:10:00 +0900" value="3000"';
    const rec = parseRecordTag(tag);
    expect(rec).not.toBeNull();
    expect(rec?.type).toBe("HKQuantityTypeIdentifierStepCount");
    expect(rec?.value).toBe("3000");
    expect(rec?.sourceName).toBe("jin&iPhone");
  });

  it("必須属性がなければ null", () => {
    expect(parseRecordTag('<Record value="1"')).toBeNull();
  });
});

describe("parseHealthTimestamp", () => {
  it("Apple Health形式のタイムスタンプを解釈する", () => {
    const ms = parseHealthTimestamp("2024-01-02 07:30:15 +0900");
    expect(ms).toBe(Date.parse("2024-01-02T07:30:15+09:00"));
  });
});

describe("convertValue", () => {
  it("単位を標準単位に変換する", () => {
    expect(convertValue("weight_kg", 154.324, "lb")).toBeCloseTo(70, 1);
    expect(convertValue("distance_km", 1500, "m")).toBe(1.5);
    expect(convertValue("body_fat_pct", 0.23, "%")).toBeCloseTo(23, 5);
    expect(convertValue("body_fat_pct", 23, "%")).toBe(23);
    expect(
      convertValue("blood_glucose_mgdl", 5.5, "mmol<180.1558800000541>/L"),
    ).toBeCloseTo(99.1, 1);
  });

  it("未知の単位は null", () => {
    expect(convertValue("weight_kg", 10, "stone")).toBeNull();
  });
});

describe("DailyAggregator", () => {
  it("sum系はソース別合計の最大値を採用する（二重計上の解消）", () => {
    const agg = new DailyAggregator();
    agg.add(record({ value: "3000", sourceName: "iPhone" }));
    agg.add(record({ value: "2000", sourceName: "iPhone" }));
    agg.add(record({ value: "6000", sourceName: "Apple Watch" }));
    const rows = agg.finalize();
    expect(rows).toEqual([
      { metric: "steps", date: "2024-01-02", value: 6000, unit: "歩" },
    ]);
  });

  it("last系は同日の最後の測定値を採用する", () => {
    const agg = new DailyAggregator();
    agg.add(
      record({
        type: "HKQuantityTypeIdentifierBodyMass",
        unit: "kg",
        value: "70.5",
        startDate: "2024-01-02 07:00:00 +0900",
      }),
    );
    agg.add(
      record({
        type: "HKQuantityTypeIdentifierBodyMass",
        unit: "kg",
        value: "70.1",
        startDate: "2024-01-02 21:00:00 +0900",
      }),
    );
    const rows = agg.finalize();
    expect(rows).toEqual([
      { metric: "weight_kg", date: "2024-01-02", value: 70.1, unit: "kg" },
    ]);
  });

  it("avg系は同日の平均を取る", () => {
    const agg = new DailyAggregator();
    agg.add(
      record({
        type: "HKQuantityTypeIdentifierRestingHeartRate",
        unit: "count/min",
        value: "60",
      }),
    );
    agg.add(
      record({
        type: "HKQuantityTypeIdentifierRestingHeartRate",
        unit: "count/min",
        value: "64",
      }),
    );
    const rows = agg.finalize();
    expect(rows).toEqual([
      { metric: "resting_hr", date: "2024-01-02", value: 62, unit: "bpm" },
    ]);
  });

  it("睡眠は日付をまたいでも起床日の睡眠として合算し、InBedは除外する", () => {
    const agg = new DailyAggregator();
    agg.add(
      record({
        type: "HKCategoryTypeIdentifierSleepAnalysis",
        value: "HKCategoryValueSleepAnalysisAsleepCore",
        startDate: "2024-01-01 23:30:00 +0900",
        endDate: "2024-01-02 03:30:00 +0900",
        sourceName: "Apple Watch",
      }),
    );
    agg.add(
      record({
        type: "HKCategoryTypeIdentifierSleepAnalysis",
        value: "HKCategoryValueSleepAnalysisAsleepDeep",
        startDate: "2024-01-02 03:30:00 +0900",
        endDate: "2024-01-02 06:30:00 +0900",
        sourceName: "Apple Watch",
      }),
    );
    agg.add(
      record({
        type: "HKCategoryTypeIdentifierSleepAnalysis",
        value: "HKCategoryValueSleepAnalysisInBed",
        startDate: "2024-01-01 23:00:00 +0900",
        endDate: "2024-01-02 07:00:00 +0900",
        sourceName: "iPhone",
      }),
    );
    const rows = agg.finalize();
    expect(rows).toEqual([
      { metric: "sleep_min", date: "2024-01-02", value: 420, unit: "分" },
    ]);
  });

  it("対応外タイプ・不正値はスキップとして数える", () => {
    const agg = new DailyAggregator();
    agg.add(record({ type: "HKQuantityTypeIdentifierHeartRate" }));
    agg.add(record({ value: "not-a-number" }));
    expect(agg.skippedCount).toBe(2);
    expect(agg.finalize()).toEqual([]);
  });
});

describe("RecordTagScanner", () => {
  it("チャンク境界でタグが切れても正しく抽出する", () => {
    const xml =
      '<HealthData>\n <Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="2024-01-02 08:00:00 +0900" endDate="2024-01-02 08:10:00 +0900" value="100"/>\n <Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="2024-01-03 08:00:00 +0900" endDate="2024-01-03 08:10:00 +0900" value="200"/>\n</HealthData>';
    const tags: string[] = [];
    const scanner = new RecordTagScanner();
    // タグの途中で分割して流し込む
    const mid = xml.indexOf("value=\"100\"") + 3;
    scanner.push(xml.slice(0, mid), (t) => tags.push(t));
    scanner.push(xml.slice(mid), (t) => tags.push(t));
    expect(tags).toHaveLength(2);
    expect(parseRecordTag(tags[0])?.value).toBe("100");
    expect(parseRecordTag(tags[1])?.value).toBe("200");
  });
});
