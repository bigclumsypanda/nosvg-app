import { Copy, Info, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { Pack } from "@/Domain/Project/Interfaces/Pack";
import type { PackId } from "@/Domain/Project/Types/PackId";
import { InspectorIconButton } from "@/Views/Components/Editor/InspectorIconButton";
import { Button } from "@/Views/Components/Ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/Views/Components/Ui/dialog";
import { Input } from "@/Views/Components/Ui/input";
import { cn } from "@/Views/Lib/Cn/cn";
import { SECTION_HEADING_TEXT } from "@/Views/Models/Editor/Inspector/Config/SectionHeadingText";
import { ADD_PACK_EDIT } from "@/Views/Models/Editor/Workspace/Config/PackSectionConfig";

export type PackSectionProps = {
  readonly packs: readonly Pack[];
  readonly activePackId: PackId | null;
  readonly onSelect: (packId: PackId) => void;
  readonly onAdd: (name: string) => void;
  readonly onRename: (packId: PackId, name: string) => void;
  readonly onDuplicate: (packId: PackId) => void;
  readonly onDelete: (packId: PackId) => void;
  readonly failure: string | null;
};

export function PackSection({ packs, activePackId, onSelect, onAdd, onRename, onDuplicate, onDelete, failure }: PackSectionProps)
{
  const { t } = useTranslation("editor");
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Pack | null>(null);
  const openEditRef = useRef<string | null>(null);

  const startAdd = (): void => {
    openEditRef.current = ADD_PACK_EDIT;
    setAdding(true);
  };

  const startRename = (pack: Pack): void => {
    openEditRef.current = pack.id;
    setRenamingId(pack.id);
    setRenameDraft(pack.name);
  };

  const closeEdit = (): void => {
    openEditRef.current = null;
    setAdding(false);
    setDraft("");
    setRenamingId(null);
  };

  const submitAdd = (): void => {
    if (openEditRef.current !== ADD_PACK_EDIT) {
      return;
    }

    const name = draft.trim();
    closeEdit();
    setDraft("");

    if (name.length > 0) {
      onAdd(name);
    }
  };

  const submitRename = (pack: Pack): void => {
    if (openEditRef.current !== pack.id) {
      return;
    }

    const name = renameDraft.trim();
    closeEdit();

    if (name.length > 0 && name !== pack.name) {
      onRename(pack.id, name);
    }
  };

  return (
    <section aria-label={t("workspace.packsTitle")} className="flex shrink-0 flex-col gap-1" data-testid="packs-section">
      <div className="flex h-6 min-w-0 items-center gap-1.5 px-1">
        <h2 className={cn("text-[11px]", SECTION_HEADING_TEXT)}>{t("workspace.packsTitle")}</h2>
        <span className="rounded-md bg-muted px-1.5 text-[11px] text-muted-foreground tabular-nums">{packs.length}</span>
        <span
          aria-label={t("workspace.packsDescription")}
          className="flex size-4 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          role="img"
          tabIndex={0}
          title={t("workspace.packsDescription")}
        >
          <Info aria-hidden="true" className="size-3" />
        </span>
        <InspectorIconButton className="ml-auto" label={t("workspace.addPack")} onClick={startAdd}>
          <Plus aria-hidden="true" />
        </InspectorIconButton>
      </div>
      <ul className="flex flex-col gap-px">
        {packs.map((pack) => {
          const active = pack.id === activePackId;
          let nameCell: ReactNode;

          if (renamingId === pack.id) {
            nameCell = (
              <form
                className="min-w-0 flex-1"
                onSubmit={(event) => {
                  event.preventDefault();
                  submitRename(pack);
                }}
              >
                <Input
                  aria-label={t("workspace.packName")}
                  autoFocus
                  className="h-6 px-1.5 text-xs"
                  value={renameDraft}
                  onBlur={() => submitRename(pack)}
                  onChange={(event) => setRenameDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.preventDefault();
                      closeEdit();
                    }
                  }}
                />
              </form>
            );
          } else {
            nameCell = (
              <button
                aria-current={active ? "true" : undefined}
                className="h-full min-w-0 flex-1 truncate text-left text-xs outline-none focus-visible:underline"
                data-active-pack={active ? "true" : "false"}
                type="button"
                onClick={() => onSelect(pack.id)}
                onDoubleClick={() => startRename(pack)}
              >
                {pack.name}
              </button>
            );
          }

          return (
            <li
              key={pack.id}
              className={cn("group flex h-7 min-w-0 items-center gap-1 rounded-md pr-0.5 pl-2 transition-colors", active ? "bg-accent text-accent-foreground" : "hover:bg-accent/50")}
              data-pack-row={pack.id}
            >
              <Package aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
              {nameCell}
              <div className="flex shrink-0 items-center opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                <InspectorIconButton
                  label={t("workspace.renamePack")}
                  onClick={() => startRename(pack)}
                >
                  <Pencil aria-hidden="true" />
                </InspectorIconButton>
                <InspectorIconButton label={t("workspace.duplicatePack")} onClick={() => onDuplicate(pack.id)}>
                  <Copy aria-hidden="true" />
                </InspectorIconButton>
                <InspectorIconButton className="hover:text-destructive" disabled={packs.length <= 1} label={t("workspace.deletePack")} onClick={() => setPendingDelete(pack)}>
                  <Trash2 aria-hidden="true" />
                </InspectorIconButton>
              </div>
            </li>
          );
        })}
        {adding && (
          <li className="flex h-7 min-w-0 items-center gap-1 rounded-md pl-2">
            <Package aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
            <form
              className="min-w-0 flex-1"
              onSubmit={(event) => {
                event.preventDefault();
                submitAdd();
              }}
            >
              <Input
                aria-label={t("workspace.packName")}
                autoFocus
                className="h-6 px-1.5 text-xs"
                placeholder={t("workspace.newPackPlaceholder")}
                value={draft}
                onBlur={submitAdd}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    closeEdit();
                  }
                }}
              />
            </form>
          </li>
        )}
      </ul>
      {failure !== null && (
        <p className="px-1 text-[11px] text-destructive" role="alert">
          {failure}
        </p>
      )}
      {pendingDelete !== null && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setPendingDelete(null);
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("workspace.deletePackTitle")}</DialogTitle>
              <DialogDescription>{t("workspace.deletePackDescription")}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setPendingDelete(null)}>
                {t("workspace.cancel")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  onDelete(pendingDelete.id);
                  setPendingDelete(null);
                }}
              >
                {t("workspace.delete")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
