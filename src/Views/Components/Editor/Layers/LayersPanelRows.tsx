import { type CSSProperties, type ReactNode, useContext } from "react";
import type { CursorProps, RowRendererProps } from "react-arborist";

import { Button } from "@/Views/Components/Ui/button";
import { Empty, EmptyDescription } from "@/Views/Components/Ui/empty";
import { cn } from "@/Views/Lib/Cn/cn";
import type { LayerTreeItem } from "../../../Models/Editor/Layers/Interfaces/LayerTreeItem";
import { LayersPanelNodeActionsContext } from "../../../Models/Editor/Layers/LayersPanelNodeActionsContext";

export function LayersActionButton({
  action,
  children,
  destructive = false,
  disabled = false,
  label,
  onClick,
  secondary = false,
}: {
  readonly action?: string;
  readonly secondary?: boolean;
  readonly destructive?: boolean;
  readonly children: ReactNode;
  readonly disabled?: boolean;
  readonly label: string;
  readonly onClick: () => void;
})
{
  return (
    <Button
      aria-label={label}
      className={cn(
        "size-7 text-muted-foreground hover:bg-accent hover:text-foreground [&_svg:not([class*='size-'])]:size-3.5",
        secondary && "hidden @min-[22rem]:inline-flex",
        destructive && "hover:text-destructive",
      )}
      data-layer-action={action}
      disabled={disabled}
      size="icon"
      title={label}
      type="button"
      variant="ghost"
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

export function LayersEmptyState({ message }: { readonly message: string })
{
  return (
    <Empty className="border-0">
      <EmptyDescription>{message}</EmptyDescription>
    </Empty>
  );
}

export function LayersTreeRow({
  node,
  innerRef,
  attrs,
  children,
}: RowRendererProps<LayerTreeItem>)
{
  const actions = useContext(LayersPanelNodeActionsContext);

  return (
    <div
      {...attrs}
      ref={innerRef}
      className={cn(attrs.className, "cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring")}
      data-layer-id={node.id}
      data-layer-row="true"
      onClick={node.handleClick}
      onFocus={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === "F2" && node.isEditable) {
          event.preventDefault();
          void node.edit();

          return;
        }

        if ((event.shiftKey && event.key === "F10") || event.key === "ContextMenu") {
          event.preventDefault();
          const rect = event.currentTarget.getBoundingClientRect();
          actions?.openContextMenu(node.id, { x: rect.left, y: rect.bottom }, event.currentTarget);
        }
      }}
    >
      {children}
    </div>
  );
}

export function LayersDropCursor({ top, left, indent }: CursorProps)
{
  const style: CSSProperties = {
    position: "absolute",
    top: `${top - 2}px`,
    left: `${left}px`,
    right: `${indent}px`,
    pointerEvents: "none",
  };

  return (
    <div aria-hidden="true" data-drop-feedback="before-after" style={style}>
      <div className="h-0.5 rounded-full bg-ring" />
    </div>
  );
}
