import type { ReactNode } from "react";

import { cn } from "@/Views/Lib/Cn/cn";

export function SegmentButton({ pressed, onClick, children }: { readonly pressed: boolean; readonly onClick: () => void; readonly children: ReactNode })
{
  return (
    <button
      aria-pressed={pressed}
      className={cn(
        "min-w-0 truncate rounded-[5px] px-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        pressed ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
      )}
      type="button"
      onClick={onClick}
    >
      {children}
    </button>
  );
}
