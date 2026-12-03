import type { ReactNode } from "react";

import { cn } from "@/Views/Lib/Cn/cn";

interface SettingsListRowProps
{
  readonly title: ReactNode;
  readonly subtitle?: ReactNode;
  readonly meta?: ReactNode;
  readonly actions: ReactNode;
  readonly children?: ReactNode;
  readonly muted?: boolean;
  readonly testId?: string;
}

export function SettingsListRow({ title, subtitle, meta, actions, children, muted = false, testId }: SettingsListRowProps)
{
  return (
    <li className="group/row flex min-w-0 flex-col gap-2 border-t py-3.5 first:border-t-0 first:pt-1" data-testid={testId}>
      <div className="flex min-w-0 items-start gap-3">
        <div className={cn("flex min-w-0 flex-1 flex-col gap-0.5", muted && "opacity-60")}>
          <div className="flex min-w-0 items-center gap-2 text-sm font-medium">{title}</div>
          {subtitle !== undefined && <div className="line-clamp-2 text-sm text-muted-foreground">{subtitle}</div>}
          {meta !== undefined && <div className="text-xs text-muted-foreground">{meta}</div>}
        </div>
        <div className="flex shrink-0 items-center gap-1">{actions}</div>
      </div>
      {children}
    </li>
  );
}
