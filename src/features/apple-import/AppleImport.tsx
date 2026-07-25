"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { METRICS } from "@/lib/health/metrics";
import type { DailyMetricRow } from "@/lib/health/apple";
import { formatDateShort, formatNumber } from "@/lib/utils";
import type { AppleWorkerResponse } from "./worker";

type MetricSummary = {
  metric: string;
  label: string;
  days: number;
  from: string;
  to: string;
};

type Phase =
  | { name: "idle" }
  | { name: "parsing"; pct: number; recordCount: number }
  | {
      name: "review";
      rows: DailyMetricRow[];
      recordCount: number;
      skippedCount: number;
    }
  | { name: "uploading"; done: number; total: number }
  | { name: "complete"; saved: number; summary: MetricSummary[] }
  | { name: "error"; message: string };

const BATCH_SIZE = 1000;

function summarize(rows: DailyMetricRow[]): MetricSummary[] {
  const byMetric = new Map<string, { days: number; from: string; to: string }>();
  for (const row of rows) {
    const cur = byMetric.get(row.metric);
    if (!cur) {
      byMetric.set(row.metric, { days: 1, from: row.date, to: row.date });
    } else {
      cur.days += 1;
      if (row.date < cur.from) cur.from = row.date;
      if (row.date > cur.to) cur.to = row.date;
    }
  }
  return [...byMetric.entries()]
    .map(([metric, s]) => ({
      metric,
      label:
        metric in METRICS ? METRICS[metric as keyof typeof METRICS].label : metric,
      ...s,
    }))
    .sort((a, b) => b.days - a.days);
}

export function AppleImport() {
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    return () => workerRef.current?.terminate();
  }, []);

  const handleFile = (file: File) => {
    setPhase({ name: "parsing", pct: 0, recordCount: 0 });
    const worker = new Worker(new URL("./worker.ts", import.meta.url));
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent<AppleWorkerResponse>) => {
      const msg = event.data;
      if (msg.type === "progress") {
        setPhase({
          name: "parsing",
          pct: Math.min(99, Math.round((msg.bytesRead / msg.totalBytes) * 100)),
          recordCount: msg.recordCount,
        });
      } else if (msg.type === "done") {
        worker.terminate();
        workerRef.current = null;
        setPhase({
          name: "review",
          rows: msg.rows,
          recordCount: msg.recordCount,
          skippedCount: msg.skippedCount,
        });
      } else {
        worker.terminate();
        workerRef.current = null;
        setPhase({ name: "error", message: msg.message });
      }
    };
    worker.onerror = () => {
      worker.terminate();
      workerRef.current = null;
      setPhase({
        name: "error",
        message: "解析中にエラーが発生しました。もう一度お試しください。",
      });
    };
    worker.postMessage({ file });
  };

  const handleSave = async (rows: DailyMetricRow[]) => {
    const total = Math.ceil(rows.length / BATCH_SIZE);
    setPhase({ name: "uploading", done: 0, total });
    try {
      for (let i = 0; i < total; i++) {
        const batch = rows.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE);
        const res = await fetch("/api/metrics/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rows: batch }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(
            body?.error ?? "保存に失敗しました。もう一度お試しください。",
          );
        }
        setPhase({ name: "uploading", done: i + 1, total });
      }
      setPhase({
        name: "complete",
        saved: rows.length,
        summary: summarize(rows),
      });
    } catch (e) {
      setPhase({
        name: "error",
        message:
          e instanceof Error
            ? e.message
            : "保存に失敗しました。もう一度お試しください。",
      });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {phase.name === "idle" && (
        <>
          <Card>
            <h2 className="mb-3 text-sm font-semibold text-zinc-900">
              iPhoneからの書き出し手順
            </h2>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-zinc-700">
              <li>iPhoneで「ヘルスケア」アプリを開く</li>
              <li>右上のプロフィールアイコンをタップ</li>
              <li>いちばん下の「すべてのヘルスケアデータを書き出す」をタップ</li>
              <li>作成された zip を AirDrop・クラウド等でこのPCに送る</li>
              <li>下のボタンからその zip を選択する</li>
            </ol>
            <p className="mt-3 text-xs text-zinc-500">
              ファイルはブラウザ内だけで解析され、日次の集計値のみが保存されます。生データはサーバーに送信されません。
            </p>
          </Card>
          <div>
            <input
              type="file"
              id="apple-health-file"
              className="sr-only"
              accept=".zip,.xml,application/zip,application/x-zip-compressed,text/xml"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
                e.target.value = "";
              }}
            />
            <label
              htmlFor="apple-health-file"
              className={buttonClasses({ className: "cursor-pointer" })}
            >
              書き出しファイルを選択（.zip / .xml）
            </label>
          </div>
        </>
      )}

      {phase.name === "parsing" && (
        <Card>
          <p className="mb-3 text-sm font-medium text-zinc-900">
            解析中… {phase.pct}%
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full rounded-full bg-primary-600 transition-all"
              style={{ width: `${phase.pct}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-zinc-500">
            {formatNumber(phase.recordCount)} 件のレコードを処理しました。大きなファイルは数十秒かかることがあります。
          </p>
        </Card>
      )}

      {phase.name === "review" && (
        <>
          <Alert tone="success">
            解析が完了しました。{formatNumber(phase.recordCount)}{" "}
            件のレコードから {formatNumber(phase.rows.length)}{" "}
            日分の日次データを作成しました。内容を確認して保存してください。
          </Alert>
          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-105 text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-left text-xs text-zinc-500">
                  <th className="px-4 py-2.5 font-medium">メトリクス</th>
                  <th className="px-4 py-2.5 text-right font-medium">日数</th>
                  <th className="px-4 py-2.5 text-right font-medium">期間</th>
                </tr>
              </thead>
              <tbody>
                {summarize(phase.rows).map((s) => (
                  <tr key={s.metric} className="border-b border-zinc-100 last:border-0">
                    <td className="px-4 py-2.5 text-zinc-900">{s.label}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-zinc-700">
                      {formatNumber(s.days)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-zinc-700">
                      {formatDateShort(s.from)}〜{formatDateShort(s.to)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <div className="flex gap-3">
            <Button onClick={() => handleSave(phase.rows)}>
              この内容で保存する
            </Button>
            <Button variant="secondary" onClick={() => setPhase({ name: "idle" })}>
              やり直す
            </Button>
          </div>
          <p className="text-xs text-zinc-500">
            同じ日付のデータは新しい値で上書きされます。再取込しても重複しません。
          </p>
        </>
      )}

      {phase.name === "uploading" && (
        <Card>
          <p className="mb-3 text-sm font-medium text-zinc-900">
            保存中… {phase.done}/{phase.total}
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full rounded-full bg-primary-600 transition-all"
              style={{ width: `${Math.round((phase.done / phase.total) * 100)}%` }}
            />
          </div>
        </Card>
      )}

      {phase.name === "complete" && (
        <>
          <Alert tone="success">
            {formatNumber(phase.saved)} 日分のデータを保存しました。
          </Alert>
          <div className="flex gap-3">
            <Link href="/" className={buttonClasses()}>
              ダッシュボードを見る
            </Link>
            <Link
              href="/analysis"
              className={buttonClasses({ variant: "secondary" })}
            >
              AI分析を実行する
            </Link>
          </div>
        </>
      )}

      {phase.name === "error" && (
        <>
          <Alert tone="error">{phase.message}</Alert>
          <div>
            <Button variant="secondary" onClick={() => setPhase({ name: "idle" })}>
              最初からやり直す
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
