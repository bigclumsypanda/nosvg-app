import type { ReactNode } from "react";

export function PrefixedField({ prefix, children }: { readonly prefix: string; readonly children: ReactNode })
{
  return (
    <div className="flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-md border border-input bg-background pr-1 pl-2 shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
      <span aria-hidden="true" className="shrink-0 text-[11px] font-medium text-muted-foreground">
        {prefix}
      </span>
      {children}
    </div>
  );
}
