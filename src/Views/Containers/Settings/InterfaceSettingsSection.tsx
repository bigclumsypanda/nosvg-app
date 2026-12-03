import { Palette, RotateCcw, Signpost } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { DEFAULT_INTERFACE_SCALE, INTERFACE_SCALE_RANGE } from "@/Application/Preferences/Config/InterfaceScaleConfig";
import { THEME_MODES } from "@/Application/Preferences/Config/ThemeModes";
import { PreferenceValueValidator } from "@/Application/Preferences/Models/PreferenceValueValidator";
import { PageSection } from "@/Views/Components/App/PageSection";
import { SettingRow } from "@/Views/Components/App/SettingRow";
import { Button } from "@/Views/Components/Ui/button";
import { Slider } from "@/Views/Components/Ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/Views/Components/Ui/toggle-group";
import { useInterfaceScale } from "@/Views/Providers/InterfaceScale/interface-scale-context";
import { useTheme } from "@/Views/Providers/Theme/theme-context";
import { useWelcomeTour } from "@/Views/Providers/WelcomeTour/welcome-tour-context";

export function InterfaceSettingsSection()
{
  const { t } = useTranslation();
  const { mode, setTheme } = useTheme();
  const { scale, setScale } = useInterfaceScale();
  const tour = useWelcomeTour();
  const [draftScale, setDraftScale] = useState(scale);
  const percent = Math.round(draftScale * 100);

  useEffect(() => {
    setDraftScale(scale);
  }, [scale]);

  const applyScale = (value: number | undefined): void => {
    if (!PreferenceValueValidator.isInterfaceScale(value)) {
      return;
    }

    setScale(value);
  };

  return (
    <PageSection description={t("settings:subtitle")} icon={Palette} title={t("settings:interfaceTitle")}>
      <SettingRow description={t("settings:theme.description")} label={t("settings:theme.label")} labelId="settings-theme-label">
        <ToggleGroup
          aria-labelledby="settings-theme-label"
          className="w-72"
          data-testid="settings-theme"
          size="sm"
          type="single"
          value={mode}
          variant="outline"
          onValueChange={(value) => {
            if (PreferenceValueValidator.isThemeMode(value)) {
              setTheme(value);
            }
          }}
        >
          {THEME_MODES.map((themeMode) => (
            <ToggleGroupItem key={themeMode} className="h-8 flex-1 px-3" data-testid={`settings-theme-${themeMode}`} value={themeMode}>
              {t(`settings:theme.options.${themeMode}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </SettingRow>
      <SettingRow description={t("settings:scale.description")} label={t("settings:scale.label")}>
        <div className="flex w-72 flex-col gap-1">
          <div className="flex items-center justify-end gap-1">
            <span className="text-sm tabular-nums text-muted-foreground" data-testid="settings-scale-value">{t("settings:scale.value", { percent })}</span>
            <Button
              aria-label={t("settings:scale.reset")}
              className="size-7"
              disabled={scale === DEFAULT_INTERFACE_SCALE}
              size="icon"
              title={t("settings:scale.reset")}
              variant="ghost"
              onClick={() => setScale(DEFAULT_INTERFACE_SCALE)}
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
            </Button>
          </div>
          <Slider
            aria-label={t("settings:scale.label")}
            aria-valuetext={t("settings:scale.value", { percent })}
            className="py-1.5"
            data-testid="settings-scale"
            max={INTERFACE_SCALE_RANGE.max}
            min={INTERFACE_SCALE_RANGE.min}
            step={INTERFACE_SCALE_RANGE.step}
            value={[draftScale]}
            onValueChange={([value]) => setDraftScale(value ?? scale)}
            onValueCommit={([value]) => applyScale(value)}
          />
        </div>
      </SettingRow>
      {tour !== null && (
        <SettingRow description={t("settings:welcomeTour.description")} label={t("settings:welcomeTour.label")}>
          <Button data-testid="settings-welcome-tour" size="sm" variant="outline" onClick={tour.open}>
            <Signpost aria-hidden="true" className="size-3.5" />
            {t("settings:welcomeTour.open")}
          </Button>
        </SettingRow>
      )}
    </PageSection>
  );
}
