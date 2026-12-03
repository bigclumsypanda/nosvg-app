import { Plug } from "lucide-react";
import { type RefObject, useEffect } from "react";
import { useTranslation } from "react-i18next";

import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/Views/Components/Ui/empty";
import { useMcpServerActivity } from "@/Views/Hooks/Chat/useMcpServerSnapshot";
import type { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";

import { ToolActivityCard } from "./ToolActivityCard";

export function McpServerActivityList(
  { controller, scrollRef, onUndo }: { readonly controller: McpServerController; readonly scrollRef: RefObject<HTMLDivElement | null>; readonly onUndo: () => void },
)
{
  const { t, i18n } = useTranslation("editor");
  const entries = useMcpServerActivity(controller);

  // Scroll only the log's own scroller: scrollIntoView also scrolls overflow-hidden ancestors and shifts the layout.
  useEffect(() => {
    const scroller = scrollRef.current;

    if (scroller !== null) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }, [entries.length, scrollRef]);

  if (entries.length === 0) {
    return (
      <Empty className="border-0" data-testid="mcp-activity-empty">
        <EmptyHeader>
          <Plug aria-hidden="true" className="h-5 w-5 text-muted-foreground" />
          <EmptyTitle className="text-sm">{t("chat.mcp.logEmptyTitle")}</EmptyTitle>
          <EmptyDescription className="text-xs">{t("chat.mcp.logEmptyHint")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const time = new Intl.DateTimeFormat(i18n.language, { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  return (
    <ol aria-label={t("chat.mcp.logLabel")} aria-live="polite" className="flex flex-col gap-2" data-testid="mcp-activity-log">
      {entries.map((entry) => {
        const undo = entry.activity.kind === "mutation" && entry.activity.revision !== null ? onUndo : undefined;

        return (
          <li key={entry.callId} className="flex flex-col gap-1">
            <span className="text-[0.7rem] text-muted-foreground">
              {time.format(entry.receivedAt)}
              {entry.clientName === null ? "" : ` · ${entry.clientName}`}
            </span>
            <ToolActivityCard activity={entry.activity} {...(undo === undefined ? {} : { onUndo: undo })} />
          </li>
        );
      })}
    </ol>
  );
}
