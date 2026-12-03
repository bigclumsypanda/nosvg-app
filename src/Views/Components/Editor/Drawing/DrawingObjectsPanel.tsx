import { type PointerEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { EditObject } from "@/Domain/Editing/Interfaces/EditObject";
import type { DropPlacement } from "@/Domain/Editing/Types/DropPlacement";
import type { DrawingCommands } from "@/Views/Models/Editor/Drawing/Interfaces/DrawingCommands";
import { DrawingObjectDrop } from "@/Views/Models/Editor/Drawing/Models/DrawingObjectDrop";
import { DrawingObjectRows } from "@/Views/Models/Editor/Drawing/Models/DrawingObjectRows";

import { DrawingObjectRowItem } from "./DrawingObjectRowItem";

export type DrawingObjectsPanelProps = {
  readonly objects: readonly EditObject[];
  readonly selection: readonly string[];
  readonly commands: DrawingCommands;
  readonly layerKey: string;
  readonly layerName: string;
  readonly onSelect: (key: string, additive: boolean) => void;
};

type Drag = { readonly key: string; readonly pointerId: number; readonly x: number; readonly y: number; active: boolean };

// Dragging follows the pointer, not HTML drag and drop, which the desktop shell reserves for dropping files.
export function DrawingObjectsPanel({ objects, selection, commands, layerKey, layerName, onSelect }: DrawingObjectsPanelProps)
{
  const { t } = useTranslation("editor");
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [renaming, setRenaming] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ readonly key: string; readonly placement: DropPlacement } | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const rows = DrawingObjectRows.flatten(objects, collapsed);

  if (rows.length === 0) {
    return <p className="text-[11px] text-muted-foreground">{t("drawing.objectsEmpty")}</p>;
  }

  const toggleCollapsed = (key: string): void => {
    const next = new Set(collapsed);

    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }

    setCollapsed(next);
  };

  const move = (event: PointerEvent<HTMLUListElement>): void => {
    const drag = dragRef.current;

    if (drag === null || drag.pointerId !== event.pointerId) {
      return;
    }

    if (!drag.active && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 4) {
      drag.active = true;

      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
      }
    }

    if (!drag.active) {
      return;
    }

    const row = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-object-key]") ?? null;
    const key = row?.dataset["objectKey"];

    if (row === null || key === undefined || key === drag.key) {
      setDropTarget(null);

      return;
    }

    setDropTarget({ key, placement: DrawingObjectDrop.placement(row.getBoundingClientRect(), event.clientY, row.dataset["objectGroup"] === "true") });
  };

  const release = (event: PointerEvent<HTMLUListElement>): void => {
    const drag = dragRef.current;
    dragRef.current = null;

    if (drag?.active === true && dropTarget !== null) {
      commands.drop(drag.key, dropTarget.key, dropTarget.placement);
    }

    if (drag?.active === true && event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    setDropTarget(null);
  };

  return (
    <ul
      aria-label={t("drawing.objectsTitle")}
      aria-multiselectable="true"
      className="flex max-h-72 min-h-0 touch-none flex-col gap-px overflow-auto"
      data-testid="drawing-objects"
      role="listbox"
      onPointerCancel={release}
      onPointerMove={move}
      onPointerUp={release}
    >
      {rows.map(({ object, depth }) => (
        <DrawingObjectRowItem
          key={object.key}
          collapsed={collapsed.has(object.key)}
          commands={commands}
          depth={depth}
          dropPlacement={dropTarget?.key === object.key ? dropTarget.placement : null}
          groups={DrawingObjectRows.groupsFor(objects, object.key).map((row) => ({
            key: row.object.key,
            name: row.object.name.length > 0 ? row.object.name : t("drawing.objectKind.group"),
            depth: row.depth,
          }))}
          layerKey={layerKey}
          layerName={layerName}
          object={object}
          renaming={renaming === object.key}
          selected={selection.includes(object.key)}
          onDragStart={(event) => {
            dragRef.current = { key: object.key, pointerId: event.pointerId, x: event.clientX, y: event.clientY, active: false };
          }}
          onRename={(label) => {
            commands.rename(object.key, label);
            setRenaming(null);
          }}
          onRenameCancel={() => setRenaming(null)}
          onRenameStart={() => setRenaming(object.key)}
          onSelect={(additive) => onSelect(object.key, additive)}
          onToggleCollapsed={() => toggleCollapsed(object.key)}
        />
      ))}
    </ul>
  );
}
