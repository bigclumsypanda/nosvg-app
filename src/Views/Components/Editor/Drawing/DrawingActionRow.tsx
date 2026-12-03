import type { ReactNode } from "react";

export type DrawingActionRowProps = {
  readonly label: string;
  readonly children: ReactNode;
};

export function DrawingActionRow({ label, children }: DrawingActionRowProps)
{
  return (
    <div className="flex items-center gap-2" role="toolbar" aria-label={label}>
      <span className="w-[4.5rem] shrink-0 truncate text-[11px] text-muted-foreground">{label}</span>
      <div className="flex min-w-0 flex-1 items-center gap-1">{children}</div>
    </div>
  );
}
