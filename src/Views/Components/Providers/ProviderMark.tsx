import { Server } from "lucide-react";

import type { ProviderPreset } from "@/Application/Providers/Interfaces/ProviderPreset";
import { cn } from "@/Views/Lib/Cn/cn";
import { PROVIDER_MARKS } from "@/Views/Models/Providers/Config/ProviderMarksConfig";

export function ProviderMark({ preset, className }: { readonly preset: ProviderPreset; readonly className?: string })
{
  const mark = PROVIDER_MARKS[preset.id];

  return (
    <span aria-hidden="true" className={cn("flex size-8 shrink-0 items-center justify-center rounded-md border bg-muted text-[11px] font-semibold tracking-tight text-foreground/80", className)}>
      {mark === undefined ? <Server className="size-4" /> : mark}
    </span>
  );
}
