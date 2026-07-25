"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { inbodySaveSchema, type InBodyExtract } from "@/lib/schemas";
import { todayIso } from "@/lib/utils";

type NumericField =
  | "weight_kg"
  | "skeletal_muscle_kg"
  | "body_fat_kg"
  | "body_fat_pct"
  | "bmi"
  | "visceral_fat_level"
  | "bmr_kcal"
  | "inbody_score";

const FIELDS: Array<{ key: NumericField; label: string; suffix: string }> = [
  { key: "weight_kg", label: "体重", suffix: "kg" },
  { key: "skeletal_muscle_kg", label: "骨格筋量（SMM）", suffix: "kg" },
  { key: "body_fat_kg", label: "体脂肪量", suffix: "kg" },
  { key: "body_fat_pct", label: "体脂肪率", suffix: "%" },
  { key: "bmi", label: "BMI", suffix: "" },
  { key: "visceral_fat_level", label: "内臓脂肪レベル", suffix: "" },
  { key: "bmr_kcal", label: "基礎代謝量", suffix: "kcal" },
  { key: "inbody_score", label: "InBody点数", suffix: "点" },
];

function numToStr(v: number | null | undefined): string {
  return v === null || v === undefined ? "" : String(v);
}

export function InBodyForm({
  initial,
  source,
}: {
  initial: InBodyExtract | null;
  source: "manual" | "ai_extract";
}) {
  const router = useRouter();
  const [date, setDate] = useState(
    initial?.measured_on && /^\d{4}-\d{2}-\d{2}$/.test(initial.measured_on)
      ? initial.measured_on
      : todayIso(),
  );
  const [values, setValues] = useState<Record<NumericField, string>>(() => {
    const init = {} as Record<NumericField, string>;
    for (const f of FIELDS) init[f.key] = numToStr(initial?.[f.key]);
    return init;
  });
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const parseField = (s: string): number | null => {
    const t = s.trim();
    if (t === "") return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : NaN;
  };

  const handleSubmit = async () => {
    setFormError(null);
    setFieldErrors({});

    const payload: Record<string, unknown> = { measured_on: date, source };
    for (const f of FIELDS) {
      const n = parseField(values[f.key]);
      if (Number.isNaN(n)) {
        setFieldErrors({ [f.key]: "数値で入力してください" });
        return;
      }
      payload[f.key] = n;
    }

    const parsed = inbodySaveSchema.safeParse(payload);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const path = issue.path[0];
      if (typeof path === "string" && FIELDS.some((f) => f.key === path)) {
        setFieldErrors({ [path]: issue.message });
      } else {
        setFormError(issue.message);
      }
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/inbody", {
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
      router.push("/records?tab=inbody&saved=1");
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
      <Input
        label="測定日"
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        required
        className="max-w-52"
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {FIELDS.map((f) => (
          <Input
            key={f.key}
            label={f.label}
            inputMode="decimal"
            placeholder="—"
            suffix={f.suffix}
            value={values[f.key]}
            error={fieldErrors[f.key]}
            onChange={(e) =>
              setValues((prev) => ({ ...prev, [f.key]: e.target.value }))
            }
          />
        ))}
      </div>
      <p className="text-xs text-zinc-500">
        読み取れなかった項目は空欄のままで構いません。同じ測定日の記録は上書きされます。
      </p>
      <div>
        <Button type="submit" loading={saving}>
          {saving ? "保存中…" : "この内容で保存する"}
        </Button>
      </div>
    </form>
  );
}
