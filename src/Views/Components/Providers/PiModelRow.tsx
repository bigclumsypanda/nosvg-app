import { Brain, Image, Settings2, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { PiModelSettings } from "@/Application/Providers/Pi/Types/PiModelSettings";
import type { PiProviderModelSummary } from "@/Application/Providers/Pi/Types/PiProviderModelSummary";
import { DEFAULT_LANGUAGE } from "@/Shared/Language/Config/SupportedLanguages";
import { LanguageDetector } from "@/Shared/Language/Models/LanguageDetector";
import { InspectorIconButton } from "@/Views/Components/Editor/InspectorIconButton";
import { Badge } from "@/Views/Components/Ui/badge";
import { Switch } from "@/Views/Components/Ui/switch";
import { cn } from "@/Views/Lib/Cn/cn";
import { TokenCountFormatter } from "@/Views/Translations";

import { ENABLED_SWITCH_TONE } from "../../Models/Editor/Inspector/Config/InspectorSwitchTone";
import { PiProviderModelSettings } from "./PiProviderModelSettings";

interface PiModelRowProps
{
  readonly model: PiProviderModelSummary;
  readonly busy: boolean;
  readonly isChatDefault: boolean;
  readonly onMakeDefault: () => void;
  readonly onSaveSettings?: (settings: PiModelSettings) => Promise<void>;
  readonly onToggle: (enabled: boolean) => void;
  readonly onRemove?: () => void;
}

export function PiModelRow({ model, busy, isChatDefault, onMakeDefault, onSaveSettings, onToggle, onRemove }: PiModelRowProps)
{
  const { t, i18n } = useTranslation("settings");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const language = LanguageDetector.isSupported(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LANGUAGE;
  const showId = model.name !== model.id;

  return (
    <li className="flex flex-col border-t first:border-t-0" data-model-enabled={model.enabled} data-testid={`model-row-${model.id}`}>
      <div className="flex min-h-11 items-center gap-3 py-2">
        <div className={cn("flex min-w-0 flex-1 flex-col gap-0.5 transition-opacity", !model.enabled && "opacity-50")}>
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-xs font-medium" title={model.id}>{model.name}</span>
            {isChatDefault && <Badge className="h-4 px-1.5 text-[10px]" variant="secondary">{t("provider.models.default")}</Badge>}
            {model.manual && <Badge className="h-4 px-1.5 text-[10px]" title={t("provider.models.manualHint")} variant="outline">{t("provider.models.manual")}</Badge>}
          </div>
          <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
            {showId && <span className="truncate font-mono">{model.id}</span>}
            <span className="shrink-0 tabular-nums" title={t("provider.capabilities.context")}>
              {TokenCountFormatter.compact(model.contextWindow, language)}
            </span>
            {model.reasoning && <Brain aria-label={t("provider.models.reasoningCapable")} className="size-3 shrink-0" role="img" />}
            {model.imageInput && <Image aria-label={t("provider.capabilities.images")} className="size-3 shrink-0" role="img" />}
          </div>
        </div>
        <InspectorIconButton
          aria-pressed={isChatDefault}
          className={cn(isChatDefault && "text-primary")}
          disabled={busy || !model.enabled || isChatDefault}
          label={isChatDefault ? t("provider.models.isDefault") : t("provider.models.makeDefault", { name: model.name })}
          onClick={onMakeDefault}
        >
          <Star aria-hidden="true" className={cn(isChatDefault && "fill-current")} />
        </InspectorIconButton>
        {onRemove !== undefined && (
          <InspectorIconButton disabled={busy} label={t("provider.models.removeManual", { name: model.name })} onClick={onRemove}>
            <Trash2 aria-hidden="true" />
          </InspectorIconButton>
        )}
        {onSaveSettings !== undefined && (
          <InspectorIconButton
            aria-expanded={settingsOpen}
            className={cn(settingsOpen && "bg-accent text-foreground")}
            label={t("provider.models.advancedTitle")}
            onClick={() => setSettingsOpen((open) => !open)}
          >
            <Settings2 aria-hidden="true" />
          </InspectorIconButton>
        )}
        <Switch
          aria-label={t("provider.models.toggle", { name: model.name })}
          className={ENABLED_SWITCH_TONE}
          checked={model.enabled}
          disabled={busy}
          onCheckedChange={onToggle}
        />
      </div>
      {settingsOpen && onSaveSettings !== undefined && (
        <div className="pb-2">
          <PiProviderModelSettings model={model} onSave={onSaveSettings} />
        </div>
      )}
    </li>
  );
}
