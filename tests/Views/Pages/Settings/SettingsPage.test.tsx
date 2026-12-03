// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StructuredLoggerFactory } from "@/Application/Diagnostics/Models/StructuredLoggerFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

import { SettingsPage } from "@/Views/Pages/Settings/SettingsPage";
import { InterfaceScaleProvider } from "@/Views/Providers/InterfaceScale/interface-scale-provider";
import { PreferencesProvider } from "@/Views/Providers/Preferences/preferences-provider";
import { ThemeProvider } from "@/Views/Providers/Theme/theme-provider";
import { I18nInitializer } from "@/Views/Translations";

async function readyPreferences(): Promise<{
  preferences: PreferencesService;
  bridge: MockNativeBridge;
}>
{
  const bridge = new MockNativeBridge();
  const persistence = DatabaseServiceFactory.create(bridge);
  const state = await persistence.init();
  expect(state.kind).toBe("ready");

  return { preferences: PreferencesServiceFactory.create(persistence.preferences), bridge };
}

function renderPanel(preferences: PreferencesService, bridge: MockNativeBridge): void
{
  render(
    <PreferencesProvider preferences={preferences}>
      <ThemeProvider preferences={preferences} initialMode="system">
        <InterfaceScaleProvider bridge={bridge} preferences={preferences} initialScale={1}>
          <SettingsPage bridge={bridge} />
        </InterfaceScaleProvider>
      </ThemeProvider>
    </PreferencesProvider>,
  );
}

describe("SettingsPage — notifications", () => {
  async function renderNotificationsPanel(): Promise<{ preferences: PreferencesService; bridge: MockNativeBridge }>
  {
    await I18nInitializer.apply("en");
    const { preferences, bridge } = await readyPreferences();

    renderPanel(preferences, bridge);

    return { preferences, bridge };
  }

  it("renders the notifications section after the theme with quiet defaults", async () => {
    await renderNotificationsPanel();

    expect(screen.getByRole("heading", { name: "Notifications" })).toBeInTheDocument();

    const master = screen.getByRole("switch", { name: "Agent announcements" });
    const system = screen.getByRole("switch", { name: "System notification" });
    const sound = screen.getByRole("switch", { name: "Sound" });

    expect(master).toBeChecked();
    expect(system).toBeChecked();
    expect(sound).not.toBeChecked();
  });

  it("persists the sound channel toggle", async () => {
    const { preferences } = await renderNotificationsPanel();

    fireEvent.click(screen.getByRole("switch", { name: "Sound" }));

    await waitFor(async () => {
      expect((await preferences.getAgentNotifications()).sound).toBe(true);
    });

    expect(screen.getByRole("switch", { name: "Sound" })).toBeChecked();
  });

  it("requests the OS permission when the system channel is enabled", async () => {
    const { bridge } = await renderNotificationsPanel();

    fireEvent.click(screen.getByRole("switch", { name: "System notification" }));
    fireEvent.click(screen.getByRole("switch", { name: "System notification" }));

    await waitFor(() => {
      expect(bridge.calls).toContain("ensureSystemNotificationPermission");
    });
  });

  it("disabling the master switch locks both channels", async () => {
    const { preferences } = await renderNotificationsPanel();

    fireEvent.click(screen.getByRole("switch", { name: "Agent announcements" }));

    await waitFor(async () => {
      expect((await preferences.getAgentNotifications()).enabled).toBe(false);
    });

    expect(screen.getByRole("switch", { name: "System notification" })).toBeDisabled();
    expect(screen.getByRole("switch", { name: "Sound" })).toBeDisabled();
    expect(screen.getByText("Announcements are off: runs finish silently.")).toBeInTheDocument();
  });
});

describe("SettingsPage — theme", () => {
  it("applies and persists an explicit theme mode", async () => {
    const { preferences, bridge } = await readyPreferences();
    renderPanel(preferences, bridge);

    expect(await preferences.getThemeMode()).toBe("system");

    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));

    await waitFor(() => {
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });

    await waitFor(async () => {
      expect(await preferences.getThemeMode()).toBe("dark");
    });

    fireEvent.click(screen.getByRole("radio", { name: "Light" }));

    await waitFor(() => {
      expect(document.documentElement.classList.contains("dark")).toBe(false);
    });

    await waitFor(async () => {
      expect(await preferences.getThemeMode()).toBe("light");
    });
  });

  it("zooms the interface as soon as the scale is committed and persists it", async () => {
    const { preferences, bridge } = await readyPreferences();
    renderPanel(preferences, bridge);

    fireEvent.keyDown(screen.getByRole("slider", { name: "Interface scale" }), { key: "ArrowRight" });

    expect(bridge.calls).toContain("setWebviewZoom:1.05");
    expect(screen.getByTestId("settings-scale-value")).toHaveTextContent("105%");

    await waitFor(async () => {
      expect(await preferences.getInterfaceScale()).toBe(1.05);
    });
  });

  it("offers a user-triggered sanitized diagnostics export", async () => {
    const { preferences, bridge } = await readyPreferences();
    bridge.nextDiagnosticsPick = { path: "/tmp/nosvg-diagnostics.json" };
    StructuredLoggerFactory.applicationLogger.clear();

    StructuredLoggerFactory.applicationLogger.log("warn", "provider.failure", {
      authorization: "Bearer sk-secret-token",
      apiKey: "sk-secret-token",
      prompt: "draw a private house",
      references: ["/private/reference.png"],
    });

    try {
      renderPanel(preferences, bridge);

      fireEvent.click(screen.getByRole("button", { name: "Export diagnostics" }));

      await waitFor(() => {
        expect(screen.getByText("Diagnostics bundle saved.")).toBeInTheDocument();
      });

      expect(bridge.calls).toContain("exportDiagnostics");
      expect(bridge.exportedDiagnostics).not.toBeNull();
      expect(bridge.exportedDiagnostics).not.toContain("sk-secret-token");
      expect(bridge.exportedDiagnostics).not.toContain("draw a private house");
      expect(bridge.exportedDiagnostics).not.toContain("/private/reference.png");
      expect(bridge.exportedDiagnostics).toContain("[REDACTED]");
    } finally {
      StructuredLoggerFactory.applicationLogger.clear();
    }
  });

  it("stays idle when the user cancels the diagnostics save dialog", async () => {
    const { preferences, bridge } = await readyPreferences();
    bridge.nextDiagnosticsPick = null;

    renderPanel(preferences, bridge);

    fireEvent.click(screen.getByRole("button", { name: "Export diagnostics" }));

    await waitFor(() => {
      expect(bridge.calls).toContain("exportDiagnostics");
    });

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Export diagnostics" })).not.toBeDisabled();
    });

    expect(screen.queryByText("Diagnostics bundle saved.")).not.toBeInTheDocument();
    expect(screen.queryByText("Diagnostics could not be exported.")).not.toBeInTheDocument();
  });
});
