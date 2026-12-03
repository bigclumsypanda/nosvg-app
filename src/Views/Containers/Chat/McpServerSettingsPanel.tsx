import { Power } from "lucide-react";
import { type KeyboardEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import type { McpServerExposure } from "@/Application/Ports/Types/McpServerExposure";
import { PreferenceValueValidator } from "@/Application/Preferences/Models/PreferenceValueValidator";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Button } from "@/Views/Components/Ui/button";
import { Input } from "@/Views/Components/Ui/input";
import { Switch } from "@/Views/Components/Ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";
import { useMcpServerSnapshot } from "@/Views/Hooks/Chat/useMcpServerSnapshot";
import type { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";
import { ENABLED_SWITCH_TONE } from "@/Views/Models/Editor/Inspector/Config/InspectorSwitchTone";

import { McpServerConnectionSection } from "./McpServerConnectionSection";
import { McpServerProjectSharingSection } from "./McpServerProjectSharingSection";
import { McpServerToolsSection } from "./McpServerToolsSection";

const EXPOSURES: readonly McpServerExposure[] = ["loopback", "network"];

export function McpServerSettingsPanel({ controller, browser }: { readonly controller: McpServerController; readonly browser: Pick<OAuthLoopbackPort, "openExternalUrl"> })
{
  const { t } = useTranslation("editor");

  return (
    <div className="contents text-xs" data-testid="mcp-server-settings-panel">
      <PageSection icon={Power} description={t("chat.mcp.backgroundHint")} title={t("chat.mcp.title")}>
        <McpServerControls controller={controller} />
      </PageSection>
      <McpServerConnectionSection browser={browser} controller={controller} />
      <McpServerProjectSharingSection controller={controller} />
      <McpServerToolsSection controller={controller} />
    </div>
  );
}

function McpServerControls({ controller }: { readonly controller: McpServerController })
{
  const { t } = useTranslation("editor");
  const snapshot = useMcpServerSnapshot(controller);
  const running = snapshot.status.state === "running";

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <span className="mr-auto flex items-center gap-2 text-sm font-medium" role="status">
          <span aria-hidden="true" className={running ? "size-2 rounded-full bg-success" : "size-2 rounded-full bg-muted-foreground/50"} />
          {running ? t("chat.mcp.statusRunning") : t("chat.mcp.statusStopped")}
        </span>
        <McpServerAccessToggle controller={controller} />
        <McpServerPortField controller={controller} />
        <McpServerAutoStartSwitch controller={controller} />
        {running && (
          <Button disabled={snapshot.busy} size="sm" type="button" variant="outline" onClick={() => void controller.stop()}>
            {t("chat.mcp.stop")}
          </Button>
        )}
        {!running && (
          <Button data-testid="mcp-server-start" disabled={snapshot.busy} size="sm" type="button" onClick={() => void controller.start()}>
            {t("chat.mcp.start")}
          </Button>
        )}
      </div>
      {snapshot.settings.exposure === "network" && <p className="text-xs text-destructive">{t("chat.mcp.exposureNetworkWarning")}</p>}
      {snapshot.error !== null && (
        <p className="text-xs text-destructive" role="alert">
          {t("chat.mcp.startFailed", { message: snapshot.error })}
        </p>
      )}
    </>
  );
}

function McpServerAccessToggle({ controller }: { readonly controller: McpServerController })
{
  const { t } = useTranslation("editor");
  const snapshot = useMcpServerSnapshot(controller);
  const exposureLabels = { loopback: t("chat.mcp.exposureLoopback"), network: t("chat.mcp.exposureNetwork") } satisfies Record<McpServerExposure, string>;

  return (
    <ToggleGroup
      aria-label={t("chat.mcp.exposureRow")}
      disabled={snapshot.busy}
      size="sm"
      title={t("chat.mcp.exposureRow")}
      type="single"
      value={snapshot.settings.exposure}
      variant="outline"
      onValueChange={(value) => {
        const option = EXPOSURES.find((candidate) => candidate === value);

        if (option !== undefined) {
          void controller.updateSettings({ exposure: option });
        }
      }}
    >
      {EXPOSURES.map((option) => <ToggleGroupItem key={option} className="h-8 px-3 text-xs" value={option}>{exposureLabels[option]}</ToggleGroupItem>)}
    </ToggleGroup>
  );
}

function McpServerPortField({ controller }: { readonly controller: McpServerController })
{
  const { t } = useTranslation("editor");
  const snapshot = useMcpServerSnapshot(controller);
  const savedPort = snapshot.settings.port;
  const [draft, setDraft] = useState(String(savedPort));
  const parsed = Number(draft);
  const valid = PreferenceValueValidator.isMcpServerPort(parsed);

  useEffect(() => {
    setDraft(String(savedPort));
  }, [savedPort]);

  const commit = (): void => {
    if (valid && parsed !== savedPort) {
      void controller.updateSettings({ port: parsed });
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    event.stopPropagation();

    if (event.key === "Enter") {
      commit();
    }
  };

  return (
    <div className="flex items-center gap-2">
      <label className="text-sm text-muted-foreground" htmlFor="mcp-server-port">{t("chat.mcp.port")}</label>
      <Input
        id="mcp-server-port"
        aria-invalid={!valid}
        className="h-8 w-20 tabular-nums"
        disabled={snapshot.busy}
        inputMode="numeric"
        title={valid ? t("chat.mcp.portHint") : t("chat.mcp.portInvalid")}
        value={draft}
        onBlur={commit}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
      />
      {!valid && <span className="sr-only" role="alert">{t("chat.mcp.portInvalid")}</span>}
    </div>
  );
}

function McpServerAutoStartSwitch({ controller }: { readonly controller: McpServerController })
{
  const { t } = useTranslation("editor");
  const autoStart = useMcpServerSnapshot(controller).settings.autoStart;

  return (
    <div className="flex items-center gap-2" title={t("chat.mcp.autoStartHint")}>
      <label className="cursor-pointer text-sm text-muted-foreground" htmlFor="mcp-server-autostart">{t("chat.mcp.autoStart")}</label>
      <Switch
        id="mcp-server-autostart"
        checked={autoStart}
        className={ENABLED_SWITCH_TONE}
        onCheckedChange={(checked) => void controller.updateSettings({ autoStart: checked })}
      />
    </div>
  );
}
