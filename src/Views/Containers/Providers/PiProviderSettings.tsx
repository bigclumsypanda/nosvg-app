import { Plus, Server } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { PiAuthPort } from "@/Application/Providers/Pi/Interfaces/PiAuthPort";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import type { PiAuthMethodId } from "@/Application/Providers/Pi/Types/PiAuthMethodId";
import type { PiProviderSummary } from "@/Application/Providers/Pi/Types/PiProviderSummary";
import { ProviderPresetMatcher } from "@/Application/Providers/Profiles/ProviderPresetMatcher";
import { PageSection } from "@/Views/Components/App/PageSection";
import { PiProviderForm } from "@/Views/Components/Providers/PiProviderForm";
import { Button } from "@/Views/Components/Ui/button";
import { PiAuthPanel } from "@/Views/Containers/Providers/PiAuthPanel";
import { usePiAuthSession } from "@/Views/Hooks/Providers/usePiAuthSession";
import { usePiProviders } from "@/Views/Hooks/Providers/usePiProviders";
import type { PiProviderFormState } from "@/Views/Models/Providers/Interfaces/PiProviderFormState";
import { PiProviderFormModel } from "@/Views/Models/Providers/PiProviderFormModel";

import { PiDefaultModelSection } from "./PiDefaultModelSection";
import { PiProviderCard } from "./PiProviderCard";

export interface PiProviderSettingsProps
{
  readonly providerRegistry: PiProviderRegistry;
  readonly authPort: PiAuthPort;
}

export function PiProviderSettings({ providerRegistry, authPort }: PiProviderSettingsProps)
{
  const { t } = useTranslation("settings");
  const { providers, loading, error } = usePiProviders(providerRegistry);
  const auth = usePiAuthSession(authPort);
  const [form, setForm] = useState<PiProviderFormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [authProvider, setAuthProvider] = useState<PiProviderSummary | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const closeLogin = (): void => {
    if (auth.snapshot.status === "running") {
      auth.cancel();
    }

    setAuthProvider(null);
    auth.reset();
  };

  const startLogin = (provider: PiProviderSummary, method: PiAuthMethodId, answer?: string): void => {
    setAuthProvider(provider);
    setNotice(null);

    void auth.start(provider.id, method, answer).then((outcome) => {
      if (outcome.status !== "completed") {
        return;
      }

      setAuthProvider(null);
      auth.reset();
      setNotice(t("provider.auth.completed"));
    });
  };

  const openForm = (next: PiProviderFormState): void => {
    setForm(next);
    setFormError(null);
  };

  const saveForm = (): void => {
    if (form === null) {
      return;
    }

    if (!PiProviderFormModel.canSave(form)) {
      setFormError(t("provider.form.nameRequired"));

      return;
    }

    setFormError(null);
    const draft = PiProviderFormModel.draft(form);
    const previous = providers.find((provider) => provider.id === draft.id);

    void providerRegistry.saveProvider(draft).then(async (saved) => {
      setForm(null);

      if (previous === undefined) {
        signInTo(saved, form);

        return;
      }

      // A key belongs to the server it was made for: moving a profile to another host forgets it.
      if (PiProviderFormModel.movedHost(previous.baseUrl, saved.baseUrl)) {
        await authPort.logout(saved.id).catch(() => undefined);
      }
    }, (reason: unknown) => setFormError(reason instanceof Error ? reason.message : String(reason)));
  };

  const signInTo = (provider: PiProviderSummary, state: PiProviderFormState): void => {
    const key = PiProviderFormModel.key(state);
    const apiKey = provider.authMethods.find((method) => method.id === "api_key");
    const browser = provider.authMethods.find((method) => method.id === "oauth");

    if (key !== null && apiKey !== undefined) {
      startLogin(provider, apiKey.id, key);
    } else if ((state.signIn === "subscription" || state.signIn === "browser") && browser !== undefined) {
      startLogin(provider, browser.id);
    } else if (provider.auth.state !== "configured" && apiKey !== undefined) {
      startLogin(provider, apiKey.id);
    }
  };

  return (
    <>
      <PiDefaultModelSection providers={providers} registry={providerRegistry} onError={setActionError} />
      <PageSection
        icon={Server}
        description={t("provider.description")}
        testId="pi-provider-settings"
        title={t("provider.title")}
        actions={
          <Button disabled={form !== null} size="sm" variant="outline" onClick={() => openForm(PiProviderFormModel.create())}>
            <Plus aria-hidden="true" className="size-3.5" />
            {t("provider.actions.add")}
          </Button>
        }
      >
        {form !== null && <PiProviderForm error={formError} state={form} onCancel={() => setForm(null)} onChange={setForm} onSave={saveForm} />}

        {loading && providers.length === 0 && <p className="text-xs text-muted-foreground">{t("provider.loading")}</p>}
        {error !== null && <p role="alert" className="text-xs text-destructive">{error}</p>}
        {actionError !== null && <p role="alert" className="text-xs text-destructive">{actionError}</p>}
        {notice !== null && <p role="status" className="text-xs text-muted-foreground">{notice}</p>}
        {!loading && providers.length === 0 && form === null && <p className="text-xs text-muted-foreground">{t("provider.empty")}</p>}

        <div className="flex flex-col gap-3">
          {providers.map((provider) => (
            <PiProviderCard
              key={provider.id}
              authPort={authPort}
              provider={provider}
              registry={providerRegistry}
              onEdit={(target) => openForm(PiProviderFormModel.edit(target))}
              onError={setActionError}
              onLogin={startLogin}
              authPanel={authProvider?.id === provider.id && (
                <PiAuthPanel keyUrl={ProviderPresetMatcher.forProfile(provider.kind, provider.baseUrl).keyUrl} snapshot={auth.snapshot} onClose={closeLogin} onSubmit={auth.submit} />
              )}
            />
          ))}
        </div>
      </PageSection>
    </>
  );
}
