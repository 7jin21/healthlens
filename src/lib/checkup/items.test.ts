import { describe, expect, it } from "vitest";
import {
  CHECKUP_CATALOG_VERSION,
  evaluateCheckupItem,
  findItemByCode,
  judgeValue,
  matchCheckupItem,
  parseRefRange,
  refRangeFor,
  resolveStoredRefAndStatus,
} from "./items";

describe("matchCheckupItem", () => {
  it("表記ゆれ・全角・別名を標準コードに正規化する", () => {
    expect(matchCheckupItem("ＡＬＴ（ＧＰＴ）")?.code).toBe("alt");
    expect(matchCheckupItem("γ-GTP")?.code).toBe("ggtp");
    expect(matchCheckupItem("GGT")?.code).toBe("ggtp");
    expect(matchCheckupItem("GOT")?.code).toBe("ast");
    expect(matchCheckupItem("中性脂肪")?.code).toBe("tg");
    expect(matchCheckupItem("HbA1c(NGSP)")?.code).toBe("hba1c");
    expect(matchCheckupItem("ﾍﾓｸﾞﾛﾋﾞﾝ")?.code).toBe("hgb");
  });

  it("未知の項目は null", () => {
    expect(matchCheckupItem("謎の検査XYZ")).toBeNull();
  });
});

describe("parseRefRange", () => {
  it("各種の範囲表記を解析する", () => {
    expect(parseRefRange("60～119")).toEqual({ low: 60, high: 119 });
    expect(parseRefRange("60-119")).toEqual({ low: 60, high: 119 });
    expect(parseRefRange("≦30")).toEqual({ low: null, high: 30 });
    expect(parseRefRange("30以下")).toEqual({ low: null, high: 30 });
    expect(parseRefRange("60以上")).toEqual({ low: 60, high: null });
    expect(parseRefRange("≧60")).toEqual({ low: 60, high: null });
    expect(parseRefRange("(-)")).toEqual({ low: null, high: null });
  });
});

describe("judgeValue", () => {
  it("数値を基準範囲で判定する", () => {
    expect(
      judgeValue({ valueNum: 150, valueText: null, refLow: 60, refHigh: 119 }),
    ).toBe("high");
    expect(
      judgeValue({ valueNum: 50, valueText: null, refLow: 60, refHigh: 119 }),
    ).toBe("low");
    expect(
      judgeValue({ valueNum: 100, valueText: null, refLow: 60, refHigh: 119 }),
    ).toBe("normal");
    expect(
      judgeValue({ valueNum: 100, valueText: null, refLow: null, refHigh: null }),
    ).toBe("not_evaluable");
  });

  it("定性値を判定する", () => {
    expect(
      judgeValue({ valueNum: null, valueText: "(-)", refLow: null, refHigh: null }),
    ).toBe("normal");
    expect(
      judgeValue({ valueNum: null, valueText: "(±)", refLow: null, refHigh: null }),
    ).toBe("attention");
    expect(
      judgeValue({ valueNum: null, valueText: "(2+)", refLow: null, refHigh: null }),
    ).toBe("attention");
  });

  it("値がなければ unreadable、解釈できない文字列は not_evaluable", () => {
    expect(
      judgeValue({ valueNum: null, valueText: null, refLow: 60, refHigh: 119 }),
    ).toBe("unreadable");
    expect(
      judgeValue({ valueNum: null, valueText: "", refLow: null, refHigh: null }),
    ).toBe("unreadable");
    expect(
      judgeValue({ valueNum: null, valueText: "要精査", refLow: null, refHigh: null }),
    ).toBe("not_evaluable");
  });
});

describe("evaluateCheckupItem", () => {
  it("帳票記載の基準値を優先し、根拠を記録する", () => {
    const ev = evaluateCheckupItem(
      {
        item_code: "ldl",
        value_num: 150,
        value_text: null,
        ref_low: 60,
        ref_high: 119,
      },
      "male",
    );
    expect(ev.status).toBe("high");
    expect(ev.status_basis).toBe("reported_range");
    expect(ev.ref_source).toBe("reported");
    expect(ev.applied_ref_low).toBe(60);
    expect(ev.applied_ref_high).toBe(119);
    expect(ev.applied_sex).toBeNull();
    expect(ev.catalog_version).toBe(CHECKUP_CATALOG_VERSION);
  });

  it("帳票に基準がなければカタログ（性別考慮）で判定する", () => {
    const ev = evaluateCheckupItem(
      {
        item_code: "cre",
        value_num: 0.9,
        value_text: null,
        ref_low: null,
        ref_high: null,
      },
      "female",
    );
    // 女性基準 0.46-0.79 に対して 0.9 は高値
    expect(ev.status).toBe("high");
    expect(ev.status_basis).toBe("catalog_range");
    expect(ev.ref_source).toBe("catalog");
    expect(ev.applied_ref_high).toBe(0.79);
    expect(ev.applied_sex).toBe("female");
  });

  it("定性値は qualitative、値なしは none", () => {
    const qualitative = evaluateCheckupItem(
      {
        item_code: "u_protein",
        value_num: null,
        value_text: "(-)",
        ref_low: null,
        ref_high: null,
      },
      null,
    );
    expect(qualitative.status).toBe("normal");
    expect(qualitative.status_basis).toBe("qualitative");
    expect(qualitative.ref_source).toBeNull();

    const unreadable = evaluateCheckupItem(
      {
        item_code: "ldl",
        value_num: null,
        value_text: null,
        ref_low: null,
        ref_high: null,
      },
      "male",
    );
    expect(unreadable.status).toBe("unreadable");
    expect(unreadable.status_basis).toBe("none");
  });
});

describe("resolveStoredRefAndStatus", () => {
  const base = {
    item_code: "ldl",
    value_num: 150,
    value_text: null,
    ref_low: null,
    ref_high: null,
  };

  it("保存済みの判定があればそれを使う", () => {
    const resolved = resolveStoredRefAndStatus(
      { ...base, status: "normal", applied_ref_low: 60, applied_ref_high: 160 },
      "male",
    );
    expect(resolved.status).toBe("normal");
    expect(resolved.refLow).toBe(60);
    expect(resolved.refHigh).toBe(160);
  });

  it("保存済みがなければ（既存行）読み取り時に計算する", () => {
    const resolved = resolveStoredRefAndStatus(base, "male");
    // カタログの LDL 基準 60-119 に対して 150 は高値
    expect(resolved.status).toBe("high");
    expect(resolved.refHigh).toBe(119);
  });
});

describe("refRangeFor", () => {
  it("性別による基準範囲の違いを反映する", () => {
    const cre = findItemByCode("cre");
    expect(cre).not.toBeNull();
    if (!cre) return;
    expect(refRangeFor(cre, "male")).toEqual({ low: 0.65, high: 1.07 });
    expect(refRangeFor(cre, "female")).toEqual({ low: 0.46, high: 0.79 });
  });
});
