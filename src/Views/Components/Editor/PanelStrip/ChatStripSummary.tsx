import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { ChatStripSummaryProps } from "@/Views/Models/Editor/PanelStrip/Interfaces/ChatStripSummaryProps";

export function ChatStripSummary({ packName, agentWorking }: ChatStripSummaryProps)
{
  const { t } = useTranslation("editor");

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 text-sm">
      <span className="shrink-0 font-medium">{t("panels.chat")}</span>
      {packName !== null && <span className="min-w-0 truncate text-xs text-muted-foreground">{packName}</span>}
      {agentWorking && (
        <span className="ml-auto flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground" role="status">
          <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
          {t("panels.strip.agentWorking")}
        </span>
      )}
    </div>
  );
}
