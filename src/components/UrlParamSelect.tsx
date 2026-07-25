"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * 選択値をURLクエリに反映するセレクト。
 * 検索条件・表示切替をURLに持たせ、リロード・共有しても状態が残るようにする。
 */
export function UrlParamSelect({
  param,
  options,
  value,
  ariaLabel,
}: {
  param: string;
  options: Array<{ value: string; label: string }>;
  value: string;
  ariaLabel: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => {
        const next = new URLSearchParams(searchParams.toString());
        next.set(param, e.target.value);
        next.delete("saved");
        router.push(`${pathname}?${next.toString()}`, { scroll: false });
      }}
      className="h-9 rounded-lg border border-zinc-300 bg-white px-2.5 text-sm text-zinc-900 focus:outline-2 focus:outline-offset-1 focus:outline-primary-700"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
