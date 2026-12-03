import { Frame, Layers } from "lucide-react";
import { useTranslation } from "react-i18next";

import { cn } from "@/Views/Lib/Cn/cn";
import type { InspectorStripSummaryProps } from "@/Views/Models/Editor/PanelStrip/Interfaces/InspectorStripSummaryProps";

export function InspectorStripSummary({ frame, selectedCount }: InspectorStripSummaryProps)
{
  const { t } = useTranslation("editor");

  if (frame === null) {
    return null;
  }

  const width = Math.round(frame.rect.width);
  const height = Math.round(frame.rect.height);
  const solid = frame.background.mode === "solid" ? frame.background.color : null;
  let subject = <Frame aria-label={frame.name} className="size-3.5" />;

  if (selectedCount > 0) {
    subject = (
      <span
        className="flex items-center gap-0.5 rounded-md bg-primary/10 px-1.5 text-[11px] font-medium text-primary tabular-nums"
        title={t("panels.strip.selectedLayers", { count: selectedCount })}
      >
        <Layers aria-hidden="true" className="size-3" />
        {selectedCount}
      </span>
    );
  }

  return (
    <div className="flex w-full flex-col items-center gap-2 text-muted-foreground">
      {subject}
      <span className="flex flex-col items-center text-[10px] leading-tight tabular-nums" title={t("panels.strip.frameSize", { name: frame.name, width, height })}>
        <span>{width}</span>
        <span aria-hidden="true">×</span>
        <span>{height}</span>
      </span>
      <span
        className={cn("size-5 rounded-md border", solid === null && "nosvg-checkerboard")}
        style={solid === null ? undefined : { backgroundColor: solid }}
        title={solid ?? t("panels.strip.transparent")}
      />
    </div>
  );
}
