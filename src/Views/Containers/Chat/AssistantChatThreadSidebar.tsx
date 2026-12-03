import { ThreadListItemPrimitive, ThreadListPrimitive, useAui, useAuiState } from "@assistant-ui/react";
import { Archive, Loader2, MoreHorizontal, Pencil, Search, SquarePen, Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/Views/Components/Ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/Views/Components/Ui/dropdown-menu";
import { Input } from "@/Views/Components/Ui/input";
import { ScrollArea } from "@/Views/Components/Ui/scroll-area";

export function AssistantChatThreadSidebar()
{
  const { t } = useTranslation("editor");
  const threads = useAuiState((state) => state.threads);
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();

    const itemsById = new Map(threads.threadItems.map((item) => [item.id, item]));

    return threads.threadIds
      .flatMap((id, index) => {
        const item = itemsById.get(id);

        return item === undefined ? [] : [{ item, index }];
      })
      .filter(({ item }) => normalized.length === 0 || (item.title ?? t("chat.newChat")).toLocaleLowerCase().includes(normalized));
  }, [query, t, threads.threadIds, threads.threadItems]);

  return (
    <aside className="flex h-full min-h-0 w-full flex-col bg-muted/20" aria-label={t("chat.chatHistory")} data-testid="chat-thread-sidebar">
      <div className="flex flex-col gap-2 p-2">
        <label className="relative">
          <span className="sr-only">{t("chat.searchChats")}</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("chat.searchChats")}
            className="h-8 pl-8 text-xs"
          />
        </label>
        <Button type="button" variant="ghost" size="sm" className="h-8 w-full justify-start gap-2 px-2 text-xs" asChild>
          <ThreadListPrimitive.New>
            <SquarePen aria-hidden="true" className="size-3.5" />
            {t("chat.newChat")}
          </ThreadListPrimitive.New>
        </Button>
      </div>
      <ScrollArea className="min-h-0 flex-1 [&_[data-slot=scroll-area-viewport]>div]:!block">
        <ThreadListPrimitive.Root className="flex flex-col gap-0.5 px-2 pb-2">
          {visible.length === 0 ? <p className="px-2 py-4 text-center text-xs text-muted-foreground">{t("chat.noChatsFound")}</p> : visible.map(({ item, index }) => (
            <ThreadListPrimitive.ItemByIndex
              key={item.id}
              index={index}
              components={{ ThreadListItem: AssistantChatThreadRow }}
            />
          ))}
        </ThreadListPrimitive.Root>
      </ScrollArea>
    </aside>
  );
}

function AssistantChatThreadRow()
{
  const { t } = useTranslation("editor");
  const aui = useAui();
  const item = useAuiState((state) => state.threadListItem);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(item.title ?? "");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const finishRename = (): void => {
    const next = renameValue.trim();

    if (next.length > 0 && next !== item.title) {
      void aui.threadListItem.rename(next);
    }

    setRenaming(false);
  };

  let titleEditor = (
    <ThreadListItemPrimitive.Trigger className="flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-md pl-2 pr-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {item.isRunning && <Loader2 aria-hidden="true" className="h-3 w-3 shrink-0 animate-spin" />}
      <span className="truncate">
        <ThreadListItemPrimitive.Title fallback={t("chat.newChat")} />
      </span>
    </ThreadListItemPrimitive.Trigger>
  );

  if (renaming) {
    titleEditor = (
      <Input
        ref={inputRef}
        autoFocus
        value={renameValue}
        aria-label={t("chat.rename")}
        onChange={(event) => setRenameValue(event.target.value)}
        onBlur={finishRename}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            finishRename();
          } else if (event.key === "Escape") {
            event.preventDefault();
            setRenaming(false);
          }
        }}
        className="h-7 min-w-0 flex-1 px-2 text-xs"
      />
    );
  }

  return (
    <ThreadListItemPrimitive.Root className="group relative flex h-8 min-w-0 items-center rounded-md text-xs text-foreground/80 transition-colors hover:bg-accent hover:text-foreground data-[active]:bg-accent data-[active]:font-medium data-[active]:text-foreground">
      {titleEditor}
      {!renaming && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mr-1 size-6 shrink-0 p-0 text-muted-foreground opacity-0 hover:bg-background hover:text-foreground group-hover:opacity-100 group-focus-within:opacity-100 data-[state=open]:opacity-100"
              aria-label={t("chat.chatActions")}
            >
              <MoreHorizontal aria-hidden="true" className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onSelect={() => {
                setRenameValue(item.title ?? "");
                setRenaming(true);
                queueMicrotask(() => inputRef.current?.select());
              }}
            >
              <Pencil aria-hidden="true" />
              {t("chat.rename")}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                void aui.threadListItem.archive()}
            >
              <Archive aria-hidden="true" />
              {t("chat.archive")}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => setConfirmingDelete(true)}
            >
              <Trash2 aria-hidden="true" />
              {t("chat.delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <Dialog open={confirmingDelete} onOpenChange={setConfirmingDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("chat.deleteConfirmTitle")}</DialogTitle>
            <DialogDescription>{t("chat.deleteConfirmDescription")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmingDelete(false)}>{t("chat.cancel")}</Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setConfirmingDelete(false);
                void aui.threadListItem.delete();
              }}
            >
              {t("chat.deleteConfirmDelete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ThreadListItemPrimitive.Root>
  );
}
