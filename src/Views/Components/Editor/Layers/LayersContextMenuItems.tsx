import { Copy, CornerDownRight, Download, FolderInput, Group, Pencil, PencilLine, Spline, Trash2, Ungroup } from "lucide-react";
import type { ReactNode } from "react";

import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";
import { DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger } from "@/Views/Components/Ui/dropdown-menu";
import { LayerMoveTargets } from "@/Views/Models/Editor/Layers/LayerMoveTargets";

export function renderContextMenuItems({
  ids,
  semanticTree,
  t,
  onRename,
  onDuplicate,
  onAddChild,
  onMoveInto,
  onGroup,
  onUngroup,
  onDelete,
  onExport,
  edit,
  vectorize,
}: {
  readonly ids: readonly string[];
  readonly semanticTree: SemanticTree;
  readonly t: (key: string, options?: Record<string, unknown>) => string;
  readonly onRename: (ids: readonly string[]) => void;
  readonly onDuplicate: (ids: readonly string[]) => void;
  readonly onAddChild: (parentId: string) => void;
  readonly onMoveInto: (ids: readonly string[], parentId: string) => void;
  readonly onGroup: (ids: readonly string[]) => void;
  readonly onUngroup: (ids: readonly string[]) => void;
  readonly onDelete: (ids: readonly string[]) => void;
  readonly onExport: ((ids: readonly string[]) => void) | null;
  readonly edit: { readonly blockedReason: (id: string) => string | null; readonly run: (id: string) => void } | null;
  readonly vectorize: { readonly available: (id: string) => boolean; readonly run: (id: string) => void } | null;
}): ReactNode
{
  const single = ids.length === 1;
  const node = single ? semanticTree.byId.get(ids[0] ?? "") : undefined;
  const canRename = single && node !== undefined && !node.locked;
  const canUngroup = single && (node?.children.length ?? 0) > 0;
  const hasSelection = ids.length > 0;
  const canAddChild = single && node !== undefined && node.container && !node.locked;
  const moveTargets = hasSelection ? LayerMoveTargets.of(semanticTree, ids) : [];
  const editReason = edit === null || !single ? null : edit.blockedReason(ids[0] ?? "");
  const canVectorize = vectorize !== null && single && vectorize.available(ids[0] ?? "");

  return (
    <>
      {edit !== null && single && (
        <>
          <DropdownMenuItem disabled={editReason !== null} title={editReason ?? undefined} onSelect={() => edit.run(ids[0] ?? "")}>
            <PencilLine aria-hidden="true" />
            {t("layers.actions.editInDrawing")}
          </DropdownMenuItem>
          {canVectorize && (
            <DropdownMenuItem onSelect={() => vectorize.run(ids[0] ?? "")}>
              <Spline aria-hidden="true" />
              {t("layers.actions.vectorize")}
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
        </>
      )}
      <DropdownMenuItem aria-keyshortcuts="F2" disabled={!canRename} onSelect={() => onRename(ids)}>
        <Pencil aria-hidden="true" />
        {t("layers.actions.rename")}
        <DropdownMenuShortcut aria-hidden="true">F2</DropdownMenuShortcut>
      </DropdownMenuItem>
      <DropdownMenuItem disabled={!hasSelection} onSelect={() => onDuplicate(ids)}>
        <Copy aria-hidden="true" />
        {t("layers.actions.duplicate")}
      </DropdownMenuItem>
      <DropdownMenuItem disabled={!canAddChild} title={single && node?.container === false ? t("layers.errors.drop.not-a-container") : undefined} onSelect={() => onAddChild(ids[0] ?? "")}>
        <CornerDownRight aria-hidden="true" />
        {t("layers.actions.addChild")}
      </DropdownMenuItem>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger disabled={moveTargets.length === 0}>
          <FolderInput aria-hidden="true" />
          {t("layers.actions.moveInto")}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="max-h-80 min-w-44">
          {moveTargets.map((target) => (
            <DropdownMenuItem key={target.id} style={{ paddingLeft: `${0.5 + target.depth * 0.75}rem` }} onSelect={() => onMoveInto(ids, target.id)}>
              {target.name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuItem disabled={!hasSelection} onSelect={() => onGroup(ids)}>
        <Group aria-hidden="true" />
        {t("layers.actions.group")}
      </DropdownMenuItem>
      <DropdownMenuItem disabled={!canUngroup} onSelect={() => onUngroup(ids)}>
        <Ungroup aria-hidden="true" />
        {t("layers.actions.ungroup")}
      </DropdownMenuItem>
      {onExport !== null && (
        <DropdownMenuItem disabled={!hasSelection} onSelect={() => onExport(ids)}>
          <Download aria-hidden="true" />
          {t("layers.actions.exportSelection")}
        </DropdownMenuItem>
      )}
      <DropdownMenuSeparator />
      <DropdownMenuItem aria-keyshortcuts="Delete" disabled={!hasSelection} variant="destructive" onSelect={() => onDelete(ids)}>
        <Trash2 aria-hidden="true" />
        {t("layers.actions.delete")}
        <DropdownMenuShortcut aria-hidden="true">Del</DropdownMenuShortcut>
      </DropdownMenuItem>
    </>
  );
}
