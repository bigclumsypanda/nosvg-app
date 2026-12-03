import { useTranslation } from "react-i18next";

import { LOCAL_SERVER_ADDRESSES, PROVIDER_PRESETS, SERVER_PROVIDER_PRESET } from "@/Application/Providers/Config/ProviderPresetsConfig";
import type { ProviderPreset } from "@/Application/Providers/Interfaces/ProviderPreset";
import { cn } from "@/Views/Lib/Cn/cn";

import { ProviderMark } from "./ProviderMark";

interface PiProviderPickerProps
{
  readonly onChoose: (preset: ProviderPreset) => void;
}

export function PiProviderPicker({ onChoose }: PiProviderPickerProps)
{
  const { t } = useTranslation("settings");

  const tile = (preset: ProviderPreset, wide = false) => (
    <button
      key={preset.id}
      className={cn(
        "flex min-w-0 items-start gap-2.5 rounded-md border bg-background/60 p-2.5 text-left transition-colors hover:border-primary/40 hover:bg-accent/50",
        wide && "@lg/provider-picker:col-span-2",
      )}
      data-testid={`provider-preset-${preset.id}`}
      type="button"
      onClick={() => onChoose(preset)}
    >
      <ProviderMark preset={preset} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-sm font-medium">{preset.id === SERVER_PROVIDER_PRESET.id ? t("provider.form.serverTitle") : preset.name}</span>
          <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{preset.signIn.map((way) => t(`provider.signIn.${way}`)).join(" · ")}</span>
        </span>
        <span className="line-clamp-2 text-xs text-muted-foreground">
          {t(`provider.presets.${preset.id}.description`, { servers: LOCAL_SERVER_ADDRESSES.map((server) => server.name).join(", ") })}
        </span>
      </span>
    </button>
  );

  return (
    <div className="@container/provider-picker flex flex-col gap-2">
      <p className="text-xs text-muted-foreground">{t("provider.form.chooseHint")}</p>
      <div className="grid gap-2 @lg/provider-picker:grid-cols-2 @3xl/provider-picker:grid-cols-3">
        {PROVIDER_PRESETS.map((preset) => tile(preset))}
        {tile(SERVER_PROVIDER_PRESET, true)}
      </div>
    </div>
  );
}
