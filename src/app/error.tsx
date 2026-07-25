"use client";

import Link from "next/link";
import { Button, buttonClasses } from "@/components/ui/Button";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-zinc-50 p-6 text-center">
      <p className="text-4xl">⚠️</p>
      <h1 className="text-lg font-bold text-zinc-900">
        エラーが発生しました
      </h1>
      <p className="max-w-md text-sm text-zinc-600">
        一時的な問題の可能性があります。再試行しても解決しない場合は、時間をおいてアクセスしてください。
      </p>
      <div className="flex gap-3">
        <Button onClick={reset}>再試行する</Button>
        <Link href="/" className={buttonClasses({ variant: "secondary" })}>
          ホームに戻る
        </Link>
      </div>
    </div>
  );
}
