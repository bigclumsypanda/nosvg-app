import { Eraser, Settings2 } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";

import { AgentFollowModeButton } from "@/Views/Components/Chat/AgentFollowModeButton";
import { McpModeToggleButton } from "@/Views/Components/Chat/McpModeToggleButton";
import { Button } from "@/Views/Components/Ui/button";
import { useMcpServerSnapshot } from "@/Views/Hooks/Chat/useMcpServerSnapshot";
import type { AgentFollowControl } from "@/Views/Models/Chat/Interfaces/AgentFollowControl";
import type { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";

import { McpServerActivityList } from "./McpServerActivityList";

export function McpServerPanel({ controller, follow, onUndo, onOpenSettings }: {
  readonly controller: McpServerController;
  readonly follow?: AgentFollowControl;
  readonly onUndo: () => void;
  readonly onOpenSettings: () => void;
})
{
  const { t } = useTranslation("editor");
  const running = useMcpServerSnapshot(controller).status.state === "running";
  const scrollRef = useRef<HTMLDivElement>(null);
  const statusLabel = running ? t("chat.mcp.statusRunning") : t("chat.mcp.statusStopped");

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col" data-testid="mcp-server-panel">
      <header className="flex h-10 shrink-0 items-center gap-2 border-b px-2.5">
        <span aria-hidden="true" className={running ? "size-2 shrink-0 rounded-full bg-success" : "size-2 shrink-0 rounded-full bg-muted-foreground/50"} />
        <h2 className="min-w-0 flex-1 truncate text-sm font-medium" title={statusLabel}>
          {t("chat.mcp.title")}
          <span className="sr-only">{statusLabel}</span>
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={t("chat.mcp.clearLog")}
          title={t("chat.mcp.clearLog")}
          onClick={() => controller.log.clear()}
          className="h-7 w-7 p-0"
        >
          <Eraser aria-hidden="true" className="h-4 w-4" />
        </Button>
        {follow !== undefined && <AgentFollowModeButton {...follow} />}
        <McpModeToggleButton active onToggle={() => controller.setModeActive(false)} />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={t("chat.mcp.settings")}
          title={t("chat.mcp.settings")}
          onClick={onOpenSettings}
          className="h-7 w-7 p-0"
          data-testid="mcp-server-settings-button"
        >
          <Settings2 aria-hidden="true" className="h-4 w-4" />
        </Button>
      </header>
      <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-y-auto px-3 py-3" data-testid="mcp-activity-scroll">
        <McpServerActivityList controller={controller} scrollRef={scrollRef} onUndo={onUndo} />
      </div>
    </div>
  );
}
