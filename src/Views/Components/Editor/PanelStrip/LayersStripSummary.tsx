import { Frame } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/Views/Components/Ui/tooltip";
import { cn } from "@/Views/Lib/Cn/cn";
import { FrameMonogram } from "@/Views/Models/Editor/PanelStrip/FrameMonogram";
import type { LayersStripSummaryProps } from "@/Views/Models/Editor/PanelStrip/Interfaces/LayersStripSummaryProps";

export function LayersStripSummary({ frames, activeFrameId, selectedCount, onSelectFrame }: LayersStripSummaryProps)
{
  const { t } = useTranslation("editor");

  return (
    <TooltipProvider>
      <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-1.5">
        <span className="flex items-center gap-0.5 rounded-md bg-muted px-1.5 text-[11px] text-muted-foreground tabular-nums" title={t("panels.strip.frames", { count: frames.length })}>
          <Frame aria-hidden="true" className="size-3" />
          {frames.length}
        </span>
        {selectedCount > 0 && (
          <span className="rounded-md bg-primary/10 px-1.5 text-[11px] font-medium text-primary tabular-nums" title={t("panels.strip.selectedLayers", { count: selectedCount })}>
            {selectedCount}
          </span>
        )}
        <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-1 overflow-y-auto [scrollbar-width:none]">
          {frames.map((frame) => {
            const active = frame.id === activeFrameId;

            return (
              <Tooltip key={frame.id}>
                <TooltipTrigger asChild>
                  <button
                    aria-current={active ? "true" : undefined}
                    aria-label={frame.name}
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-md text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                      active && "bg-accent text-foreground ring-1 ring-border",
                    )}
                    type="button"
                    onClick={() => onSelectFrame(frame.id)}
                  >
                    {FrameMonogram.of(frame.name)}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right" sideOffset={6}>
                  {frame.name}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </div>
    </TooltipProvider>
  );
}
