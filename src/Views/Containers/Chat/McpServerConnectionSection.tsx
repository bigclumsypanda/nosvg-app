import { Check, Copy, ExternalLink, Link } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import { JsonBlock } from "@/Views/Components/App/JsonBlock";
import { PageSection } from "@/Views/Components/App/PageSection";
import { InspectorIconButton } from "@/Views/Components/Editor/InspectorIconButton";
import { Button } from "@/Views/Components/Ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";
import { useCopyToClipboard } from "@/Views/Components/Vendor/AssistantUi/use-copy-to-clipboard";
import { useMcpServerSnapshot } from "@/Views/Hooks/Chat/useMcpServerSnapshot";
import { MCP_CLIENTS } from "@/Views/Models/Chat/McpServer/Config/McpClientsConfig";
import type { McpClient } from "@/Views/Models/Chat/McpServer/Interfaces/McpClient";
import { McpClientSetup } from "@/Views/Models/Chat/McpServer/McpClientSetup";
import type { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";
import type { McpClientId } from "@/Views/Models/Chat/McpServer/Types/McpClientId";

interface McpServerConnectionSectionProps
{
  readonly controller: McpServerController;
  readonly browser: Pick<OAuthLoopbackPort, "openExternalUrl">;
}

export function McpServerConnectionSection({ controller, browser }: McpServerConnectionSectionProps)
{
  const { t } = useTranslation("editor");
  const status = useMcpServerSnapshot(controller).status;
  const [clientId, setClientId] = useState<McpClientId>("claude-desktop");

  if (status.state !== "running") {
    return null;
  }

  const client = MCP_CLIENTS.find((candidate) => candidate.id === clientId) ?? MCP_CLIENTS[0];

  return (
    <PageSection icon={Link} description={t("chat.mcp.connectionHint")} title={t("chat.mcp.connection")}>
      <CopyableValue label={t("chat.mcp.address")} value={status.url} />
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="text-sm font-medium">{t("chat.mcp.connectFrom")}</span>
        <ClientChips kind="app" selected={clientId} onSelect={setClientId} />
        <ClientChips kind="terminal" selected={clientId} onSelect={setClientId} />
      </div>
      {client !== undefined && <ClientSetup browser={browser} client={client} url={status.url} />}
    </PageSection>
  );
}

function ClientChips({ kind, selected, onSelect }: { readonly kind: McpClient["kind"]; readonly selected: McpClientId; readonly onSelect: (id: McpClientId) => void })
{
  const { t } = useTranslation("editor");
  const clients = MCP_CLIENTS.filter((client) => client.kind === kind);

  return (
    <div className="flex min-w-0 items-start gap-2">
      <span className="w-16 shrink-0 pt-1.5 text-xs text-muted-foreground">{t(`chat.mcp.clientKinds.${kind}`)}</span>
      <ToggleGroup
        className="flex-wrap justify-start"
        size="sm"
        spacing={1}
        type="single"
        value={clients.some((client) => client.id === selected) ? selected : ""}
        variant="outline"
        onValueChange={(value) => {
          const client = clients.find((candidate) => candidate.id === value);

          if (client !== undefined) {
            onSelect(client.id);
          }
        }}
      >
        {clients.map((client) => (
          <ToggleGroupItem key={client.id} className="h-7 px-2.5 text-xs" data-testid={`mcp-client-${client.id}`} value={client.id}>
            {client.id === "other" ? t("chat.mcp.clients.other.name") : client.name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

function ClientSetup({ client, url, browser }: { readonly client: McpClient; readonly url: string; readonly browser: Pick<OAuthLoopbackPort, "openExternalUrl"> })
{
  const { t } = useTranslation("editor");
  const guide = McpClientSetup.forClient(client.id, url);
  const installLink = guide.installLink;
  const [failed, setFailed] = useState(false);

  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-md border bg-muted/20 p-3" data-testid="mcp-client-setup">
      {installLink !== undefined && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            className="h-7 gap-1.5 px-2.5 text-xs"
            size="sm"
            type="button"
            variant="outline"
            onClick={() => {
              setFailed(false);
              void browser.openExternalUrl(installLink).catch(() => setFailed(true));
            }}
          >
            <ExternalLink aria-hidden="true" className="size-3.5" />
            {t("chat.mcp.addTo", { name: client.name })}
          </Button>
          {failed && <span className="text-xs text-destructive" role="alert">{t("chat.mcp.addFailed", { name: client.name })}</span>}
        </div>
      )}
      <CopyableValue json={guide.format === "json"} label={t(`chat.mcp.clients.${client.id}.where`)} value={guide.value} />
      <p className="text-xs text-muted-foreground">{t(`chat.mcp.clients.${client.id}.hint`)}</p>
    </div>
  );
}

function CopyableValue({ label, value, json = false }: { readonly label: string; readonly value: string; readonly json?: boolean })
{
  const { t } = useTranslation("editor");
  const { isCopied, copyToClipboard } = useCopyToClipboard();

  const copy = (
    <InspectorIconButton label={t("chat.mcp.copy", { label })} onClick={() => copyToClipboard(value)}>
      {isCopied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
    </InspectorIconButton>
  );

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-sm font-medium">{label}</span>
      {json && (
        <div className="relative min-w-0">
          <JsonBlock className="pr-10" text={value} />
          <div className="absolute top-1 right-1">{copy}</div>
        </div>
      )}
      {!json && (
        <div className="flex min-w-0 items-center gap-1">
          <code className="min-w-0 flex-1 truncate rounded-md border bg-muted/40 px-2.5 py-1.5 font-mono text-xs nosvg-selectable cursor-text" title={value}>{value}</code>
          {copy}
        </div>
      )}
    </div>
  );
}
