import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { PI_REASONING_BUDGET_FIELDS, PI_REASONING_DEFAULT_BUDGET_FIELD } from "@/Application/Providers/Pi/Config/PiReasoningDefaults";
import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";
import type { PiModelSettings } from "@/Application/Providers/Pi/Types/PiModelSettings";
import type { PiProviderModelSummary } from "@/Application/Providers/Pi/Types/PiProviderModelSummary";
import type { ProviderReasoningBudgetField } from "@/Application/Providers/Pi/Types/ProviderReasoningBudgetField";
import type { ProviderReasoningMode } from "@/Application/Providers/Pi/Types/ProviderReasoningMode";
import { Button } from "@/Views/Components/Ui/button";
import { Field, FieldLabel } from "@/Views/Components/Ui/field";
import { Input } from "@/Views/Components/Ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Views/Components/Ui/select";
import { cn } from "@/Views/Lib/Cn/cn";

import { INSPECTOR_FORM_DENSITY } from "../../Models/Editor/Inspector/Config/InspectorFormDensity";

export interface PiProviderModelSettingsProps
{
  readonly model: PiProviderModelSummary;
  readonly onSave: (settings: PiModelSettings) => Promise<void>;
}

const REASONING_MODES: readonly ProviderReasoningMode[] = ["none", "effort", "budget"];

type SettingsSaveState = "idle" | "saving" | "saved" | "error";

export function PiProviderModelSettings({ model, onSave }: PiProviderModelSettingsProps)
{
  const { t } = useTranslation("settings");
  const idPrefix = useId();
  const [contextWindow, setContextWindow] = useState(String(model.contextWindow));
  const [maxOutputTokens, setMaxOutputTokens] = useState(String(model.maxTokens));
  const [mode, setMode] = useState<ProviderReasoningMode>(model.reasoningConfig.mode);
  const [budgetField, setBudgetField] = useState<ProviderReasoningBudgetField>(model.reasoningConfig.budgetField ?? PI_REASONING_DEFAULT_BUDGET_FIELD);
  const [state, setState] = useState<SettingsSaveState>("idle");

  const toLimit = (value: string): number | null => {
    const trimmed = value.trim();

    if (trimmed === "") {
      return null;
    }

    const parsed = Number(trimmed);

    return Number.isFinite(parsed) ? parsed : null;
  };

  const save = (): void => {
    setState("saving");

    void onSave({
      contextWindow: toLimit(contextWindow),
      maxOutputTokens: toLimit(maxOutputTokens),
      reasoning: PiReasoningConfigFactory.fromMode(mode, budgetField),
    }).then(() => setState("saved"), () => setState("error"));
  };

  return (
    <div className={cn("flex flex-col gap-2 rounded-md border bg-muted/30 p-2", INSPECTOR_FORM_DENSITY)} data-testid={`model-settings-${model.id}`}>
      <p className="text-[11px] text-muted-foreground">{t("provider.models.settingsHint")}</p>
      {model.reasoningConfig.source === "detected" && <p className="text-[11px] text-muted-foreground">{t("provider.models.settingsDetectedHint")}</p>}
      <div className="grid grid-cols-2 items-end gap-2">
        <Field>
          <FieldLabel htmlFor={`${idPrefix}-context`}>{t("provider.models.contextWindowLabel")}</FieldLabel>
          <Input
            id={`${idPrefix}-context`}
            type="number"
            inputMode="numeric"
            placeholder={t("provider.models.contextWindowPlaceholder")}
            value={contextWindow}
            onChange={(event) => setContextWindow(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${idPrefix}-output`}>{t("provider.models.maxOutputLabel")}</FieldLabel>
          <Input
            id={`${idPrefix}-output`}
            type="number"
            inputMode="numeric"
            placeholder={t("provider.models.maxOutputPlaceholder")}
            value={maxOutputTokens}
            onChange={(event) => setMaxOutputTokens(event.target.value)}
          />
        </Field>
        <Field className="col-span-2">
          <FieldLabel htmlFor={`${idPrefix}-reasoning`}>{t("provider.models.reasoningModeLabel")}</FieldLabel>
          <Select
            value={mode}
            onValueChange={(value) => {
              const next = REASONING_MODES.find((option) => option === value);

              if (next !== undefined) {
                setMode(next);
              }
            }}
          >
            <SelectTrigger className="w-full" data-testid={`model-reasoning-mode-${model.id}`} id={`${idPrefix}-reasoning`} size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="w-(--radix-select-trigger-width)" position="popper">
              {REASONING_MODES.map((option) => <SelectItem key={option} value={option}>{t(`provider.models.reasoningModes.${option}`)}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
        {mode === "budget" && (
          <Field className="col-span-2">
            <FieldLabel htmlFor={`${idPrefix}-budget-field`}>{t("provider.models.budgetFieldLabel")}</FieldLabel>
            <Select
              value={budgetField}
              onValueChange={(value) => {
                const next = PI_REASONING_BUDGET_FIELDS.find((field) => field === value);

                if (next !== undefined) {
                  setBudgetField(next);
                }
              }}
            >
              <SelectTrigger className="w-full" data-testid={`model-budget-field-${model.id}`} id={`${idPrefix}-budget-field`} size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="w-(--radix-select-trigger-width)" position="popper">
                {PI_REASONING_BUDGET_FIELDS.map((field) => <SelectItem key={field} value={field}>{t(`provider.models.budgetFields.${field}`)}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
        )}
      </div>
      <div className="flex items-center justify-end gap-2">
        {state === "saved" && <span className="text-[11px] text-muted-foreground">{t("provider.models.settingsSaved")}</span>}
        <Button className="h-7 px-2 text-xs" type="button" size="sm" disabled={state === "saving"} onClick={save}>
          {state === "saving" ? t("provider.actions.saving") : t("provider.actions.save")}
        </Button>
      </div>
      {state === "error" && <p role="alert" className="text-xs text-destructive">{t("provider.models.settingsFailed")}</p>}
    </div>
  );
}
