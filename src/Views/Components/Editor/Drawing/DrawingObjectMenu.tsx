import { ArrowDownToLine, ArrowUpToLine, ClipboardPaste, Copy, CopyPlus, FolderInput, Group, Pencil, Scissors, Trash2, Ungroup } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { EditObject } from "@/Domain/Editing/Interfaces/EditObject";
import { ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuShortcut, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger } from "@/Views/Components/Ui/context-menu";
import type { DrawingCommands } from "@/Views/Models/Editor/Drawing/Interfaces/DrawingCommands";

export type DrawingObjectMenuProps = {
  readonly object: EditObject;
  readonly commands: DrawingCommands;
  readonly groups: readonly { readonly key: string; readonly name: string; readonly depth: number }[];
  readonly layerKey: string;
  readonly layerName: string;
  readonly onRename: () => void;
};

export function DrawingObjectMenu({ object, commands, groups, layerKey, layerName, onRename }: DrawingObjectMenuProps)
{
  const { t } = useTranslation("editor");

  return (
    <ContextMenuContent className="w-52">
      <ContextMenuItem onSelect={commands.copy}>
        <Copy aria-hidden="true" />
        {t("drawing.copy")}
        <ContextMenuShortcut>Ctrl+C</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem onSelect={commands.cut}>
        <Scissors aria-hidden="true" />
        {t("drawing.cut")}
        <ContextMenuShortcut>Ctrl+X</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem disabled={!commands.canPaste()} onSelect={commands.paste}>
        <ClipboardPaste aria-hidden="true" />
        {t("drawing.paste")}
        <ContextMenuShortcut>Ctrl+V</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem onSelect={commands.duplicate}>
        <CopyPlus aria-hidden="true" />
        {t("drawing.duplicate")}
        <ContextMenuShortcut>Ctrl+D</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={commands.group}>
        <Group aria-hidden="true" />
        {t("drawing.group")}
        <ContextMenuShortcut>Ctrl+G</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem disabled={object.kind !== "group"} onSelect={commands.ungroup}>
        <Ungroup aria-hidden="true" />
        {t("drawing.ungroup")}
      </ContextMenuItem>
      <ContextMenuSub>
        <ContextMenuSubTrigger>
          <FolderInput aria-hidden="true" className="mr-2 size-4" />
          {t("drawing.moveInto")}
        </ContextMenuSubTrigger>
        <ContextMenuSubContent className="max-h-80 min-w-44 overflow-auto">
          <ContextMenuItem onSelect={() => commands.drop(object.key, layerKey, "inside")}>{layerName}</ContextMenuItem>
          {groups.map((group) => (
            <ContextMenuItem key={group.key} style={{ paddingLeft: `${1 + group.depth * 0.75}rem` }} onSelect={() => commands.drop(object.key, group.key, "inside")}>
              {group.name}
            </ContextMenuItem>
          ))}
        </ContextMenuSubContent>
      </ContextMenuSub>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => commands.reorder("top")}>
        <ArrowUpToLine aria-hidden="true" />
        {t("drawing.toTop")}
        <ContextMenuShortcut>Home</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => commands.reorder("bottom")}>
        <ArrowDownToLine aria-hidden="true" />
        {t("drawing.toBottom")}
        <ContextMenuShortcut>End</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={onRename}>
        <Pencil aria-hidden="true" />
        {t("drawing.renameObject")}
        <ContextMenuShortcut>F2</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem variant="destructive" onSelect={commands.remove}>
        <Trash2 aria-hidden="true" />
        {t("drawing.delete")}
        <ContextMenuShortcut>Del</ContextMenuShortcut>
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
