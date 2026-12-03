import type { ResolvedTheme } from "@/Application/Preferences/Types/ResolvedTheme";
import type { ThemeMode } from "@/Application/Preferences/Types/ThemeMode";

import { SYSTEM_COLOR_SCHEME_QUERY } from "../Config/SystemColorSchemeQuery";

export class ThemeController
{
  static systemPrefersDark(): boolean
  {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }

    return window.matchMedia(SYSTEM_COLOR_SCHEME_QUERY).matches;
  }

  static createSystemColorSchemeQuery(): MediaQueryList
  {
    return window.matchMedia(SYSTEM_COLOR_SCHEME_QUERY);
  }

  static resolve(mode: ThemeMode, prefersDark: boolean): ResolvedTheme
  {
    if (mode !== "system") {
      return mode;
    }

    if (prefersDark) {
      return "dark";
    }

    return "light";
  }

  static apply(mode: ThemeMode): ResolvedTheme
  {
    const resolved = ThemeController.resolve(mode, ThemeController.systemPrefersDark());
    document.documentElement.classList.toggle("dark", resolved === "dark");

    return resolved;
  }
}
