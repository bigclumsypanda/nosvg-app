import { cn } from "@/Views/Lib/Cn/cn";
import type { PanelStripProps } from "@/Views/Models/Editor/PanelStrip/Interfaces/PanelStripProps";

const EDGE_CLASSES = {
  left: "flex-col border-r py-2",
  right: "flex-col border-l py-2",
  bottom: "flex-row border-t px-2.5",
} as const;

export function PanelStrip({ edge, label, children, className }: PanelStripProps)
{
  return (
    <section
      aria-label={label}
      className={cn("flex min-h-0 min-w-0 items-center gap-2 bg-background animate-in fade-in-0 duration-200", EDGE_CLASSES[edge], className)}
      data-panel-strip={edge}
    >
      {children}
    </section>
  );
}
