import { ChevronRight, KeyRound, LogOut, Pencil } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

import { PI_KEYLESS_AUTH_SOURCE } from "@/Application/Providers/Pi/Config/PiKeylessAuthSource";
import type { PiAuthPort } from "@/Application/Providers/Pi/Interfaces/PiAuthPort";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import type { PiAuthMethodId } from "@/Application/Providers/Pi/Types/PiAuthMethodId";
import type { PiProviderSummary } from "@/Application/Providers/Pi/Types/PiProviderSummary";
import { ProviderPresetMatcher } from "@/Application/Providers/Profiles/ProviderPresetMatcher";
import { ConfirmDeleteButton } from "@/Views/Components/Editor/ConfirmDeleteButton";
import { InspectorIconButton } from "@/Views/Components/Editor/InspectorIconButton";
import { RefreshIcon } from "@/Views/Components/Editor/RefreshIcon";
import { ProviderMark } from "@/Views/Components/Providers/ProviderMark";
import { Badge } from "@/Views/Components/Ui/badge";
import { Button } from "@/Views/Components/Ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/Views/Components/Ui/collapsible";
import { cn } from "@/Views/Lib/Cn/cn";
import { REFRESH_BUSY_BUTTON_CLASS } from "@/Views/Models/Editor/Inspector/Config/RefreshBusyButton";
import { HIDDEN_SUBSCRIPTION_LOGIN_KINDS } from "@/Views/Models/Providers/Config/HiddenSubscriptionLogins";

import { PiProviderModelTable } from "./PiProviderModelTable";

function credentialKey(configured: boolean, keyless: boolean): "provider.credential.notRequired" | "provider.credential.configured" | "provider.credential.missing"
{
  if (keyless) {
    return "provider.credential.notRequired";
  }

  return configured ? "provider.credential.configured" : "provider.credential.missing";
}

interface PiProviderCardProps
{
  readonly provider: PiProviderSummary;
  readonly registry: PiProviderRegistry;
  readonly authPort: PiAuthPort;
  readonly onLogin: (provider: PiProviderSummary, method: PiAuthMethodId) => void;
  readonly onEdit: (provider: PiProviderSummary) => void;
  readonly onError: (message: string | null) => void;
  readonly authPanel?: ReactNode;
}

export function PiProviderCard({ provider, registry, authPort, onLogin, onEdit, onError, authPanel }: PiProviderCardProps)
{
  const { t } = useTranslation("settings");
  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const configured = provider.auth.state === "configured";
  const keyless = configured && provider.auth.source === PI_KEYLESS_AUTH_SOURCE;
  const preset = ProviderPresetMatcher.forProfile(provider.kind, provider.baseUrl);
  const badge = preset.baseUrl === "" ? t(`provider.kinds.${provider.kind}`) : preset.name;
  const loginMethods = provider.authMethods.filter((method) => !method.isSubscription || !HIDDEN_SUBSCRIPTION_LOGIN_KINDS.has(provider.kind));

  const refreshModels = async (): Promise<void> => {
    setRefreshing(true);

    try {
      const result = await registry.refresh(provider.id);
      const failure = result.errors.find((entry) => entry.providerId === provider.id);
      onError(failure === undefined ? null : t("provider.models.refreshFailed", { message: failure.message }));
    } catch (reason) {
      onError(t("provider.models.refreshFailed", { message: reason instanceof Error ? reason.message : String(reason) }));
    } finally {
      setRefreshing(false);
    }
  };

  const removeProvider = async (): Promise<void> => {
    await authPort.logout(provider.id).catch(() => undefined);
    await registry.removeProvider(provider.id);
  };

  return (
    <Collapsible
      className="flex flex-col overflow-hidden rounded-lg border bg-background/40"
      data-testid={`provider-row-${provider.id}`}
      open={open}
      onOpenChange={setOpen}
    >
      <div className="flex items-center gap-2 px-3 py-3">
        <CollapsibleTrigger asChild>
          <Button aria-label={t("provider.models.title")} className="size-8 text-muted-foreground" size="icon" type="button" variant="ghost">
            <ChevronRight aria-hidden="true" className={cn("size-4 transition-transform", open && "rotate-90")} />
          </Button>
        </CollapsibleTrigger>
        <ProviderMark preset={preset} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-base font-semibold">{provider.name}</span>
            {badge !== provider.name && <Badge variant="outline">{badge}</Badge>}
          </div>
          <span className="truncate text-sm text-muted-foreground" title={provider.baseUrl}>{provider.baseUrl}</span>
        </div>
        <InspectorIconButton
          className={cn(refreshing && REFRESH_BUSY_BUTTON_CLASS)}
          disabled={refreshing}
          label={refreshing ? t("provider.models.refreshing") : t("provider.actions.refreshModels")}
          onClick={() => void refreshModels()}
        >
          <RefreshIcon spinning={refreshing} />
        </InspectorIconButton>
        <InspectorIconButton label={t("provider.actions.edit")} onClick={() => onEdit(provider)}>
          <Pencil aria-hidden="true" />
        </InspectorIconButton>
        <ConfirmDeleteButton confirmLabel={t("provider.delete.confirmAction")} label={t("provider.actions.delete")} onConfirm={() => void removeProvider()} />
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t bg-muted/20 px-4 py-2.5 text-sm">
        <span className={cn("mr-auto flex items-center gap-1.5", configured ? "text-foreground" : "text-muted-foreground")}>
          <span aria-hidden="true" className={cn("size-2 rounded-full", configured ? "bg-success" : "bg-warning")} />
          {t(credentialKey(configured, keyless))}
          {provider.auth.type === "oauth" && ` · ${t("provider.auth.subscription")}`}
        </span>
        {loginMethods.map((method) => (
          <Button
            key={method.id}
            className="h-7 gap-1.5 px-2"
            data-testid={`provider-login-${provider.id}-${method.id}`}
            size="sm"
            type="button"
            variant="outline"
            onClick={() => onLogin(provider, method.id)}
          >
            <KeyRound aria-hidden="true" className="size-3.5" />
            {method.label}
          </Button>
        ))}
        {configured && (
          <InspectorIconButton label={t("provider.actions.removeCredential")} onClick={() => void authPort.logout(provider.id)}>
            <LogOut aria-hidden="true" />
          </InspectorIconButton>
        )}
      </div>

      {authPanel}

      <CollapsibleContent className="border-t px-4 py-3">
        <PiProviderModelTable provider={provider} registry={registry} onError={onError} />
      </CollapsibleContent>
    </Collapsible>
  );
}
