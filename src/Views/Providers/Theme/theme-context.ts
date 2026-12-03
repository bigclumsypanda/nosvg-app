import { createContext, useContext } from "react";

import { type ThemeContextValue } from "./Interfaces/ThemeContextValue";

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue
{
  const context = useContext(ThemeContext);

  if (context === null) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }

  return context;
}
