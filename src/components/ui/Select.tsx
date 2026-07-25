"use client";

import { useId, type ReactNode, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  error?: string | null;
  children: ReactNode;
};

export function Select({
  label,
  error,
  className,
  id: idProp,
  children,
  ...rest
}: SelectProps) {
  const autoId = useId();
  const id = idProp ?? autoId;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-zinc-700">
        {label}
      </label>
      <select
        id={id}
        className={cn(
          "h-11 w-full rounded-lg border bg-white px-3 text-base text-zinc-900",
          "focus:outline-2 focus:outline-offset-1 focus:outline-primary-700",
          error ? "border-danger" : "border-zinc-300",
        )}
        {...rest}
      >
        {children}
      </select>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
