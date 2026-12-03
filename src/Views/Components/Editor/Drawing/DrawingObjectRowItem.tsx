import { ChevronDown, ChevronRight, Circle, Copy, Eye, EyeOff, Folder, Hexagon, Image, Lock, LockOpen, Minus, Spline, Square, Type, Waypoints } from "lucide-react";
import type { ComponentType, KeyboardEvent, PointerEvent } from "react";
import { useTranslation } from "react-i18next";

import type { EditObject } from "@/Domain/Editing/Interfaces/EditObject";
import type { DropPlacement } from "@/Domain/Editing/Types/DropPlacement";
import type { EditObjectKind } from "@/Domain/Editing/Types/EditObjectKind";
import { Button } from "@/Views/Components/Ui/button";
import { ContextMenu, ContextMenuTrigger } from "@/Views/Components/Ui/context-menu";
import { Input } from "@/Views/Components/Ui/input";
import { cn } from "@/Views/Lib/Cn/cn";
import type { DrawingCommands } from "@/Views/Models/Editor/Drawing/Interfaces/DrawingCommands";

import { DrawingObjectMenu } from "./DrawingObjectMenu";

type Icon = ComponentType<{ readonly "aria-hidden": "true"; readonly className?: string }>;

const KIND_ICONS: Readonly<Record<EditObjectKind, Icon>> = {
  group: Folder,
  path: Spline,
  rect: Square,
  circle: Circle,
  ellipse: Circle,
  line: Minus,
  polyline: Waypoints,
  polygon: Hexagon,
  text: Type,
  image: Image,
  use: Copy,
};

const DROP_CLASSES: Readonly<Record<DropPlacement, string>> = {
  above: "shadow-[inset_0_2px_0_0_var(--color-primary)]",
  below: "shadow-[inset_0_-2px_0_0_var(--color-primary)]",
  inside: "ring-1 ring-primary ring-inset",
};

export type DrawingObjectRowItemProps = {
  readonly object: EditObject;
  readonly depth: number;
  readonly selected: boolean;
  readonly collapsed: boolean;
  readonly renaming: boolean;
  readonly dropPlacement: DropPlacement | null;
  readonly commands: DrawingCommands;
  readonly groups: readonly { readonly key: string; readonly name: string; readonly depth: number }[];
  readonly layerKey: string;
  readonly layerName: string;
  readonly onSelect: (additive: boolean) => void;
  readonly onToggleCollapsed: () => void;
  readonly onRenameStart: () => void;
  readonly onRename: (label: string) => void;
  readonly onRenameCancel: () => void;
  readonly onDragStart: (event: PointerEvent<HTMLLIElement>) => void;
};

export function DrawingObjectRowItem(props: DrawingObjectRowItemProps)
{
  const { object, depth, selected, collapsed, renaming, dropPlacement, commands } = props;
  const { t } = useTranslation("editor");
  const KindIcon = KIND_ICONS[object.kind];
  const name = object.name.length > 0 ? object.name : t(`drawing.objectKind.${object.kind}`);

  return (
    <ContextMenu
      onOpenChange={(open) => {
        if (open && !selected) {
          props.onSelect(false);
        }
      }}
    >
      <ContextMenuTrigger asChild>
        <li
          aria-selected={selected}
          className={cn(
            "group flex h-6 items-center gap-1 rounded-sm pr-1 text-xs pointer-coarse:h-9",
            selected ? "bg-accent text-accent-foreground" : "hover:bg-muted",
            !object.visible && "text-muted-foreground",
            dropPlacement !== null && DROP_CLASSES[dropPlacement],
          )}
          data-object-group={object.kind === "group"}
          data-object-key={object.key}
          role="option"
          style={{ paddingLeft: `${0.25 + depth * 0.75}rem` }}
          tabIndex={0}
          onClick={(event) => props.onSelect(event.shiftKey || event.ctrlKey || event.metaKey)}
          onDoubleClick={props.onRenameStart}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) {
              return;
            }

            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              props.onSelect(event.shiftKey || event.ctrlKey || event.metaKey);
            }

            if (event.key === "F2") {
              event.preventDefault();
              props.onRenameStart();
            }
          }}
          onPointerDown={(event) => {
            const onControl = event.target instanceof HTMLElement && event.target.closest("button, input") !== null;

            if (event.button === 0 && !onControl && !renaming) {
              props.onDragStart(event);
            }
          }}
        >
          {object.kind === "group" && (
            <button
              aria-label={collapsed ? t("drawing.expand", { name }) : t("drawing.collapse", { name })}
              className="flex size-4 shrink-0 items-center justify-center rounded-sm hover:bg-background/60"
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                props.onToggleCollapsed();
              }}
            >
              {collapsed ? <ChevronRight aria-hidden="true" className="size-3" /> : <ChevronDown aria-hidden="true" className="size-3" />}
            </button>
          )}
          {object.kind !== "group" && <span aria-hidden="true" className="size-4 shrink-0" />}
          <KindIcon aria-hidden="true" className="size-3.5 shrink-0 opacity-60" />
          {renaming && (
            <Input
              ref={(input) => input?.focus()}
              aria-label={t("drawing.renameObject")}
              className="h-5 min-w-0 flex-1 px-1 text-xs"
              defaultValue={object.name}
              onBlur={(event) => props.onRename(event.currentTarget.value)}
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
                event.stopPropagation();

                if (event.key === "Enter") {
                  event.currentTarget.blur();
                }

                if (event.key === "Escape") {
                  props.onRenameCancel();
                }
              }}
            />
          )}
          {!renaming && <span className="min-w-0 flex-1 truncate" title={name}>{name}</span>}
          <Button
            aria-label={object.locked ? t("drawing.unlockObject", { name }) : t("drawing.lockObject", { name })}
            className={cn("size-5 shrink-0 px-0", !object.locked && "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100")}
            type="button"
            variant="ghost"
            onClick={(event) => {
              event.stopPropagation();
              commands.toggleLocked(object.key);
            }}
          >
            {object.locked ? <Lock aria-hidden="true" className="size-3" /> : <LockOpen aria-hidden="true" className="size-3" />}
          </Button>
          <Button
            aria-label={object.visible ? t("drawing.hideObject", { name }) : t("drawing.showObject", { name })}
            className="size-5 shrink-0 px-0"
            type="button"
            variant="ghost"
            onClick={(event) => {
              event.stopPropagation();
              commands.setVisible(object.key, !object.visible);
            }}
          >
            {object.visible ? <Eye aria-hidden="true" className="size-3" /> : <EyeOff aria-hidden="true" className="size-3" />}
          </Button>
        </li>
      </ContextMenuTrigger>
      <DrawingObjectMenu commands={commands} groups={props.groups} layerKey={props.layerKey} layerName={props.layerName} object={object} onRename={props.onRenameStart} />
    </ContextMenu>
  );
}
