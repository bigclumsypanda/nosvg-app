import { cn } from "@/Views/Lib/Cn/cn";
import type { SettingRowProps } from "@/Views/Models/App/Interfaces/SettingRowProps";

export function SettingRow({ label, labelId, description, children, extra, muted = false, testId }: SettingRowProps)
{
  return (
    <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-10 gap-y-3 border-t py-4 first:border-t-0 first:pt-1 last:pb-0" data-testid={testId}>
      <div className={cn("flex min-w-64 max-w-2xl flex-1 flex-col gap-1", muted && "opacity-60")}>
        <span className="text-sm font-medium" id={labelId}>{label}</span>
        {description !== undefined && <p className="text-sm text-muted-foreground">{description}</p>}
        {extra}
      </div>
      {children !== undefined && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}
