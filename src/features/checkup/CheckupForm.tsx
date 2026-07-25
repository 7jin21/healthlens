"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  CHECKUP_ITEMS,
  matchCheckupItem,
  normalizeItemName,
  parseRefRange,
} from "@/lib/checkup/items";
import {
  checkupSaveSchema,
  type CheckupExtract,
  type CheckupItemInput,
} from "@/lib/schemas";
import { cn, todayIso } from "@/lib/utils";

export type CheckupFormRow = {
  id: number;
  name: string;
  value: string;
  unit: string;
  refLow: string;
  refHigh: string;
  judgment: string;
};

let rowIdCounter = 1;

export function emptyRow(preset?: Partial<CheckupFormRow>): CheckupFormRow {
  return {
    id: rowIdCounter++,
    name: "",
    value: "",
    unit: "",
    refLow: "",
    refHigh: "",
    judgment: "",
    ...preset,
  };
}

/** 手動入力時の定番項目プリセット */
const PRESET_CODES = [
  "bmi",
  "waist_cm",
  "sbp",
  "dbp",
  "ldl",
  "hdl",
  "tg",
  "fbs",
  "hba1c",
  "ast",
  "alt",
  "ggtp",
  "cre",
  "egfr",
  "ua",
  "hgb",
];

export function presetRows(): CheckupFormRow[] {
  return PRESET_CODES.flatMap((code) => {
    const def = CHECKUP_ITEMS.find((d) => d.code === code);
    if (!def) return [];
    return [emptyRow({ name: def.name, unit: def.unit ?? "" })];
  });
}

export function rowsFromExtract(extract: CheckupExtract): CheckupFormRow[] {
  return extract.items.map((item) => {
    const def = matchCheckupItem(item.name);
    const ref = item.ref_range ? parseRefRange(item.ref_range) : null;
    return emptyRow({
      name: item.name,
      value: item.value,
      unit: item.unit ?? def?.unit ?? "",
      refLow: ref?.low !== null && ref?.low !== undefined ? String(ref.low) : "",
      refHigh:
        ref?.high !== null && ref?.high !== undefined ? String(ref.high) : "",
      judgment: item.judgment ?? "",
    });
  });
}

const NUMERIC_RE = /^[-+]?\d+(?:\.\d+)?$/;

function buildItem(row: CheckupFormRow): CheckupItemInput {
  const def = matchCheckupItem(row.name);
  const code =
    def?.code ??
    `custom:${normalizeItemName(row.name).toLowerCase().slice(0, 40)}`;
  const trimmedValue = row.value.trim();
  const isNumeric = NUMERIC_RE.test(trimmedValue);
  const parseNullable = (s: string): number | null => {
    const t = s.trim();
    if (t === "" || !NUMERIC_RE.test(t)) return null;
    return Number(t);
  };
  return {
    item_code: code,
    item_name: def?.name ?? row.name.trim(),
    value_num: isNumeric ? Number(trimmedValue) : null,
    value_text: isNumeric ? null : trimmedValue,
    unit: row.unit.trim() || null,
    ref_low: parseNullable(row.refLow),
    ref_high: parseNullable(row.refHigh),
    judgment: row.judgment.trim() || null,
  };
}

function CellInput({
  label,
  value,
  onChange,
  className,
  inputMode,
  list,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  className?: string;
  inputMode?: "decimal" | "text";
  list?: string;
}) {
  return (
    <label className={cn("flex flex-col gap-1", className)}>
      <span className="text-[11px] font-medium text-zinc-500">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode={inputMode}
        list={list}
        className="h-9 w-full rounded-md border border-zinc-300 bg-white px-2 text-sm text-zinc-900 focus:outline-2 focus:outline-offset-1 focus:outline-primary-700"
      />
    </label>
  );
}

export function CheckupForm({
  initialRows,
  initialDate,
  initialFacility,
  source,
}: {
  initialRows: CheckupFormRow[];
  initialDate: string | null;
  initialFacility: string | null;
  source: "manual" | "ai_extract";
}) {
  const router = useRouter();
  const [date, setDate] = useState(
    initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)
      ? initialDate
      : todayIso(),
  );
  const [facility, setFacility] = useState(initialFacility ?? "");
  const [rows, setRows] = useState<CheckupFormRow[]>(
    initialRows.length > 0 ? initialRows : [emptyRow()],
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const updateRow = (id: number, patch: Partial<CheckupFormRow>) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const next = { ...r, ...patch };
        // 項目名がカタログに一致したら単位を自動補完
        if (patch.name !== undefined && next.unit === "") {
          const def = matchCheckupItem(patch.name);
          if (def?.unit) next.unit = def.unit;
        }
        return next;
      }),
    );
  };

  const handleSubmit = async () => {
    setFormError(null);
    const filled = rows.filter(
      (r) => r.name.trim() !== "" && r.value.trim() !== "",
    );
    if (filled.length === 0) {
      setFormError("項目名と値が入力された行が1つ以上必要です。");
      return;
    }
    const items = filled.map(buildItem);
    const payload = {
      checkup_date: date,
      facility: facility.trim() || null,
      source,
      items,
    };
    const parsed = checkupSaveSchema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "入力内容を確認してください。");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/checkup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error ?? "保存に失敗しました。もう一度お試しください。");
      }
      router.push("/records?tab=checkup&saved=1");
      router.refresh();
    } catch (e) {
      setFormError(
        e instanceof Error ? e.message : "保存に失敗しました。もう一度お試しください。",
      );
      setSaving(false);
    }
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void handleSubmit();
      }}
    >
      {formError && <Alert tone="error">{formError}</Alert>}

      <datalist id="checkup-item-names">
        {CHECKUP_ITEMS.map((d) => (
          <option key={d.code} value={d.name} />
        ))}
      </datalist>

      <div className="flex flex-wrap gap-3">
        <Input
          label="受診日"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
          className="w-full max-w-52"
        />
        <Input
          label="実施機関（任意）"
          value={facility}
          onChange={(e) => setFacility(e.target.value)}
          placeholder="例: ○○クリニック"
          className="min-w-60 flex-1"
        />
      </div>

      <div className="flex flex-col gap-3">
        {rows.map((row) => (
          <div
            key={row.id}
            className="rounded-lg border border-zinc-200 bg-white p-3"
          >
            <div className="mb-2 flex items-end gap-2">
              <CellInput
                label="検査項目名"
                value={row.name}
                onChange={(v) => updateRow(row.id, { name: v })}
                className="flex-1"
                list="checkup-item-names"
              />
              <button
                type="button"
                aria-label={`${row.name || "この行"}を削除`}
                onClick={() =>
                  setRows((prev) => prev.filter((r) => r.id !== row.id))
                }
                className="flex h-9 items-center rounded-md px-2.5 text-sm text-zinc-500 hover:bg-zinc-100 hover:text-danger"
              >
                削除
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <CellInput
                label="値（(-)等も可）"
                value={row.value}
                onChange={(v) => updateRow(row.id, { value: v })}
                inputMode="decimal"
              />
              <CellInput
                label="単位"
                value={row.unit}
                onChange={(v) => updateRow(row.id, { unit: v })}
              />
              <CellInput
                label="基準値 下限"
                value={row.refLow}
                onChange={(v) => updateRow(row.id, { refLow: v })}
                inputMode="decimal"
              />
              <CellInput
                label="基準値 上限"
                value={row.refHigh}
                onChange={(v) => updateRow(row.id, { refHigh: v })}
                inputMode="decimal"
              />
              <CellInput
                label="判定（A等）"
                value={row.judgment}
                onChange={(v) => updateRow(row.id, { judgment: v })}
              />
            </div>
          </div>
        ))}
      </div>

      <div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setRows((prev) => [...prev, emptyRow()])}
        >
          行を追加
        </Button>
      </div>

      <p className="text-xs text-zinc-500">
        値が空欄の行は保存されません。同じ受診日の記録は上書きされます。
      </p>

      <div>
        <Button type="submit" loading={saving}>
          {saving ? "保存中…" : "この内容で保存する"}
        </Button>
      </div>
    </form>
  );
}
