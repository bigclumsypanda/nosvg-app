import { ArchiveRestore, ChevronLeft } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { ScopedChatSession } from "@/Application/Chat/Interfaces/ScopedChatSession";
import type { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import { InspectorSection } from "@/Views/Components/Editor/InspectorSection";
import { Button } from "@/Views/Components/Ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/Views/Components/Ui/empty";

export interface ArchivedChatsPanelProps
{
  readonly store: ScopedChatStore;
  readonly projectId: string | null;
  readonly packId: string | null;
  readonly revision: number;
  readonly onRestored: () => void;
  readonly onClose: () => void;
}

export function ArchivedChatsPanel({ store, projectId, packId, revision, onRestored, onClose }: ArchivedChatsPanelProps)
{
  const { t } = useTranslation("editor");
  const [sessions, setSessions] = useState<readonly ScopedChatSession[]>([]);

  useEffect(() => {
    if (projectId === null || packId === null) {
      setSessions([]);

      return;
    }

    let disposed = false;

    void store.listArchived(projectId).then((archived) => {
      if (!disposed) {
        setSessions(archived);
      }
    });

    return () => {
      disposed = true;
    };
  }, [packId, projectId, revision, store]);

  const restore = useCallback((chatId: string): void => {
    if (projectId === null || packId === null) {
      return;
    }

    void store.unarchiveChat({ projectId, packId }, chatId).then(onRestored);
  }, [onRestored, packId, projectId, store]);

  const isEmpty = sessions.length === 0;

  let listContent = (
    <ul className="flex flex-col gap-1.5">
      {sessions.map((session) => (
        <li
          key={session.id}
          className="flex min-w-0 items-center gap-2 rounded-lg border bg-muted/20 px-2.5 py-2"
          data-testid={`archived-chat-${session.id}`}
        >
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-xs font-medium">{session.title}</span>
            <span className="truncate text-[11px] text-muted-foreground">{archivedLocation(session)}</span>
          </div>
          <Button
            aria-label={t("chat.restoreChat")}
            className="h-6 shrink-0 gap-1 px-1.5 text-xs"
            title={t("chat.restoreChat")}
            type="button"
            variant="outline"
            onClick={() => restore(session.id)}
          >
            <ArchiveRestore aria-hidden="true" className="size-3.5" />
            {t("chat.restoreChat")}
          </Button>
        </li>
      ))}
    </ul>
  );

  if (isEmpty) {
    listContent = (
      <Empty data-testid="archived-chats-empty">
        <EmptyHeader>
          <EmptyTitle>{t("chat.noArchivedChats")}</EmptyTitle>
          <EmptyDescription>{t("chat.noArchivedChatsHint")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex min-h-full min-w-0 flex-col text-xs" data-testid="archived-chats-panel">
      <InspectorSection
        density="comfortable"
        description={t("chat.archivedChatsHint")}
        title={t("chat.archivedChats")}
        actions={
          <Button className="h-6 gap-1 px-1.5 text-xs" type="button" variant="ghost" onClick={onClose}>
            <ChevronLeft aria-hidden="true" className="size-3.5" />
            {t("chat.backToInspector")}
          </Button>
        }
      >
        {listContent}
      </InspectorSection>
    </div>
  );
}

function archivedLocation(session: ScopedChatSession): string
{
  const archived = session.archivedScope;

  if (archived === null) {
    return "";
  }

  return archived.frameName === null ? archived.packName : `${archived.packName} / ${archived.frameName}`;
}
