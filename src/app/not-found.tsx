import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-zinc-50 p-6 text-center">
      <p className="text-4xl font-bold text-zinc-300">404</p>
      <h1 className="text-lg font-bold text-zinc-900">
        ページが見つかりません
      </h1>
      <p className="max-w-md text-sm text-zinc-600">
        URLが変更されたか、削除された可能性があります。
      </p>
      <Link href="/" className={buttonClasses()}>
        ホームに戻る
      </Link>
    </div>
  );
}
