import { Eye, EyeOff, Layers, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { Switch } from "@/Views/Components/Ui/switch";
import { cn } from "@/Views/Lib/Cn/cn";
import type { LayerTreeItem } from "@/Views/Models/Editor/Layers/Interfaces/LayerTreeItem";

export type DrawingLayersPanelProps = {
  readonly layers: readonly LayerTreeItem[];
  readonly activeLayerId: string | null;
  readonly pendingLabel: string | null;
  readonly isolation: boolean;
  readonly onIsolationChange: (isolation: boolean) => void;
  readonly onToggleVisibility: (layerId: string, visible: boolean) => void;
  readonly blockedReason: (layerId: string) => string | null;
  readonly onSwitchLayer: (layerId: string) => void;
  readonly onNewLayer: () => void;
};

export function DrawingLayersPanel({ layers, activeLayerId, pendingLabel, isolation, onIsolationChange, onToggleVisibility, onNewLayer, blockedReason, onSwitchLayer }: DrawingLayersPanelProps)
{
  const { t } = useTranslation("editor");

  return (
    <div className="flex min-h-0 flex-col gap-1.5" data-testid="drawing-layers">
      <Button className="h-7 w-full justify-start gap-2 text-xs" type="button" variant="outline" onClick={onNewLayer}>
        <Plus aria-hidden="true" className="size-3.5" />
        {t("drawing.newLayer")}
      </Button>
      <label className="flex items-center gap-2 py-0.5 text-[11px] text-muted-foreground">
        <Switch checked={isolation} onCheckedChange={onIsolationChange} />
        {t("drawing.isolation")}
      </label>
      {pendingLabel !== null && (
        <p className="truncate rounded-md bg-accent px-2 py-1.5 text-xs font-medium text-accent-foreground" data-testid="drawing-pending-layer">
          {pendingLabel}
        </p>
      )}
      <ul className="flex min-h-0 flex-col gap-0.5 overflow-auto">
        {layers.map((layer) => {
          const active = layer.id === activeLayerId;
          const blocked = active ? null : blockedReason(layer.id);

          return (
            <li
              key={layer.id}
              className={cn("flex items-center gap-1 rounded-md pr-1 text-xs", active ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground")}
            >
              <button
                aria-current={active ? "true" : undefined}
                className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-2 py-1 text-left pointer-coarse:py-2.5 outline-none enabled:hover:bg-muted enabled:hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
                disabled={active || blocked !== null}
                title={blocked ?? (active ? layer.name : t("drawing.switchLayer", { name: layer.name }))}
                type="button"
                onClick={() => onSwitchLayer(layer.id)}
              >
                <Layers aria-hidden="true" className="size-3.5 shrink-0 opacity-60" />
                <span className="min-w-0 flex-1 truncate">{layer.name}</span>
              </button>
              <Button
                aria-label={layer.visible ? t("drawing.hideLayer", { name: layer.name }) : t("drawing.showLayer", { name: layer.name })}
                className="size-6 shrink-0 px-0"
                title={layer.visible ? t("drawing.hideLayer", { name: layer.name }) : t("drawing.showLayer", { name: layer.name })}
                type="button"
                variant="ghost"
                onClick={() => onToggleVisibility(layer.id, layer.visible)}
              >
                {layer.visible ? <Eye aria-hidden="true" className="size-3.5" /> : <EyeOff aria-hidden="true" className="size-3.5" />}
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
