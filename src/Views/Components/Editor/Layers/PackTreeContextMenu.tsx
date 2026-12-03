import { ClipboardPaste, Copy, FileUp, Pencil, Plus, ScanSearch, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from "@/Views/Components/Ui/dropdown-menu";

import type { LayerEditingMenu } from "@/Views/Models/Editor/Layers/Interfaces/LayerEditingMenu";
import { PACK_TREE_MENU_CONFIG } from "../../../Models/Editor/Layers/Config/PackTreeMenuConfig";
import type { PackTreeMenuTarget } from "../../../Models/Editor/Layers/Interfaces/PackTreeMenuTarget";
import { PackTreeAdapter } from "../../../Models/Editor/Layers/PackTreeAdapter";
import { renderContextMenuItems } from "./LayersContextMenuItems";

export type PackTreeContextMenuProps = {
  readonly position: { readonly x: number; readonly y: number };
  readonly target: PackTreeMenuTarget;
  readonly trees: ReadonlyMap<string, SemanticTree>;
  readonly onExportLayers: ((ids: readonly string[]) => void) | null;
  readonly layerEditing: LayerEditingMenu | null;
  readonly onClose: (restoreFocus?: boolean) => void;
  readonly onCloseAutoFocus: (event: Event) => void;
  readonly onRenameNode: (nodeId: string) => void;
  readonly onDuplicateLayers: (frameId: string, ids: readonly string[]) => void;
  readonly onGroupLayers: (frameId: string, ids: readonly string[]) => void;
  readonly onAddChildLayer: (frameId: string, parentId: string) => void;
  readonly onMoveLayersInto: (frameId: string, ids: readonly string[], parentId: string) => void;
  readonly onUngroupLayer: (frameId: string, id: string) => void;
  readonly onDeleteLayers: (frameId: string, ids: readonly string[]) => void;
  readonly onDuplicateFrame: (frameId: string) => void;
  readonly onAddFrame: (anchorFrameId: string | null) => void;
  readonly onDeleteFrames: (frameIds: readonly string[]) => void;
  readonly onImportSvg: ((frameId: string) => void) | null;
  readonly onPasteImage: ((frameId: string) => void) | null;
  readonly onFocusFrame: (frameId: string) => void;
};

export function PackTreeContextMenu(props: PackTreeContextMenuProps)
{
  const { t } = useTranslation("editor");
  const { position, target, onClose } = props;
  const [open, setOpen] = useState(true);
  const pendingRef = useRef<(() => void) | null>(null);

  // Run actions after the dropdown closes: its focus return would blur and cancel a just-started inline rename.
  const flushPending = useCallback((): boolean => {
    const pending = pendingRef.current;
    pendingRef.current = null;

    if (pending === null) {
      return false;
    }

    onClose(false);
    pending();

    return true;
  }, [onClose]);

  useEffect(() => {
    if (open) {
      return;
    }

    const timer = setTimeout(() => {
      if (!flushPending()) {
        onClose();
      }
    }, PACK_TREE_MENU_CONFIG.closeFallbackMs);

    return () => clearTimeout(timer);
  }, [flushPending, onClose, open]);

  const run = (action: () => void): void => {
    pendingRef.current = action;
    setOpen(false);
  };

  return (
    <DropdownMenu
      modal={false}
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setOpen(false);
        }
      }}
    >
      <DropdownMenuTrigger asChild>
        <span aria-hidden="true" className="pointer-events-none fixed size-0" style={{ left: position.x, top: position.y }} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="min-w-52"
        data-testid="layer-context-menu"
        side="bottom"
        sideOffset={2}
        onCloseAutoFocus={(event) => {
          if (flushPending()) {
            event.preventDefault();

            return;
          }

          props.onCloseAutoFocus(event);
          onClose();
        }}
      >
        {target.kind === "background" && (
          <DropdownMenuItem onSelect={() => run(() => props.onAddFrame(null))}>
            <Plus aria-hidden="true" />
            {t("workspace.addFrame")}
          </DropdownMenuItem>
        )}
        {target.kind === "frame" && <FrameMenuItems context={{ frameId: target.frameId, nodeId: target.nodeId, t, run }} menu={props} />}
        {target.kind === "layers" && <LayerMenuItems context={{ frameId: target.frameId, layerIds: target.layerIds, t, run }} menu={props} />}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type MenuItemContext = {
  readonly frameId: string;
  readonly t: (key: string) => string;
  readonly run: (action: () => void) => void;
};

function FrameMenuItems({ menu: props, context }: { readonly menu: PackTreeContextMenuProps; readonly context: MenuItemContext & { readonly nodeId: string } })
{
  const { frameId, nodeId, t, run } = context;
  const { onImportSvg, onPasteImage } = props;

  return (
    <>
      <DropdownMenuItem aria-keyshortcuts="F2" onSelect={() => run(() => props.onRenameNode(nodeId))}>
        <Pencil aria-hidden="true" />
        {t("workspace.renameFrame")}
        <DropdownMenuShortcut aria-hidden="true">F2</DropdownMenuShortcut>
      </DropdownMenuItem>
      {onImportSvg !== null && (
        <DropdownMenuItem onSelect={() => run(() => onImportSvg(frameId))}>
          <FileUp aria-hidden="true" />
          {t("workspace.importSvg")}
        </DropdownMenuItem>
      )}
      {onPasteImage !== null && (
        <DropdownMenuItem onSelect={() => run(() => onPasteImage(frameId))}>
          <ClipboardPaste aria-hidden="true" />
          {t("workspace.pasteImage")}
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onSelect={() => run(() => props.onFocusFrame(frameId))}>
        <ScanSearch aria-hidden="true" />
        {t("workspace.focusFrame")}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => run(() => props.onDuplicateFrame(frameId))}>
        <Copy aria-hidden="true" />
        {t("workspace.duplicateFrame")}
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => run(() => props.onAddFrame(frameId))}>
        <Plus aria-hidden="true" />
        {t("workspace.addFrame")}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem aria-keyshortcuts="Delete" variant="destructive" onSelect={() => run(() => props.onDeleteFrames([frameId]))}>
        <Trash2 aria-hidden="true" />
        {t("workspace.deleteFrame")}
        <DropdownMenuShortcut aria-hidden="true">Del</DropdownMenuShortcut>
      </DropdownMenuItem>
    </>
  );
}

function LayerMenuItems({ menu: props, context }: { readonly menu: PackTreeContextMenuProps; readonly context: MenuItemContext & { readonly layerIds: readonly string[] } })
{
  const { frameId, layerIds, t, run } = context;
  const tree = props.trees.get(frameId);

  if (tree === undefined) {
    return null;
  }

  return renderContextMenuItems({
    ids: layerIds,
    semanticTree: tree,
    t,
    onRename: (ids) =>
      run(() => {
        const first = ids[0];

        if (first !== undefined) {
          props.onRenameNode(PackTreeAdapter.layerNodeId(frameId, first));
        }
      }),
    onDuplicate: (ids) => run(() => props.onDuplicateLayers(frameId, ids)),
    onGroup: (ids) => run(() => props.onGroupLayers(frameId, ids)),
    onAddChild: (parentId) => run(() => props.onAddChildLayer(frameId, parentId)),
    onMoveInto: (ids, parentId) => run(() => props.onMoveLayersInto(frameId, ids, parentId)),
    onUngroup: (ids) =>
      run(() => {
        const first = ids[0];

        if (first !== undefined) {
          props.onUngroupLayer(frameId, first);
        }
      }),
    onDelete: (ids) => run(() => props.onDeleteLayers(frameId, ids)),
    onExport: props.onExportLayers === null ? null : (ids) => run(() => props.onExportLayers?.(ids)),
    edit: props.layerEditing === null ? null : {
      blockedReason: (id) => props.layerEditing?.blockedReason(frameId, id) ?? null,
      run: (id) => run(() => props.layerEditing?.edit(frameId, id)),
    },
    vectorize: props.layerEditing?.vectorize === undefined ? null : {
      available: (id) => props.layerEditing?.vectorize?.available(frameId, id) ?? false,
      run: (id) => run(() => props.layerEditing?.vectorize?.open(frameId, id)),
    },
  });
}
