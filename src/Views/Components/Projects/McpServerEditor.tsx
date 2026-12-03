import { useTranslation } from "react-i18next";

import { MCP_MAX_NAME_LENGTH, MCP_MAX_URL_LENGTH } from "@/Application/Mcp/Config/McpConfig";
import type { McpServerIssue } from "@/Application/Mcp/Interfaces/McpServerIssue";
import type { McpAuthMode } from "@/Application/Mcp/Types/McpAuthMode";
import type { McpTransportPolicy } from "@/Application/Mcp/Types/McpTransportPolicy";
import { Button } from "@/Views/Components/Ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/Views/Components/Ui/field";
import { Input } from "@/Views/Components/Ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Views/Components/Ui/select";
import { Textarea } from "@/Views/Components/Ui/textarea";
import { cn } from "@/Views/Lib/Cn/cn";

import { INSPECTOR_FORM_DENSITY } from "../../Models/Editor/Inspector/Config/InspectorFormDensity";
import { McpIssueTranslation } from "../../Models/Projects/McpIssueTranslation";
import type { McpDraftState } from "../../Models/Projects/McpServerDraft";

const TRANSPORT_POLICIES: readonly McpTransportPolicy[] = ["streamable-http", "legacy-sse-fallback"];

const AUTH_MODES: readonly McpAuthMode[] = ["none", "bearer", "oauth"];

export interface McpServerEditorProps
{
  readonly draft: McpDraftState;
  readonly issues: readonly McpServerIssue[];
  readonly secretValue: string;
  readonly saving: boolean;
  readonly onChange: (draft: McpDraftState) => void;
  readonly onSecretChange: (value: string) => void;
  readonly onSaveSecret: () => void;
  readonly onCancel: () => void;
  readonly onSave: () => void;
}

export function McpServerEditor({
  draft,
  issues,
  secretValue,
  saving,
  onChange,
  onSecretChange,
  onSaveSecret,
  onCancel,
  onSave,
}: McpServerEditorProps)
{
  const { t } = useTranslation();

  function update<K extends keyof McpDraftState>(key: K, value: McpDraftState[K]): void
  {
    onChange({ ...draft, [key]: value });
  }

  function authLabelFor(mode: McpAuthMode): string
  {
    if (mode === "bearer") {
      return t("project:mcp.authBearerLabel");
    }

    if (mode === "oauth") {
      return t("project:mcp.authOAuthLabel");
    }

    return t("project:mcp.authNone");
  }

  return (
    <div className={cn("flex flex-col gap-2.5 rounded-md border bg-muted/30 p-2", INSPECTOR_FORM_DENSITY)} data-testid="mcp-server-editor">
      <FieldGroup className="gap-2.5">
        <Field>
          <FieldLabel htmlFor="mcp-stable-key">{t("project:mcp.id")}</FieldLabel>
          <Input
            id="mcp-stable-key"
            maxLength={MCP_MAX_NAME_LENGTH}
            value={draft.stableKey}
            onChange={(event) => update("stableKey", event.target.value)}
          />
          <FieldDescription>{t("project:mcp.idDescription")}</FieldDescription>
        </Field>

        <Field>
          <FieldLabel htmlFor="mcp-display-name">{t("project:mcp.name")}</FieldLabel>
          <Input
            id="mcp-display-name"
            maxLength={MCP_MAX_NAME_LENGTH}
            value={draft.displayName}
            onChange={(event) => update("displayName", event.target.value)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="mcp-url">{t("project:mcp.url")}</FieldLabel>
          <Input
            id="mcp-url"
            maxLength={MCP_MAX_URL_LENGTH}
            value={draft.url}
            onChange={(event) => update("url", event.target.value)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="mcp-transport">{t("project:mcp.transport")}</FieldLabel>
          <Select
            value={draft.transportPolicy}
            onValueChange={(value) => {
              const policy = TRANSPORT_POLICIES.find((candidate) => candidate === value);

              if (policy !== undefined) {
                update("transportPolicy", policy);
              }
            }}
          >
            <SelectTrigger className="w-full" id="mcp-transport" size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="w-(--radix-select-trigger-width)" position="popper">
              {TRANSPORT_POLICIES.map((policy) => (
                <SelectItem key={policy} value={policy}>
                  {t(`project:mcp.policy.${policy}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription>{t("project:mcp.transportDescription")}</FieldDescription>
        </Field>

        <Field>
          <FieldLabel htmlFor="mcp-auth">{t("project:mcp.authMode")}</FieldLabel>
          <Select
            value={draft.authMode}
            onValueChange={(value) => {
              const mode = AUTH_MODES.find((candidate) => candidate === value);

              if (mode !== undefined) {
                update("authMode", mode);
              }
            }}
          >
            <SelectTrigger className="w-full" id="mcp-auth" size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="w-(--radix-select-trigger-width)" position="popper">
              {AUTH_MODES.map((mode) => (
                <SelectItem key={mode} value={mode}>
                  {authLabelFor(mode)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {draft.authMode === "oauth" && <FieldDescription>{t("project:mcp.authOAuthHint")}</FieldDescription>}
        </Field>

        {draft.authMode !== "none" && (
          <Field>
            <FieldLabel htmlFor="mcp-secret-ref">{t("project:mcp.secretRef")}</FieldLabel>
            <Input
              id="mcp-secret-ref"
              value={draft.secretRef}
              onChange={(event) => update("secretRef", event.target.value)}
            />
            <FieldDescription>{t("project:mcp.secretRefDescription")}</FieldDescription>
          </Field>
        )}

        {draft.authMode === "bearer" && (
          <Field>
            <FieldLabel htmlFor="mcp-secret-value">{t("project:mcp.secretValue")}</FieldLabel>
            <div className="flex gap-1">
              <Input
                id="mcp-secret-value"
                type="password"
                autoComplete="off"
                value={secretValue}
                onChange={(event) => onSecretChange(event.target.value)}
              />
              <Button
                className="h-7 px-2 text-xs"
                size="sm"
                type="button"
                variant="outline"
                disabled={saving || secretValue.length === 0 || draft.secretRef.trim() === ""}
                onClick={onSaveSecret}
              >
                {t("project:mcp.saveSecret")}
              </Button>
            </div>
            <FieldDescription>{t("project:mcp.secretValueDescription")}</FieldDescription>
          </Field>
        )}

        <Field>
          <FieldLabel htmlFor="mcp-timeout">{t("project:mcp.timeout")}</FieldLabel>
          <Input
            id="mcp-timeout"
            inputMode="numeric"
            value={draft.timeoutMs}
            onChange={(event) => update("timeoutMs", event.target.value)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="mcp-allowed">{t("project:mcp.allowedTools")}</FieldLabel>
          <Textarea
            id="mcp-allowed"
            className="min-h-14 font-mono"
            value={draft.allowedTools}
            onChange={(event) => update("allowedTools", event.target.value)}
          />
          <FieldDescription>{t("project:mcp.toolsDescription")}</FieldDescription>
        </Field>

        <Field>
          <FieldLabel htmlFor="mcp-denied">{t("project:mcp.disallowedTools")}</FieldLabel>
          <Textarea
            id="mcp-denied"
            className="min-h-14 font-mono"
            value={draft.deniedTools}
            onChange={(event) => update("deniedTools", event.target.value)}
          />
        </Field>
      </FieldGroup>

      {issues.length > 0 && (
        <ul className="flex flex-col gap-0.5" role="alert">
          {issues.map((issue) => (
            <li key={`${issue.serverId}-${issue.code}`} className="text-xs text-destructive">
              {t(McpIssueTranslation.serverKey(issue.code))}
            </li>
          ))}
        </ul>
      )}

      <div className="flex justify-end gap-1">
        <Button className="h-7 px-2 text-xs" size="sm" type="button" variant="ghost" onClick={onCancel} disabled={saving}>
          {t("project:mcp.cancel")}
        </Button>
        <Button className="h-7 px-2 text-xs" size="sm" type="button" disabled={saving} onClick={onSave}>
          {saving ? t("project:mcp.saving") : t("project:mcp.apply")}
        </Button>
      </div>
    </div>
  );
}
