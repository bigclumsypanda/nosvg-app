import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { PiDefaultChatModel } from "@/Application/Providers/Pi/Models/PiDefaultChatModel";
import type { PiProviderSummary } from "@/Application/Providers/Pi/Types/PiProviderSummary";
import { InspectorIconButton } from "@/Views/Components/Editor/InspectorIconButton";
import { PiModelRow } from "@/Views/Components/Providers/PiModelRow";
import { Input } from "@/Views/Components/Ui/input";
import { Switch } from "@/Views/Components/Ui/switch";
import { cn } from "@/Views/Lib/Cn/cn";
import { ENABLED_SWITCH_TONE } from "@/Views/Models/Editor/Inspector/Config/InspectorSwitchTone";
import { SECTION_HEADING_TEXT } from "@/Views/Models/Editor/Inspector/Config/SectionHeadingText";
import { PI_MODEL_FILTER_THRESHOLD } from "@/Views/Models/Providers/Config/PiModelTableConfig";
import { PiModelListFilter } from "@/Views/Models/Providers/PiModelListFilter";

interface PiProviderModelTableProps
{
  readonly provider: PiProviderSummary;
  readonly registry: PiProviderRegistry;
  readonly onError: (message: string | null) => void;
}

export function PiProviderModelTable({ provider, registry, onError }: PiProviderModelTableProps)
{
  const { t } = useTranslation("settings");
  const [query, setQuery] = useState("");
  const [manualModelId, setManualModelId] = useState("");
  const [busy, setBusy] = useState(false);
  const visibleModels = useMemo(() => PiModelListFilter.filter(provider.models, query), [provider.models, query]);
  const allVisibleEnabled = visibleModels.length > 0 && visibleModels.every((model) => model.enabled);
  const editableSettings = (provider.kind === "openai-compatible" || provider.kind === "local") && !provider.catalogManaged;

  const setEnabled = async (modelIds: readonly string[], enabled: boolean): Promise<void> => {
    setBusy(true);

    try {
      await registry.setModelsEnabled(provider.id, modelIds, enabled);
      onError(null);
    } catch {
      onError(t("provider.models.actionFailed"));
    } finally {
      setBusy(false);
    }
  };

  const makeDefault = (modelId: string): void => {
    void registry.setDefaultModel(provider.id, modelId).then(() => onError(null), () => onError(t("provider.models.actionFailed")));
  };

  const removeManualModel = (modelId: string): void => {
    void registry.removeManualModel(provider.id, modelId).then(() => onError(null), () => onError(t("provider.models.actionFailed")));
  };

  const addManualModel = (): void => {
    const modelId = manualModelId.trim();

    if (modelId === "") {
      return;
    }

    setManualModelId("");
    void registry.addManualModel(provider.id, modelId).catch(() => onError(t("provider.models.actionFailed")));
  };

  return (
    <div className="flex flex-col gap-1.5" data-testid={`model-table-${provider.id}`}>
      {provider.models.length > PI_MODEL_FILTER_THRESHOLD && (
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label={t("provider.models.searchLabel")}
            className="h-7 pl-7 text-xs md:text-xs"
            placeholder={t("provider.models.searchPlaceholder")}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      )}

      <div className={cn("flex items-center gap-2 border-b pb-1.5 text-[10px]", SECTION_HEADING_TEXT)}>
        <span className="flex-1">{t("provider.models.columnModel")}</span>
        <span>{t("provider.models.columnEnabled")}</span>
        <Switch
          aria-label={t("provider.models.toggleAll")}
          className={ENABLED_SWITCH_TONE}
          checked={allVisibleEnabled}
          disabled={busy || visibleModels.length === 0}
          size="sm"
          onCheckedChange={(enabled) => void setEnabled(visibleModels.map((model) => model.id), enabled)}
        />
      </div>

      <ul className="flex flex-col">
        {visibleModels.map((model) => (
          <PiModelRow
            key={model.id}
            busy={busy}
            isChatDefault={PiDefaultChatModel.isDefault(provider, model)}
            model={model}
            onMakeDefault={() => makeDefault(model.id)}
            onToggle={(enabled) => void setEnabled([model.id], enabled)}
            {...(model.manual ? { onRemove: () => removeManualModel(model.id) } : {})}
            {...(editableSettings ? { onSaveSettings: (settings) => registry.updateModelSettings(provider.id, model.id, settings).then(() => undefined) } : {})}
          />
        ))}
      </ul>
      {provider.models.length === 0 && <p className="py-1 text-xs text-muted-foreground">{t("provider.models.empty")}</p>}
      {provider.models.length > 0 && visibleModels.length === 0 && <p className="py-1 text-xs text-muted-foreground">{t("provider.models.noMatches")}</p>}

      <form
        className="flex items-center gap-1.5 border-t pt-2.5"
        onSubmit={(event) => {
          event.preventDefault();
          addManualModel();
        }}
      >
        <Input
          aria-label={t("provider.models.manualLabel")}
          className="h-7 font-mono text-xs md:text-xs"
          placeholder={t("provider.models.manualPlaceholder")}
          value={manualModelId}
          onChange={(event) => setManualModelId(event.target.value)}
        />
        <InspectorIconButton className="size-7" disabled={manualModelId.trim() === ""} label={t("provider.models.addManual")} type="submit">
          <Plus aria-hidden="true" />
        </InspectorIconButton>
      </form>
    </div>
  );
}
