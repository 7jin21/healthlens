"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { CameraIcon, FileIcon } from "@/components/icons";
import type { InBodyExtract } from "@/lib/schemas";
import { prepareImageForExtract } from "@/features/extract/prepareImage";
import { InBodyForm } from "./InBodyForm";

type Phase =
  | { name: "choose"; error?: string }
  | { name: "extracting" }
  | { name: "confirm"; draft: InBodyExtract }
  | { name: "manual" };

export function InBodyImportFlow() {
  const [phase, setPhase] = useState<Phase>({ name: "choose" });

  const handleFile = async (file: File) => {
    setPhase({ name: "extracting" });
    try {
      const prepared = await prepareImageForExtract(file);
      const fd = new FormData();
      fd.append("file", prepared, file.name || "inbody.jpg");
      const res = await fetch("/api/extract/inbody", {
        method: "POST",
        body: fd,
      });
      const body = (await res.json().catch(() => null)) as
        | { draft?: InBodyExtract; error?: string }
        | null;
      if (!res.ok || !body?.draft) {
        throw new Error(
          body?.error ??
            "読み取りに失敗しました。再試行するか、手動入力をご利用ください。",
        );
      }
      setPhase({ name: "confirm", draft: body.draft });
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
          AIが結果用紙を読み取っています…
        </p>
        <p className="text-xs text-zinc-500">通常10〜30秒で完了します</p>
      </Card>
    );
  }

  if (phase.name === "confirm") {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone="info">
          AIが読み取った値です。<strong>必ず原本と見比べて</strong>
          、誤りがあれば修正してから保存してください。
          {phase.draft.notes && (
            <span className="mt-1 block text-xs">
              AIからの補足: {phase.draft.notes}
            </span>
          )}
        </Alert>
        <InBodyForm initial={phase.draft} source="ai_extract" />
        <div className="flex gap-3">
          <Button variant="ghost" size="sm" onClick={() => setPhase({ name: "choose" })}>
            別の写真で読み取り直す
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
        <InBodyForm initial={null} source="manual" />
        <div>
          <Button variant="ghost" size="sm" onClick={() => setPhase({ name: "choose" })}>
            写真からの読み取りに戻る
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
          結果用紙の写真から読み取る
        </h2>
        <p className="mb-4 text-sm text-zinc-600">
          InBodyの結果用紙（またはアプリ画面のスクリーンショット）を、全体が明るく写るように撮影してください。AIが値を読み取り、確認画面で修正できます。
        </p>
        <input
          type="file"
          id="inbody-file"
          className="sr-only"
          accept="image/jpeg,image/png,image/webp,image/heic"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = "";
          }}
        />
        <label
          htmlFor="inbody-file"
          className={buttonClasses({ className: "cursor-pointer" })}
        >
          <CameraIcon className="size-5" />
          写真を選択する
        </label>
        <p className="mt-3 text-xs text-zinc-500">
          画像は読み取りにのみ使用され、保存されません。
        </p>
      </Card>
      <Card>
        <h2 className="mb-2 text-sm font-semibold text-zinc-900">手動で入力する</h2>
        <p className="mb-4 text-sm text-zinc-600">
          写真がない場合や、AIを使わずに登録したい場合はこちら。
        </p>
        <Button variant="secondary" onClick={() => setPhase({ name: "manual" })}>
          <FileIcon className="size-5" />
          手動入力フォームを開く
        </Button>
      </Card>
    </div>
  );
}
