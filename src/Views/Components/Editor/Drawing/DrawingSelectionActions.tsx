import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDownToLine,
  ArrowUpToLine,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Combine,
  Copy,
  CopyPlus,
  FlipHorizontal2,
  FlipVertical2,
  Group,
  Scissors,
  Split,
  SquaresExclude,
  SquaresIntersect,
  SquareSplitHorizontal,
  SquaresSubtract,
  SquaresUnite,
  Trash2,
  Ungroup,
  Wand2,
  Waypoints,
} from "lucide-react";
import { useTranslation } from "react-i18next";

import { TooltipProvider } from "@/Views/Components/Ui/tooltip";
import type { DrawingCommands } from "@/Views/Models/Editor/Drawing/Interfaces/DrawingCommands";

import { DrawingActionButton } from "./DrawingActionButton";
import { DrawingActionDivider } from "./DrawingActionDivider";
import { DrawingActionRow } from "./DrawingActionRow";

export type DrawingSelectionActionsProps = {
  readonly commands: DrawingCommands;
  readonly count: number;
};

export function DrawingSelectionActions({ commands, count }: DrawingSelectionActionsProps)
{
  const { t } = useTranslation("editor");
  const none = count === 0;
  const single = count < 2;

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex flex-col gap-1.5" data-testid="drawing-selection-actions">
        <DrawingActionRow label={t("drawing.rowEdit")}>
          <DrawingActionButton disabled={none} icon={Copy} label={t("drawing.copy")} shortcut="Ctrl+C" onClick={commands.copy} />
          <DrawingActionButton disabled={none} icon={Scissors} label={t("drawing.cut")} shortcut="Ctrl+X" onClick={commands.cut} />
          <DrawingActionButton disabled={!commands.canPaste()} icon={ClipboardPaste} label={t("drawing.paste")} shortcut="Ctrl+V" onClick={commands.paste} />
          <DrawingActionButton disabled={none} icon={CopyPlus} label={t("drawing.duplicate")} shortcut="Ctrl+D" onClick={commands.duplicate} />
          <DrawingActionDivider />
          <DrawingActionButton disabled={none} destructive icon={Trash2} label={t("drawing.delete")} shortcut="Del" onClick={commands.remove} />
        </DrawingActionRow>
        <DrawingActionRow label={t("drawing.rowOrder")}>
          <DrawingActionButton disabled={none} icon={ArrowUpToLine} label={t("drawing.toTop")} shortcut="Home" onClick={() => commands.reorder("top")} />
          <DrawingActionButton disabled={none} icon={ChevronUp} label={t("drawing.raise")} shortcut="PgUp" onClick={() => commands.reorder("raise")} />
          <DrawingActionButton disabled={none} icon={ChevronDown} label={t("drawing.lower")} shortcut="PgDn" onClick={() => commands.reorder("lower")} />
          <DrawingActionButton disabled={none} icon={ArrowDownToLine} label={t("drawing.toBottom")} shortcut="End" onClick={() => commands.reorder("bottom")} />
        </DrawingActionRow>
        <DrawingActionRow label={t("drawing.rowTransform")}>
          <DrawingActionButton disabled={none} icon={FlipHorizontal2} label={t("drawing.flipHorizontal")} onClick={() => commands.flip("horizontal")} />
          <DrawingActionButton disabled={none} icon={FlipVertical2} label={t("drawing.flipVertical")} onClick={() => commands.flip("vertical")} />
          <DrawingActionDivider />
          <DrawingActionButton disabled={none} icon={Group} label={t("drawing.group")} shortcut="Ctrl+G" onClick={commands.group} />
          <DrawingActionButton disabled={none} icon={Ungroup} label={t("drawing.ungroup")} shortcut="Ctrl+Shift+G" onClick={commands.ungroup} />
        </DrawingActionRow>
        <DrawingActionRow label={t("drawing.rowPath")}>
          <DrawingActionButton disabled={none} icon={Waypoints} label={t("drawing.toPath")} onClick={commands.toPath} />
          <DrawingActionDivider />
          <DrawingActionButton disabled={single} icon={Combine} label={t("drawing.combine")} shortcut="Ctrl+K" onClick={commands.combine} />
          <DrawingActionButton disabled={none} icon={Split} label={t("drawing.breakApart")} shortcut="Ctrl+Shift+K" onClick={commands.breakApart} />
          <DrawingActionDivider />
          <DrawingActionButton disabled={none} icon={Wand2} label={t("drawing.simplify")} onClick={commands.simplify} />
        </DrawingActionRow>
        <DrawingActionRow label={t("drawing.rowBoolean")}>
          <DrawingActionButton disabled={single} icon={SquaresUnite} label={t("drawing.union")} onClick={() => commands.boolean("union")} />
          <DrawingActionButton disabled={single} icon={SquaresSubtract} label={t("drawing.difference")} onClick={() => commands.boolean("difference")} />
          <DrawingActionButton disabled={single} icon={SquaresIntersect} label={t("drawing.intersection")} onClick={() => commands.boolean("intersection")} />
          <DrawingActionButton disabled={single} icon={SquaresExclude} label={t("drawing.exclusion")} onClick={() => commands.boolean("exclusion")} />
          <DrawingActionButton disabled={single} icon={SquareSplitHorizontal} label={t("drawing.division")} onClick={() => commands.boolean("division")} />
        </DrawingActionRow>
        <DrawingActionRow label={t("drawing.rowAlign")}>
          <DrawingActionButton disabled={none} icon={AlignStartVertical} label={t("drawing.alignLeft")} onClick={() => commands.align("left")} />
          <DrawingActionButton disabled={none} icon={AlignCenterVertical} label={t("drawing.alignCenter")} onClick={() => commands.align("center")} />
          <DrawingActionButton disabled={none} icon={AlignEndVertical} label={t("drawing.alignRight")} onClick={() => commands.align("right")} />
          <DrawingActionDivider />
          <DrawingActionButton disabled={none} icon={AlignStartHorizontal} label={t("drawing.alignTop")} onClick={() => commands.align("top")} />
          <DrawingActionButton disabled={none} icon={AlignCenterHorizontal} label={t("drawing.alignMiddle")} onClick={() => commands.align("middle")} />
          <DrawingActionButton disabled={none} icon={AlignEndHorizontal} label={t("drawing.alignBottom")} onClick={() => commands.align("bottom")} />
        </DrawingActionRow>
      </div>
    </TooltipProvider>
  );
}
