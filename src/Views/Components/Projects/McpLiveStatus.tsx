import { useTranslation } from "react-i18next";

import type { McpServerRuntimeState } from "@/Application/Mcp/Interfaces/McpServerRuntimeState";
import { Button } from "@/Views/Components/Ui/button";
import { useSecondsUntil } from "@/Views/Hooks/Projects/useSecondsUntil";

export function McpLiveStatus({ state, onReconnect }: { readonly state: McpServerRuntimeState; readonly onReconnect?: () => void })
{
  const { t } = useTranslation();
  const seconds = useSecondsUntil(state.nextAttemptAt);
  const lost = state.status === "reconnecting" || state.status === "error";

  return (
    <p className="text-xs text-muted-foreground" data-testid={`mcp-live-${state.serverId}`}>
      {t("project:mcp.liveSummary", {
        status: t(`project:mcp.status.${state.status}`),
        registered: state.registeredToolCount,
      })}
      {seconds !== null && ` · ${t("project:mcp.nextAttempt", { count: seconds })}`}
      {state.serverName !== null && ` · ${state.serverName} ${state.serverVersion ?? ""}`.trimEnd()}
      {state.message !== null && <span className="text-destructive">{` · ${state.message}`}</span>}
      {lost && onReconnect !== undefined && (
        <>
          {" · "}
          <Button className="h-auto p-0 text-xs" type="button" variant="link" onClick={onReconnect}>
            {t("project:mcp.reconnect")}
          </Button>
        </>
      )}
    </p>
  );
}
