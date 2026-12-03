import { DiamondMinus, DiamondPlus, Link2, Minus, Spline, Unlink } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { PathNodeType } from "@/Domain/Editing/Types/PathNodeType";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";
import { TooltipProvider } from "@/Views/Components/Ui/tooltip";
import type { DrawingNodeCommands } from "@/Views/Models/Editor/Drawing/Interfaces/DrawingNodeCommands";

import { DrawingActionButton } from "./DrawingActionButton";
import { DrawingActionDivider } from "./DrawingActionDivider";
import { DrawingActionRow } from "./DrawingActionRow";

export type DrawingNodeActionsProps = {
  readonly nodes: DrawingNodeCommands;
  readonly nodeType: PathNodeType | null;
  readonly count: number;
};

const NODE_TYPES: readonly PathNodeType[] = ["cusp", "smooth", "symmetric"];

export function DrawingNodeActions({ nodes, nodeType, count }: DrawingNodeActionsProps)
{
  const { t } = useTranslation("editor");
  const none = count === 0;

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex flex-col gap-1.5" data-testid="drawing-node-actions">
        <DrawingActionRow label={t("drawing.rowNodes")}>
          <DrawingActionButton disabled={none} icon={DiamondPlus} label={t("drawing.insertNode")} onClick={nodes.insert} />
          <DrawingActionButton disabled={none} icon={DiamondMinus} label={t("drawing.deleteNode")} shortcut="Del" onClick={nodes.remove} />
          <DrawingActionDivider />
          <DrawingActionButton disabled={none} icon={Unlink} label={t("drawing.breakNode")} onClick={nodes.breakApart} />
          <DrawingActionButton disabled={count !== 2} icon={Link2} label={t("drawing.joinNodes")} onClick={nodes.join} />
          <DrawingActionDivider />
          <DrawingActionButton disabled={count < 2} icon={Minus} label={t("drawing.segmentsToLines")} onClick={nodes.toLines} />
          <DrawingActionButton disabled={count < 2} icon={Spline} label={t("drawing.segmentsToCurves")} onClick={nodes.toCurves} />
        </DrawingActionRow>
        <DrawingActionRow label={t("drawing.nodeTypeLabel")}>
          <ToggleGroup
            aria-label={t("drawing.nodeTypeLabel")}
            className="grid w-full grid-cols-3"
            disabled={none}
            size="sm"
            type="single"
            value={nodeType ?? ""}
            variant="outline"
            onValueChange={(value) => {
              const type = NODE_TYPES.find((candidate) => candidate === value);

              if (type !== undefined) {
                nodes.setType(type);
              }
            }}
          >
            {NODE_TYPES.map((type) => (
              <ToggleGroupItem key={type} className="h-7 text-[11px]" value={type}>
                {t(`drawing.nodeType.${type}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </DrawingActionRow>
        {none && <p className="text-[11px] text-muted-foreground">{t("drawing.nodeHint")}</p>}
      </div>
    </TooltipProvider>
  );
}
