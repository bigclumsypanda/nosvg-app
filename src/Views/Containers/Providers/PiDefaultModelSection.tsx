import { Brain, Image, Star } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { PiDefaultChatModel } from "@/Application/Providers/Pi/Models/PiDefaultChatModel";
import type { PiProviderModelSummary } from "@/Application/Providers/Pi/Types/PiProviderModelSummary";
import type { PiProviderSummary } from "@/Application/Providers/Pi/Types/PiProviderSummary";
import { DEFAULT_LANGUAGE } from "@/Shared/Language/Config/SupportedLanguages";
import { LanguageDetector } from "@/Shared/Language/Models/LanguageDetector";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Badge } from "@/Views/Components/Ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/Views/Components/Ui/select";
import { cn } from "@/Views/Lib/Cn/cn";
import { TokenCountFormatter } from "@/Views/Translations";

interface PiDefaultModelSectionProps
{
  readonly providers: readonly PiProviderSummary[];
  readonly registry: PiProviderRegistry;
  readonly onError: (message: string | null) => void;
}

export function PiDefaultModelSection({ providers, registry, onError }: PiDefaultModelSectionProps)
{
  const { t } = useTranslation("settings");
  const choices = providers.flatMap((provider) => provider.models.filter((model) => model.enabled).map((model) => ({ key: `${provider.id}\n${model.id}`, provider, model })));
  const current = choices.find((choice) => PiDefaultChatModel.isDefault(choice.provider, choice.model));
  const groups = providers.filter((provider) => choices.some((choice) => choice.provider === provider));

  if (choices.length === 0) {
    return null;
  }

  const choose = (key: string): void => {
    const choice = choices.find((candidate) => candidate.key === key);

    if (choice === undefined) {
      return;
    }

    void registry.setDefaultModel(choice.provider.id, choice.model.id).then(() => onError(null), () => onError(t("provider.models.actionFailed")));
  };

  return (
    <PageSection icon={Star} description={t("provider.defaultModel.description")} testId="pi-default-model" title={t("provider.defaultModel.title")}>
      <Select value={current?.key ?? ""} onValueChange={choose}>
        <SelectTrigger
          aria-label={t("provider.defaultModel.title")}
          className="h-auto w-full justify-start data-[size=default]:h-auto gap-3 rounded-md bg-card px-3 py-3 text-left whitespace-normal shadow-none transition-colors hover:bg-accent/50 *:data-[slot=select-value]:line-clamp-none *:data-[slot=select-value]:min-w-0 *:data-[slot=select-value]:flex-1"
        >
          <span
            aria-hidden="true"
            className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", current === undefined ? "bg-muted text-muted-foreground" : "bg-warning/15 text-warning")}
          >
            <Star className={cn("size-4", current !== undefined && "fill-current")} />
          </span>
          <SelectValue placeholder={t("provider.defaultModel.placeholder")}>
            {current !== undefined && <DefaultModelSummary model={current.model} providerName={current.provider.name} />}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="w-(--radix-select-trigger-width)" position="popper">
          {groups.map((provider) => (
            <SelectGroup key={provider.id}>
              <SelectLabel>{provider.name}</SelectLabel>
              {choices.filter((choice) => choice.provider === provider).map((choice) => <SelectItem key={choice.key} value={choice.key}>{choice.model.name}</SelectItem>)}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">{t("provider.defaultModel.hint")}</p>
    </PageSection>
  );
}

function DefaultModelSummary({ model, providerName }: { readonly model: PiProviderModelSummary; readonly providerName: string })
{
  const { t, i18n } = useTranslation("settings");
  const language = LanguageDetector.isSupported(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LANGUAGE;

  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate text-sm font-semibold">{model.name}</span>
        <Badge className="h-4 shrink-0 px-1.5 text-[10px]" variant="secondary">{providerName}</Badge>
      </span>
      <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
        {model.name !== model.id && <span className="truncate font-mono">{model.id}</span>}
        <span className="shrink-0 tabular-nums">{t("provider.defaultModel.context", { tokens: TokenCountFormatter.compact(model.contextWindow, language) })}</span>
        {model.reasoning && <Brain aria-label={t("provider.models.reasoningCapable")} className="size-3 shrink-0" role="img" />}
        {model.imageInput && <Image aria-label={t("provider.capabilities.images")} className="size-3 shrink-0" role="img" />}
      </span>
    </span>
  );
}
