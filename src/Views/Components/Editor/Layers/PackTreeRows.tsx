import { ChevronDown, ChevronRight, Eye, EyeOff, Folder, Frame, Layers, Layers3, Lock, ScanSearch, Unlock } from "lucide-react";
import { type CSSProperties, type MouseEvent, useContext, useEffect, useRef, useState } from "react";
import type { NodeApi, NodeRendererProps } from "react-arborist";

import { cn } from "@/Views/Lib/Cn/cn";

import type { LayerTreeItem } from "../../../Models/Editor/Layers/Interfaces/LayerTreeItem";
import type { PackTreeItem } from "../../../Models/Editor/Layers/Interfaces/PackTreeItem";
import type { PackTreeNodeActions } from "../../../Models/Editor/Layers/Interfaces/PackTreeNodeActions";
import { PackTreeNodeActionsContext } from "../../../Models/Editor/Layers/PackTreeNodeActionsContext";

type PackNode = NodeApi<LayerTreeItem>;

function usePackTreeActions(): PackTreeNodeActions
{
  const actions = useContext(PackTreeNodeActionsContext);

  if (actions === null) {
    throw new Error("PackTreeNode must be rendered inside PackLayersTree");
  }

  return actions;
}

function ExpandToggle({ node, name, actions }: { readonly node: PackNode; readonly name: string; readonly actions: PackTreeNodeActions })
{
  if (!node.isInternal || node.children?.length === 0) {
    return <span aria-hidden="true" className="size-6 shrink-0" />;
  }

  return (
    <button
      aria-expanded={node.isOpen}
      aria-label={node.isOpen ? actions.collapseLabel(name) : actions.expandLabel(name)}
      className="flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        node.toggle();
      }}
    >
      {node.isOpen ? <ChevronDown aria-hidden="true" className="size-3.5" /> : <ChevronRight aria-hidden="true" className="size-3.5" />}
    </button>
  );
}

function RenameInput({ node, name, actions }: { readonly node: PackNode; readonly name: string; readonly actions: PackTreeNodeActions })
{
  const renameInputRef = useRef<HTMLInputElement>(null);
  const [renameValue, setRenameValue] = useState(name);

  useEffect(() => {
    if (!node.isEditing) {
      return;
    }

    setRenameValue(name);
    renameInputRef.current?.focus();
    renameInputRef.current?.select();
  }, [name, node.isEditing]);

  return (
    <input
      ref={renameInputRef}
      aria-label={actions.renameLabel(name)}
      className="h-6 min-w-0 flex-1 rounded border bg-background px-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
      value={renameValue}
      onBlur={() => node.reset()}
      onChange={(event) => setRenameValue(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          node.reset();
        }

        if (event.key === "Enter") {
          event.preventDefault();
          node.submit(renameValue);
        }
      }}
    />
  );
}

function openRowMenu(actions: PackTreeNodeActions, node: PackNode, event: MouseEvent): void
{
  event.preventDefault();
  event.stopPropagation();
  const origin = event.currentTarget.closest<HTMLElement>('[role="treeitem"]');
  actions.openContextMenu(node.id, { x: event.clientX, y: event.clientY }, origin);
}

function FrameTreeNode({ node, style, dragHandle, item, actions }: {
  readonly node: PackNode;
  readonly style: CSSProperties;
  readonly dragHandle?: (element: HTMLDivElement | null) => void;
  readonly item: PackTreeItem;
  readonly actions: PackTreeNodeActions;
})
{
  const active = actions.isFrameActive(item.frameId);

  return (
    <div
      ref={dragHandle}
      style={style}
      className={cn(
        "group flex h-full min-w-0 items-center gap-1 rounded-sm pr-3 pl-1 text-xs font-medium transition-colors",
        !node.isSelected && !active && "hover:bg-accent/50",
        (node.isSelected || active) && "bg-accent text-accent-foreground",
        node.isFocused && "ring-1 ring-inset ring-ring",
        node.willReceiveDrop && "bg-accent/60 ring-1 ring-inset ring-ring",
        node.isDragging && "opacity-50",
      )}
      data-active-frame={active ? "true" : "false"}
      data-frame-node={item.frameId}
      data-pack-node-kind="frame"
      onClick={(event) => {
        if (event.ctrlKey || event.metaKey) {
          actions.focusFrame(item.frameId);
        }
      }}
      onContextMenu={(event) => openRowMenu(actions, node, event)}
    >
      <ExpandToggle actions={actions} name={item.name} node={node} />
      <span className="flex size-6 shrink-0 items-center justify-center text-muted-foreground" aria-hidden="true">
        <Frame className="size-3.5" />
      </span>
      {node.isEditing ? <RenameInput actions={actions} name={item.name} node={node} /> : (
        <span
          className="min-w-0 flex-1 cursor-pointer truncate"
          title={item.detail === null ? item.name : `${item.name} · ${item.detail}`}
          onClick={(event) => {
            if (event.detail === 2 && node.isEditable) {
              event.stopPropagation();
              void node.edit();
            }
          }}
        >
          {item.name}
        </span>
      )}
      {item.detail !== null && (
        <span className="shrink-0 text-[11px] font-normal text-muted-foreground group-hover:hidden" aria-hidden="true">
          {item.detail}
        </span>
      )}
      <button
        aria-label={actions.focusFrameLabel(item.name)}
        className="hidden size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:flex focus-visible:ring-2 focus-visible:ring-ring group-hover:flex"
        title={actions.focusFrameLabel(item.name)}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          actions.focusFrame(item.frameId);
        }}
      >
        <ScanSearch aria-hidden="true" className="size-3.5" />
      </button>
    </div>
  );
}

function LayerTreeNode({ node, style, dragHandle, item, actions }: {
  readonly node: PackNode;
  readonly style: CSSProperties;
  readonly dragHandle?: (element: HTMLDivElement | null) => void;
  readonly item: PackTreeItem;
  readonly actions: PackTreeNodeActions;
})
{
  return (
    <div
      ref={dragHandle}
      style={style}
      className={cn(
        "group flex h-full min-w-0 items-center gap-1 rounded-sm pr-3 pl-1 text-xs transition-colors",
        !node.isSelected && "hover:bg-accent/50",
        node.isSelected && "bg-accent text-accent-foreground",
        node.isFocused && "ring-1 ring-inset ring-ring",
        node.willReceiveDrop && "bg-accent/60 ring-1 ring-inset ring-ring",
        node.isDragging && "opacity-50",
        !item.visible && "text-muted-foreground",
      )}
      data-layer-node={node.id}
      data-layer-type={item.semanticType}
      data-pack-node-kind="layer"
      onClick={(event) => {
        if (event.ctrlKey || event.metaKey) {
          actions.focusFrame(item.frameId);
        }
      }}
      onContextMenu={(event) => openRowMenu(actions, node, event)}
    >
      <ExpandToggle actions={actions} name={item.name} node={node} />
      <span
        className="flex size-6 shrink-0 items-center justify-center text-muted-foreground"
        aria-hidden="true"
      >
        {item.semanticType === "group" ? <Folder className="size-3.5" /> : <Layers className="size-3.5" />}
      </span>
      {node.isEditing ? <RenameInput actions={actions} name={item.name} node={node} /> : (
        <span
          className="min-w-0 flex-1 cursor-pointer truncate"
          title={item.name}
          onClick={(event) => {
            // preventDefault on mousedown can suppress dblclick in WebKitGTK; detail === 2 is the reliable signal.
            if (event.detail === 2 && node.isEditable) {
              event.stopPropagation();
              void node.edit();
            }
          }}
        >
          {item.name}
        </span>
      )}
      {item.sorting !== null && (
        <span
          className="flex h-4 max-w-24 shrink-0 items-center gap-0.5 truncate rounded-sm border px-1 text-[10px] leading-none text-muted-foreground"
          data-testid="layer-sorting-badge"
          title={actions.sortingLabel(item.name, item.sorting)}
        >
          <Layers3 aria-hidden="true" className="size-2.5 shrink-0" />
          <span className="truncate">{item.sorting}</span>
        </span>
      )}
      <button
        aria-label={item.visible ? actions.hideLabel(item.name) : actions.showLabel(item.name)}
        aria-pressed={item.visible}
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground opacity-0 hover:bg-accent hover:text-accent-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-100",
          !item.visible && "opacity-100",
        )}
        title={item.visible ? actions.hideLabel(item.name) : actions.showLabel(item.name)}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          actions.toggleVisibility(node.id, item.visible);
        }}
      >
        {item.visible ? <Eye aria-hidden="true" className="size-3.5" /> : <EyeOff aria-hidden="true" className="size-3.5" />}
      </button>
      <button
        aria-label={item.locked ? actions.unlockLabel(item.name) : actions.lockLabel(item.name)}
        aria-pressed={item.locked}
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground opacity-0 hover:bg-accent hover:text-accent-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-100",
          item.locked && "opacity-100",
        )}
        title={item.locked ? actions.unlockLabel(item.name) : actions.lockLabel(item.name)}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          actions.toggleLock(node.id, item.locked);
        }}
      >
        {item.locked ? <Lock aria-hidden="true" className="size-3.5" /> : <Unlock aria-hidden="true" className="size-3.5" />}
      </button>
    </div>
  );
}

export function PackTreeNode({ node, style, dragHandle }: NodeRendererProps<LayerTreeItem>)
{
  const actions = usePackTreeActions();
  const item = node.data as PackTreeItem;

  if (item.kind === "frame") {
    return <FrameTreeNode actions={actions} dragHandle={dragHandle} item={item} node={node} style={style} />;
  }

  return <LayerTreeNode actions={actions} dragHandle={dragHandle} item={item} node={node} style={style} />;
}
