"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { CameraIcon, FileIcon } from "@/components/icons";
import type { CheckupExtract } from "@/lib/schemas";
import { prepareImageForExtract } from "@/features/extract/prepareImage";
import {
  CheckupForm,
  presetRows,
  rowsFromExtract,
  type CheckupFormRow,
} from "./CheckupForm";

type Phase =
  | { name: "choose"; error?: string }
  | { name: "extracting" }
  | {
      name: "confirm";
      rows: CheckupFormRow[];
      date: string | null;
      facility: string | null;
      note: string | null;
    }
  | { name: "manual" };

export function CheckupImportFlow() {
  const [phase, setPhase] = useState<Phase>({ name: "choose" });

  const handleFile = async (file: File) => {
    setPhase({ name: "extracting" });
    try {
      const prepared = await prepareImageForExtract(file);
      const fd = new FormData();
      fd.append("file", prepared, file.name || "checkup.jpg");
      const res = await fetch("/api/extract/checkup", {
        method: "POST",
        body: fd,
      });
      const body = (await res.json().catch(() => null)) as
        | { draft?: CheckupExtract; error?: string }
        | null;
      if (!res.ok || !body?.draft) {
        throw new Error(
          body?.error ??
            "読み取りに失敗しました。再試行するか、手動入力をご利用ください。",
        );
      }
      const rows = rowsFromExtract(body.draft);
      if (rows.length === 0) {
        throw new Error(
          "検査項目を読み取れませんでした。結果表全体が写るように撮影し直すか、手動入力をご利用ください。",
        );
      }
      setPhase({
        name: "confirm",
        rows,
        date: body.draft.checkup_date,
        facility: body.draft.facility,
        note: body.draft.notes,
      });
    } catch (e) {
      setPhase({
        name: "choose",
        error:
          e instanceof Error
            ? e.message
            : "読み取りに失敗しました。再試行するか、手動入力をご利用ください。",
      });
    }
  };

  if (phase.name === "extracting") {
    return (
      <Card className="flex flex-col items-center gap-3 py-10 text-center">
        <Spinner className="size-6 text-primary-700" />
        <p className="text-sm font-medium text-zinc-900">
          AIが結果表を読み取っています…
        </p>
        <p className="text-xs text-zinc-500">
          項目数が多い場合は1分ほどかかることがあります
        </p>
      </Card>
    );
  }

  if (phase.name === "confirm") {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone="info">
          AIが読み取った {phase.rows.length} 項目です。
          <strong>必ず原本と見比べて</strong>
          、誤りがあれば修正してから保存してください。
          {phase.note && (
            <span className="mt-1 block text-xs">AIからの補足: {phase.note}</span>
          )}
        </Alert>
        <CheckupForm
          initialRows={phase.rows}
          initialDate={phase.date}
          initialFacility={phase.facility}
          source="ai_extract"
        />
        <div className="flex gap-3">
          <Button variant="ghost" size="sm" onClick={() => setPhase({ name: "choose" })}>
            別のファイルで読み取り直す
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setPhase({ name: "manual" })}>
            破棄して手動で入力する
          </Button>
        </div>
      </div>
    );
  }

  if (phase.name === "manual") {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-zinc-600">
          定番の検査項目をあらかじめ並べています。結果表を見ながら値を入力してください（不要な行は削除できます）。
        </p>
        <CheckupForm
          initialRows={presetRows()}
          initialDate={null}
          initialFacility={null}
          source="manual"
        />
        <div>
          <Button variant="ghost" size="sm" onClick={() => setPhase({ name: "choose" })}>
            ファイルからの読み取りに戻る
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {phase.error && <Alert tone="error">{phase.error}</Alert>}
      <Card>
        <h2 className="mb-2 text-sm font-semibold text-zinc-900">
          結果表のPDF・写真から読み取る
        </h2>
        <p className="mb-4 text-sm text-zinc-600">
          健康診断・人間ドックの結果表（PDFまたは写真）を選択してください。AIが検査項目を読み取り、確認画面で修正できます。
        </p>
        <input
          type="file"
          id="checkup-file"
          className="sr-only"
          accept="application/pdf,image/jpeg,image/png,image/webp,image/heic"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = "";
          }}
        />
        <label
          htmlFor="checkup-file"
          className={buttonClasses({ className: "cursor-pointer" })}
        >
          <CameraIcon className="size-5" />
          PDF・写真を選択する
        </label>
        <p className="mt-3 text-xs text-zinc-500">
          ファイルは読み取りにのみ使用され、保存されません。
        </p>
      </Card>
      <Card>
        <h2 className="mb-2 text-sm font-semibold text-zinc-900">手動で入力する</h2>
        <p className="mb-4 text-sm text-zinc-600">
          ファイルがない場合や、AIを使わずに登録したい場合はこちら。
        </p>
        <Button variant="secondary" onClick={() => setPhase({ name: "manual" })}>
          <FileIcon className="size-5" />
          手動入力フォームを開く
        </Button>
      </Card>
    </div>
  );
}
