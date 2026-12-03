import { ArrowLeft, ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";

import { LOCAL_SERVER_ADDRESSES } from "@/Application/Providers/Config/ProviderPresetsConfig";
import type { ProviderPreset } from "@/Application/Providers/Interfaces/ProviderPreset";
import type { ProviderSignIn } from "@/Application/Providers/Types/ProviderSignIn";
import { Button } from "@/Views/Components/Ui/button";
import { Field, FieldDescription, FieldLabel } from "@/Views/Components/Ui/field";
import { Input } from "@/Views/Components/Ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";
import { cn } from "@/Views/Lib/Cn/cn";
import type { PiProviderFormState } from "@/Views/Models/Providers/Interfaces/PiProviderFormState";
import { PiProviderFormModel } from "@/Views/Models/Providers/PiProviderFormModel";

import { INSPECTOR_FORM_DENSITY } from "../../Models/Editor/Inspector/Config/InspectorFormDensity";
import { PiProviderPicker } from "./PiProviderPicker";
import { ProviderMark } from "./ProviderMark";

interface PiProviderFormProps
{
  readonly state: PiProviderFormState;
  readonly error: string | null;
  readonly onChange: (state: PiProviderFormState) => void;
  readonly onCancel: () => void;
  readonly onSave: () => void;
}

const EXTERNAL_LINK_PROPS = { target: "_blank", rel: "noreferrer" } as const;

export function PiProviderForm({ state, error, onChange, onCancel, onSave }: PiProviderFormProps)
{
  const { t } = useTranslation("settings");
  const preset = state.preset;
  const creating = state.id === null;

  return (
    <form
      className={cn("@container/provider-form flex flex-col gap-3 rounded-lg border bg-muted/30 p-3", INSPECTOR_FORM_DENSITY)}
      data-testid="provider-form"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <div className="flex items-center gap-2">
        <p className="mr-auto text-sm font-semibold">{creating ? t("provider.form.createTitle") : t("provider.form.editTitle")}</p>
        {preset !== null && (
          <Button className="h-7 gap-1 px-2 text-xs" size="sm" type="button" variant="ghost" onClick={() => onChange({ ...state, preset: null })}>
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            {t("provider.form.change")}
          </Button>
        )}
      </div>

      {preset === null && <PiProviderPicker onChoose={(next) => onChange(PiProviderFormModel.choose(state, next))} />}
      {preset !== null && <PresetDetails creating={creating} preset={preset} state={state} onChange={onChange} />}

      {error !== null && <p role="alert" className="text-xs text-destructive">{error}</p>}
      <div className="flex justify-end gap-1.5">
        <Button className="h-7 px-2.5 text-xs" size="sm" type="button" variant="outline" onClick={onCancel}>
          {t("provider.actions.cancel")}
        </Button>
        {preset !== null && (
          <Button className="h-7 px-3 text-xs" data-testid="provider-form-save" disabled={!PiProviderFormModel.canSave(state)} size="sm" type="submit">
            {saveLabel(t, state, creating)}
          </Button>
        )}
      </div>
    </form>
  );
}

function saveLabel(t: (key: string) => string, state: PiProviderFormState, creating: boolean): string
{
  if (!creating) {
    return t("provider.actions.save");
  }

  return state.signIn === "subscription" || state.signIn === "browser" ? t("provider.form.addAndSignIn") : t("provider.form.add");
}

interface PresetDetailsProps
{
  readonly preset: ProviderPreset;
  readonly state: PiProviderFormState;
  readonly creating: boolean;
  readonly onChange: (state: PiProviderFormState) => void;
}

function PresetDetails({ preset, state, creating, onChange }: PresetDetailsProps)
{
  const { t } = useTranslation("settings");
  const server = preset.baseUrl === "";
  const choices = preset.signIn.filter((way) => way !== "none");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2.5 rounded-md border bg-background/60 p-2.5">
        <ProviderMark preset={preset} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-sm font-medium">{server ? t("provider.form.serverTitle") : preset.name}</span>
          <span className="text-xs text-muted-foreground">
            {t(`provider.presets.${preset.id}.description`, { servers: LOCAL_SERVER_ADDRESSES.map((entry) => entry.name).join(", ") })}
          </span>
          {!server && (
            <span className="mt-1 flex min-w-0 items-baseline gap-1.5 text-xs">
              <span className="shrink-0 text-muted-foreground">{t("provider.form.endpoint")}</span>
              <code className="truncate font-mono text-foreground/90" data-testid="provider-form-endpoint" title={state.baseUrl}>{state.baseUrl}</code>
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-3 @xl/provider-form:grid-cols-2">
        <Field className={cn(!server && "@xl/provider-form:col-span-2")}>
          <FieldLabel htmlFor="provider-form-name">{t("provider.form.name")}</FieldLabel>
          <Input id="provider-form-name" placeholder={t("provider.form.namePlaceholder")} value={state.name} onChange={(event) => onChange({ ...state, name: event.target.value })} />
          <FieldDescription>{t("provider.form.nameHint")}</FieldDescription>
        </Field>
        {server && <ServerAddress state={state} onChange={onChange} />}
      </div>

      {creating && choices.length > 1 && (
        <Field>
          <FieldLabel>{t("provider.form.signInWith")}</FieldLabel>
          <ToggleGroup
            className="flex-wrap"
            size="sm"
            type="single"
            value={state.signIn}
            variant="outline"
            onValueChange={(value) => {
              const way = choices.find((choice) => choice === value);

              if (way !== undefined) {
                onChange({ ...state, signIn: way });
              }
            }}
          >
            {choices.map((way) => (
              <ToggleGroupItem key={way} className="h-7 px-2.5 text-xs" data-testid={`provider-form-sign-in-${way}`} value={way}>
                {signInChoice((key, options) => (options === undefined ? t(key) : t(key, options)), preset, way)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </Field>
      )}

      {creating && <SignInDetails preset={preset} state={state} onChange={onChange} />}
    </div>
  );
}

function signInChoice(t: (key: string, options?: Record<string, string>) => string, preset: ProviderPreset, way: ProviderSignIn): string
{
  if (way === "subscription") {
    return t(`provider.presets.${preset.id}.account`);
  }

  return way === "browser" ? t("provider.form.browserChoice", { name: preset.name }) : t("provider.signIn.api-key");
}

function ServerAddress({ state, onChange }: { readonly state: PiProviderFormState; readonly onChange: (state: PiProviderFormState) => void })
{
  const { t } = useTranslation("settings");
  const chosen = LOCAL_SERVER_ADDRESSES.find((entry) => entry.url === state.baseUrl);

  return (
    <Field>
      <FieldLabel htmlFor="provider-form-base-url">{t("provider.form.serverUrl")}</FieldLabel>
      <Input
        id="provider-form-base-url"
        className="font-mono"
        placeholder="http://localhost:1234/v1"
        value={state.baseUrl}
        onChange={(event) => onChange({ ...state, baseUrl: event.target.value })}
      />
      <div className="flex flex-wrap gap-1">
        {LOCAL_SERVER_ADDRESSES.map((entry) => (
          <Button
            key={entry.url}
            aria-pressed={chosen === entry}
            className={cn("h-6 px-2 text-[11px]", chosen === entry && "border-primary/50 bg-accent")}
            size="sm"
            title={entry.url}
            type="button"
            variant="outline"
            onClick={() => onChange(PiProviderFormModel.withServer(state, entry.name, entry.url, chosen?.name))}
          >
            {entry.name}
          </Button>
        ))}
      </div>
      <FieldDescription>{t("provider.form.serverUrlHint")}</FieldDescription>
    </Field>
  );
}

function SignInDetails({ preset, state, onChange }: Omit<PresetDetailsProps, "creating">)
{
  const { t } = useTranslation("settings");

  if (state.signIn === "subscription" || state.signIn === "browser") {
    return (
      <p className="rounded-md border border-dashed px-2.5 py-2 text-xs text-muted-foreground">
        {state.signIn === "subscription" ? t("provider.form.subscriptionHint", { account: t(`provider.presets.${preset.id}.account`) }) : t("provider.form.browserHint", { name: preset.name })}
      </p>
    );
  }

  const server = preset.baseUrl === "";

  return (
    <Field>
      <FieldLabel htmlFor="provider-form-key">{server ? t("provider.form.serverKey") : t("provider.form.apiKey")}</FieldLabel>
      <div className="flex items-center gap-2">
        <Input
          autoComplete="off"
          className="min-w-0 flex-1 font-mono"
          data-testid="provider-form-key"
          id="provider-form-key"
          placeholder={t("provider.form.apiKeyPlaceholder")}
          type="password"
          value={state.key}
          onChange={(event) => onChange({ ...state, key: event.target.value })}
        />
        {preset.keyUrl !== undefined && (
          <a className="flex shrink-0 items-center gap-1 text-xs text-primary underline-offset-2 hover:underline" href={preset.keyUrl} {...EXTERNAL_LINK_PROPS}>
            {t("provider.form.getKey")}
            <ExternalLink aria-hidden="true" className="size-3" />
          </a>
        )}
      </div>
      <FieldDescription>{server ? t("provider.form.serverKeyHint") : t("provider.form.apiKeyHint")}</FieldDescription>
    </Field>
  );
}
