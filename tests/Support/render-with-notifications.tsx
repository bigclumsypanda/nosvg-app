import { render, type RenderResult } from "@testing-library/react";
import type { ReactElement } from "react";

import { NotificationsProvider } from "@/Views/Providers/Notifications/notifications-provider";
import type { ThemeContextValue } from "@/Views/Providers/Theme/Interfaces/ThemeContextValue";
import { ThemeContext } from "@/Views/Providers/Theme/theme-context";

const LIGHT_THEME: ThemeContextValue = {
  mode: "light",
  resolvedTheme: "light",
  setTheme: () => undefined,
};

export function renderWithNotifications(ui: ReactElement): RenderResult
{
  return render(
    <ThemeContext.Provider value={LIGHT_THEME}>
      <NotificationsProvider>{ui}</NotificationsProvider>
    </ThemeContext.Provider>,
  );
}
