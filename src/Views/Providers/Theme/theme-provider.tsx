import { useCallback, useEffect, useMemo, useState } from "react";

import type { ResolvedTheme } from "@/Application/Preferences/Types/ResolvedTheme";
import type { ThemeMode } from "@/Application/Preferences/Types/ThemeMode";

import { type ThemeContextValue } from "./Interfaces/ThemeContextValue";
import { type ThemeProviderProps } from "./Interfaces/ThemeProviderProps";
import { ThemeController } from "./Models/ThemeController";
import { ThemeContext } from "./theme-context";

export function ThemeProvider({ preferences, initialMode, children }: ThemeProviderProps)
{
  const [mode, setMode] = useState<ThemeMode>(initialMode);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => ThemeController.resolve(initialMode, ThemeController.systemPrefersDark()));

  useEffect(() => {
    setResolvedTheme(ThemeController.apply(mode));

    if (mode !== "system") {
      return;
    }

    const query = ThemeController.createSystemColorSchemeQuery();
    const onChange = (): void => setResolvedTheme(ThemeController.apply("system"));
    query.addEventListener("change", onChange);

    return () => query.removeEventListener("change", onChange);
  }, [mode]);

  const setTheme = useCallback((next: ThemeMode): void => {
    setMode(next);

    void preferences.setThemeMode(next).catch((error) => {
      console.warn("[nosvg] failed to persist theme preference", error);
    });
  }, [preferences]);

  const value = useMemo<ThemeContextValue>(() => ({ mode, resolvedTheme, setTheme }), [mode, resolvedTheme, setTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
