"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { SparklesIcon } from "@/components/icons";

const NOTE_MAX = 500;

export function GenerateReportButton({
  remaining,
  hasData,
}: {
  remaining: number;
  hasData: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const disabled = remaining <= 0 || !hasData;

  const handleClick = async () => {
    setError(null);
    setLoading(true);
    try {
      const trimmed = note.trim();
      const res = await fetch("/api/reports", {
        method: "POST",
        ...(trimmed
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ note: trimmed }),
            }
          : {}),
      });
      const body = (await res.json().catch(() => null)) as
        | { id?: string; error?: string }
        | null;
      if (!res.ok || !body?.id) {
        throw new Error(
          body?.error ??
            "レポートの生成に失敗しました。時間をおいて再試行してください。",
        );
      }
      router.push(`/analysis/${body.id}`);
      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "レポートの生成に失敗しました。時間をおいて再試行してください。",
      );
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {error && <Alert tone="error">{error}</Alert>}
      {hasData && (
        <Textarea
          label="AIに伝えたいこと（任意）"
          hint="生活の変化や気になることを書くと、分析に反映されます"
          placeholder="例: 先月からジム週2で筋トレを開始。今月は禁酒中。"
          maxLength={NOTE_MAX}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={loading || disabled}
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={handleClick} loading={loading} disabled={disabled}>
          {!loading && <SparklesIcon className="size-5" />}
          {loading ? "分析中…" : "AIヘルスチェックを実行"}
        </Button>
        <span className="text-xs text-zinc-500">残り {remaining} 回 / 日</span>
      </div>
      {loading && (
        <p className="text-sm text-zinc-600">
          全データを横断分析しています。1〜3分かかることがあります。このページを開いたままお待ちください。
        </p>
      )}
      {!hasData && (
        <p className="text-sm text-zinc-600">
          分析にはデータが必要です。まず「取り込み」からヘルスケア・InBody・健診のいずれかを登録してください。
        </p>
      )}
    </div>
  );
}
