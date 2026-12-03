import { Share2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import { PageSection } from "@/Views/Components/App/PageSection";
import { SettingRow } from "@/Views/Components/App/SettingRow";
import { Switch } from "@/Views/Components/Ui/switch";
import { useMcpServerSnapshot } from "@/Views/Hooks/Chat/useMcpServerSnapshot";
import type { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";
import { ENABLED_SWITCH_TONE } from "@/Views/Models/Editor/Inspector/Config/InspectorSwitchTone";

export function McpServerProjectSharingSection({ controller }: { readonly controller: McpServerController })
{
  const { t } = useTranslation("editor");
  const snapshot = useMcpServerSnapshot(controller);
  const sharing = snapshot.settings.shareProjectServers === true;
  const servers = controller.projectTools.servers();

  return (
    <PageSection icon={Share2} description={t("chat.mcp.projectServersHint")} testId="mcp-server-project-servers" title={t("chat.mcp.projectServers")}>
      <SettingRow
        label={<label className="cursor-pointer" htmlFor="mcp-server-share-project">{t("chat.mcp.shareProjectServers")}</label>}
        extra={sharing && (
          <p className="text-sm text-muted-foreground" role={servers.length === 0 ? "status" : undefined}>
            {servers.length === 0 ? t("chat.mcp.noProjectServers") : t("chat.mcp.projectServersDuplicates")}
          </p>
        )}
      >
        <Switch
          id="mcp-server-share-project"
          checked={sharing}
          className={ENABLED_SWITCH_TONE}
          disabled={snapshot.busy}
          onCheckedChange={(checked) => void controller.updateSettings({ shareProjectServers: checked })}
        />
      </SettingRow>
    </PageSection>
  );
}
