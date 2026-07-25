import Link from "next/link";

export function StatCard({
  label,
  value,
  unit,
  sub,
  href,
}: {
  label: string;
  value: string;
  unit?: string;
  sub?: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-xl border border-zinc-200 bg-white p-4 transition-colors hover:border-zinc-300 hover:bg-zinc-50"
    >
      <p className="text-xs font-medium text-zinc-500">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold text-zinc-900">
        {value}
        {unit && (
          <span className="ml-1 text-sm font-normal text-zinc-500">{unit}</span>
        )}
      </p>
      {sub && <p className="mt-1 text-xs text-zinc-500">{sub}</p>}
    </Link>
  );
}
