import { Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { useTheme } from "@/Views/Providers/Theme/theme-context";

export function ThemeMenu()
{
  const { t } = useTranslation();
  const { resolvedTheme, setTheme } = useTheme();
  const targetTheme = resolvedTheme === "dark" ? "light" : "dark";
  const TargetIcon = targetTheme === "dark" ? Moon : Sun;
  const label = t("app:theme.switchTo", { theme: t(`settings:theme.options.${targetTheme}`) });

  return (
    <Button aria-label={label} className="size-8" size="icon" title={label} type="button" variant="ghost" onClick={() => setTheme(targetTheme)}>
      <TargetIcon aria-hidden="true" />
    </Button>
  );
}
