import { ClipboardPaste, Copy, Download, FileUp, Frame, Group, Layers, Maximize, Minimize, MoreHorizontal, Pencil, Pin, Plus, Search, Trash2, Ungroup, X } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/Views/Components/Ui/dropdown-menu";
import { Input } from "@/Views/Components/Ui/input";
import { Separator } from "@/Views/Components/Ui/separator";
import { Toggle } from "@/Views/Components/Ui/toggle";
import { cn } from "@/Views/Lib/Cn/cn";
import { SECTION_HEADING_TEXT } from "@/Views/Models/Editor/Inspector/Config/SectionHeadingText";
import { LAYER_TOOLBAR_GROUP_CLASS as TOOLBAR_GROUP_CLASS } from "@/Views/Models/Editor/Layers/Config/LayerToolbarConfig";

import { LayersActionButton } from "./LayersPanelRows";

export type PackTreeToolbarProps = {
  readonly frameCount: number;
  readonly layerCount: number;
  readonly filterTerm: string;
  readonly onFilterChange: (term: string) => void;
  readonly onAddFrame: () => void;
  readonly onImportSvg: (() => void) | null;
  readonly onPasteImage: (() => void) | null;
  readonly canRenameLayer: boolean;
  readonly hasLayerSelection: boolean;
  readonly canUngroup: boolean;
  readonly canExport: boolean;
  readonly onRenameSelection: () => void;
  readonly onDuplicateSelection: () => void;
  readonly onGroupSelection: () => void;
  readonly onUngroupSelection: () => void;
  readonly onDeleteSelection: () => void;
  readonly onExportSelection: () => void;
  readonly filterMatchCount: number;
  readonly selectionCount: number;
  readonly keepExpanded: boolean;
  readonly onExpandAll: () => void;
  readonly onCollapseAll: () => void;
  readonly onToggleKeepExpanded: () => void;
};

export function PackTreeToolbar(props: PackTreeToolbarProps)
{
  const { t } = useTranslation("editor");
  const isFiltering = props.filterTerm.trim().length > 0;
  const hasSelection = props.selectionCount > 0;
  const counts = t("layers.packTreeCount", { frames: props.frameCount, layers: props.layerCount });

  return (
    <>
      <div className="flex h-6 min-w-0 items-center gap-1.5 px-1">
        <p className="sr-only" aria-live="polite" data-testid="pack-tree-status">
          {hasSelection ? t("layers.selectionCount", { count: props.selectionCount }) : counts}
        </p>
        <h2 className={cn("text-[11px]", SECTION_HEADING_TEXT)}>{t("layers.title")}</h2>
        <span aria-hidden="true" className="flex items-center gap-1" title={counts}>
          <span className="flex items-center gap-1 rounded-md bg-muted px-1.5 text-[11px] text-muted-foreground tabular-nums">
            <Frame className="size-3" />
            {props.frameCount}
          </span>
          <span className="flex items-center gap-1 rounded-md bg-muted px-1.5 text-[11px] text-muted-foreground tabular-nums">
            <Layers className="size-3" />
            {props.layerCount}
          </span>
        </span>
        {hasSelection && (
          <span aria-hidden="true" className="ml-auto flex h-5 items-center rounded-md bg-primary/10 px-1.5 text-[11px] font-medium text-primary">
            {t("layers.selectionCount", { count: props.selectionCount })}
          </span>
        )}
      </div>
      <div className="@container py-1">
        <div
          aria-label={t("layers.toolbarLabel")}
          className="flex min-w-0 flex-nowrap items-center gap-1"
          role="toolbar"
        >
          <div className={TOOLBAR_GROUP_CLASS}>
            <LayersActionButton action="add-frame" label={t("workspace.addFrame")} onClick={props.onAddFrame}>
              <Plus aria-hidden="true" />
            </LayersActionButton>
            <LayersActionButton action="import-svg" disabled={props.onImportSvg === null} label={t("workspace.importSvg")} onClick={() => props.onImportSvg?.()}>
              <FileUp aria-hidden="true" />
            </LayersActionButton>
            <LayersActionButton action="paste-image" disabled={props.onPasteImage === null} label={t("workspace.pasteImage")} onClick={() => props.onPasteImage?.()}>
              <ClipboardPaste aria-hidden="true" />
            </LayersActionButton>
          </div>
          <Separator className="mx-0.5 h-4" orientation="vertical" />
          <div className={TOOLBAR_GROUP_CLASS}>
            <LayersActionButton action="rename" disabled={!props.canRenameLayer} label={t("layers.actions.rename")} onClick={props.onRenameSelection}>
              <Pencil aria-hidden="true" />
            </LayersActionButton>
            <LayersActionButton action="duplicate" secondary disabled={!props.hasLayerSelection} label={t("layers.actions.duplicate")} onClick={props.onDuplicateSelection}>
              <Copy aria-hidden="true" />
            </LayersActionButton>
            <LayersActionButton action="group" secondary disabled={!props.hasLayerSelection} label={t("layers.actions.group")} onClick={props.onGroupSelection}>
              <Group aria-hidden="true" />
            </LayersActionButton>
            <LayersActionButton action="ungroup" secondary disabled={!props.canUngroup} label={t("layers.actions.ungroup")} onClick={props.onUngroupSelection}>
              <Ungroup aria-hidden="true" />
            </LayersActionButton>
            <LayersActionButton
              action="export-selection"
              secondary
              disabled={!props.hasLayerSelection || !props.canExport}
              label={t("layers.actions.exportSelection")}
              onClick={props.onExportSelection}
            >
              <Download aria-hidden="true" />
            </LayersActionButton>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button aria-label={t("layers.actions.more")} className="size-7 @min-[22rem]:hidden" size="icon" title={t("layers.actions.more")} type="button" variant="ghost">
                  <MoreHorizontal aria-hidden="true" className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="text-xs">
                <DropdownMenuItem disabled={!props.hasLayerSelection} onSelect={props.onDuplicateSelection}>
                  <Copy aria-hidden="true" />
                  {t("layers.actions.duplicate")}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!props.hasLayerSelection} onSelect={props.onGroupSelection}>
                  <Group aria-hidden="true" />
                  {t("layers.actions.group")}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!props.canUngroup} onSelect={props.onUngroupSelection}>
                  <Ungroup aria-hidden="true" />
                  {t("layers.actions.ungroup")}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!props.hasLayerSelection || !props.canExport} onSelect={props.onExportSelection}>
                  <Download aria-hidden="true" />
                  {t("layers.actions.exportSelection")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className={cn(TOOLBAR_GROUP_CLASS, "ml-auto")}>
            <LayersActionButton action="delete" destructive disabled={!props.hasLayerSelection} label={t("layers.actions.delete")} onClick={props.onDeleteSelection}>
              <Trash2 aria-hidden="true" />
            </LayersActionButton>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1 border-b pb-2">
        <label className="flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-md border border-input bg-background pr-1 pl-2 shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
          <Search aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
          <Input
            aria-label={t("layers.filterLabel")}
            className="h-6 min-w-0 flex-1 border-0 bg-transparent px-0 text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            placeholder={t("layers.filterPlaceholder")}
            type="search"
            value={props.filterTerm}
            onChange={(event) => props.onFilterChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && props.filterTerm.length > 0) {
                event.preventDefault();
                props.onFilterChange("");
              }
            }}
          />
          {isFiltering && (
            <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums" aria-live="polite">
              {t("layers.filterMatches", { count: props.filterMatchCount })}
            </span>
          )}
          {props.filterTerm.length > 0 && (
            <Button aria-label={t("layers.clearFilter")} className="size-5" size="icon" type="button" variant="ghost" onClick={() => props.onFilterChange("")}>
              <X aria-hidden="true" className="size-3.5" />
            </Button>
          )}
        </label>
        <div className={TOOLBAR_GROUP_CLASS}>
          <LayersActionButton action="expand-all" label={t("layers.actions.expandAll")} onClick={props.onExpandAll}>
            <Maximize aria-hidden="true" />
          </LayersActionButton>
          <LayersActionButton action="collapse-all" label={t("layers.actions.collapseAll")} onClick={props.onCollapseAll}>
            <Minimize aria-hidden="true" />
          </LayersActionButton>
          <Toggle
            aria-label={t("layers.actions.keepExpanded")}
            className="size-7 min-w-7 shrink-0 text-muted-foreground data-[state=on]:bg-accent data-[state=on]:text-foreground"
            pressed={props.keepExpanded}
            size="sm"
            title={t("layers.actions.keepExpanded")}
            onPressedChange={props.onToggleKeepExpanded}
          >
            <Pin aria-hidden="true" className="size-3.5" />
          </Toggle>
        </div>
      </div>
    </>
  );
}
