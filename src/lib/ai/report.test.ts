import { describe, expect, it } from "vitest";
import {
  buildCheckupItemTrends,
  extractMarkdownSection,
  type CheckupItemPacked,
} from "./report";

const SAMPLE_MD = `## 総合サマリー
全体として良好です。

## 今後90日の優先アクション
1. 7日平均歩数を8,000歩以上に
2. 睡眠を6時間半以上に

## 医療機関への相談
現時点で急ぎの受診が必要な所見はありません。`;

describe("extractMarkdownSection", () => {
  it("指定見出しの本文を次の ## まで取り出す", () => {
    expect(extractMarkdownSection(SAMPLE_MD, "今後90日の優先アクション")).toBe(
      "1. 7日平均歩数を8,000歩以上に\n2. 睡眠を6時間半以上に",
    );
  });

  it("最後のセクションも取り出せる", () => {
    expect(extractMarkdownSection(SAMPLE_MD, "医療機関への相談")).toBe(
      "現時点で急ぎの受診が必要な所見はありません。",
    );
  });

  it("見出しがなければ null", () => {
    expect(extractMarkdownSection(SAMPLE_MD, "存在しない見出し")).toBeNull();
  });

  it("本文が空なら null", () => {
    expect(
      extractMarkdownSection("## 空セクション\n\n## 次", "空セクション"),
    ).toBeNull();
  });
});

function item(
  code: string,
  value: number | string | null,
  status: CheckupItemPacked["status"],
): CheckupItemPacked {
  return {
    code,
    name: code.toUpperCase(),
    value,
    unit: "U/L",
    ref_low: 0,
    ref_high: 50,
    judgment: null,
    status,
  };
}

describe("buildCheckupItemTrends", () => {
  it("数値2回以上の項目の系列と前回差分を作る", () => {
    const trends = buildCheckupItemTrends([
      { date: "2024-06-01", items: [item("alt", 30, "normal")] },
      { date: "2025-06-01", items: [item("alt", 45, "normal")] },
      { date: "2026-06-01", items: [item("alt", 60, "high")] },
    ]);
    expect(trends).toHaveLength(1);
    expect(trends[0].series).toEqual([
      { d: "2024-06-01", v: 30 },
      { d: "2025-06-01", v: 45 },
      { d: "2026-06-01", v: 60 },
    ]);
    expect(trends[0].change_from_previous).toBe(15);
    expect(trends[0].latest_status).toBe("high");
  });

  it("測定1回のみ・数値でない項目は含めない", () => {
    const trends = buildCheckupItemTrends([
      {
        date: "2025-06-01",
        items: [item("alt", 30, "normal"), item("urine", "(-)", "normal")],
      },
      { date: "2026-06-01", items: [item("urine", "(-)", "normal")] },
    ]);
    expect(trends).toHaveLength(0);
  });

  it("基準値外の項目を先頭に並べる", () => {
    const trends = buildCheckupItemTrends([
      {
        date: "2025-06-01",
        items: [item("alt", 30, "normal"), item("ggt", 80, "high")],
      },
      {
        date: "2026-06-01",
        items: [item("alt", 32, "normal"), item("ggt", 95, "high")],
      },
    ]);
    expect(trends.map((t) => t.code)).toEqual(["ggt", "alt"]);
  });
});
