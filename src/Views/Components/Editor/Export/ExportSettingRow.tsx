import type { ReactNode } from "react";

export function ExportSettingRow({ label, htmlFor, children }: { readonly label: string; readonly htmlFor?: string; readonly children: ReactNode })
{
  return (
    <div className="grid min-h-9 grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-3">
      <label className="text-sm text-muted-foreground" htmlFor={htmlFor}>
        {label}
      </label>
      <div className="flex min-w-0 items-center gap-2">{children}</div>
    </div>
  );
}
