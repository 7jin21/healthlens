"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  ChartIcon,
  GearIcon,
  HomeIcon,
  PulseIcon,
  SparklesIcon,
  UploadIcon,
} from "@/components/icons";

const NAV_ITEMS = [
  { href: "/", label: "ホーム", icon: HomeIcon },
  { href: "/records", label: "記録", icon: ChartIcon },
  { href: "/import", label: "取り込み", icon: UploadIcon },
  { href: "/analysis", label: "AI分析", icon: SparklesIcon },
  { href: "/settings", label: "設定", icon: GearIcon },
] as const;

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function AppNav() {
  const pathname = usePathname();

  return (
    <>
      {/* デスクトップ: サイドバー */}
      <nav
        aria-label="メインナビゲーション"
        className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-zinc-200 bg-white p-4 md:flex"
      >
        <Link href="/" className="mb-6 flex items-center gap-2.5 px-2 py-1">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary-700 text-white">
            <PulseIcon className="size-5" />
          </span>
          <span className="text-base font-bold text-zinc-900">HealthLens</span>
        </Link>
        <div className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary-50 text-primary-800"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
                )}
              >
                <Icon className="size-5" />
                {label}
              </Link>
            );
          })}
        </div>
        <p className="mt-auto px-2 text-[11px] leading-relaxed text-zinc-400">
          本アプリは医療機器ではありません。表示される情報は参考情報です。
        </p>
      </nav>

      {/* モバイル: ボトムバー */}
      <nav
        aria-label="メインナビゲーション"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium",
                  active ? "text-primary-700" : "text-zinc-500",
                )}
              >
                <Icon className="size-6" />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
