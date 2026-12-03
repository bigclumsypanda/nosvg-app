import type { ResolvedTheme } from "@/Application/Preferences/Types/ResolvedTheme";
import type { ThemeMode } from "@/Application/Preferences/Types/ThemeMode";

export interface ThemeContextValue
{
  readonly mode: ThemeMode;
  readonly resolvedTheme: ResolvedTheme;
  setTheme(this: void, mode: ThemeMode): void;
}
