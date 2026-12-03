import { Server } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import { WorkspacePage } from "@/Views/Components/Editor/Workspace/WorkspacePage";
import { McpServerSettingsPanel } from "@/Views/Containers/Chat/McpServerSettingsPanel";
import type { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";

export function McpServerPage({ controller, browser }: { readonly controller: McpServerController; readonly browser: Pick<OAuthLoopbackPort, "openExternalUrl"> })
{
  const { t } = useTranslation("home");

  return (
    <WorkspacePage
      layout="sections"
      header={{ title: t("shell.pages.mcp.title"), description: t("shell.pages.mcp.description"), icon: Server }}
      testId="mcp-server-page"
    >
      <McpServerSettingsPanel browser={browser} controller={controller} />
    </WorkspacePage>
  );
}
