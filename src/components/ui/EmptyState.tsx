import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center",
        className,
      )}
    >
      {icon && <div className="text-zinc-400">{icon}</div>}
      <p className="text-base font-semibold text-zinc-900">{title}</p>
      <p className="max-w-md text-sm text-zinc-600">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
