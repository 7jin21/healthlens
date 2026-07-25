"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { profileSchema } from "@/lib/schemas";
import type { Profile } from "@/types/db";

export function ProfileForm({ initial }: { initial: Profile | null }) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initial?.display_name ?? "");
  const [birthYear, setBirthYear] = useState(
    initial?.birth_year !== null && initial?.birth_year !== undefined
      ? String(initial.birth_year)
      : "",
  );
  const [sex, setSex] = useState(initial?.sex ?? "");
  const [heightCm, setHeightCm] = useState(
    initial?.height_cm !== null && initial?.height_cm !== undefined
      ? String(initial.height_cm)
      : "",
  );
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    setMessage(null);
    setError(null);

    const parseNum = (s: string): number | null => {
      const t = s.trim();
      if (t === "") return null;
      const n = Number(t);
      return Number.isFinite(n) ? n : NaN;
    };
    const birthYearNum = parseNum(birthYear);
    const heightNum = parseNum(heightCm);
    if (Number.isNaN(birthYearNum) || Number.isNaN(heightNum)) {
      setError("生まれ年と身長は数値で入力してください。");
      return;
    }

    const payload = {
      display_name: displayName.trim() || null,
      birth_year: birthYearNum,
      sex: sex === "" ? null : (sex as "male" | "female" | "other"),
      height_cm: heightNum,
    };
    const parsed = profileSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "入力内容を確認してください。");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error ?? "保存に失敗しました。");
      }
      setMessage("保存しました。次回のAI分析から反映されます。");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました。");
    } finally {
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
      {message && <Alert tone="success">{message}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="表示名（任意）"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="例: じん"
        />
        <Input
          label="生まれ年（任意）"
          inputMode="numeric"
          value={birthYear}
          onChange={(e) => setBirthYear(e.target.value)}
          placeholder="例: 1990"
        />
        <Select
          label="性別（任意）"
          value={sex}
          onChange={(e) => setSex(e.target.value)}
        >
          <option value="">未設定</option>
          <option value="male">男性</option>
          <option value="female">女性</option>
          <option value="other">その他</option>
        </Select>
        <Input
          label="身長（任意）"
          inputMode="decimal"
          suffix="cm"
          value={heightCm}
          onChange={(e) => setHeightCm(e.target.value)}
          placeholder="例: 170"
        />
      </div>
      <p className="text-xs text-zinc-500">
        年齢・性別・身長は、BMI/FFMIの計算と検査値の基準範囲判定に使われます。
      </p>
      <div>
        <Button type="submit" loading={saving}>
          {saving ? "保存中…" : "保存する"}
        </Button>
      </div>
    </form>
  );
}
