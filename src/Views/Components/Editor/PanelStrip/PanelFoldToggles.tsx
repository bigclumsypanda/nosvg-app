import { PanelBottom, PanelLeft, PanelRight } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Toggle } from "@/Views/Components/Ui/toggle";
import { cn } from "@/Views/Lib/Cn/cn";
import type { PanelFoldTogglesProps } from "@/Views/Models/Editor/PanelStrip/Interfaces/PanelFoldTogglesProps";

const PANELS = [
  { panel: "layers", icon: PanelLeft },
  { panel: "chat", icon: PanelBottom },
  { panel: "inspector", icon: PanelRight },
] as const;

export function PanelFoldToggles({ folds, disabled = false, onFoldedChange }: PanelFoldTogglesProps)
{
  const { t } = useTranslation("editor");

  return (
    <div aria-label={t("panels.layout")} className="flex shrink-0 items-center gap-0.5" role="group">
      {PANELS.map(({ panel, icon: Icon }) => {
        const label = t(`panels.names.${panel}`);
        const open = !folds[panel];

        return (
          <Toggle
            key={panel}
            aria-label={label}
            className={cn(
              "size-9 p-0 hover:bg-accent hover:text-accent-foreground data-[state=on]:bg-transparent data-[state=on]:hover:bg-accent dark:hover:bg-accent/50 dark:data-[state=on]:hover:bg-accent/50",
              !open && "text-info hover:text-info",
            )}
            data-testid={`panel-fold-${panel}`}
            disabled={disabled}
            pressed={open}
            title={open ? t("panels.fold", { panel: label }) : t("panels.unfold", { panel: label })}
            onPressedChange={(pressed) => onFoldedChange(panel, !pressed)}
          >
            <Icon aria-hidden="true" />
          </Toggle>
        );
      })}
    </div>
  );
}
