// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { HomeServiceFactory } from "@/Application/Home/Models/HomeServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { AppShell } from "@/Views/Layouts/AppShell";
import { AppInfoContext } from "@/Views/Providers/AppInfo/app-info-context";
import { InterfaceScaleProvider } from "@/Views/Providers/InterfaceScale/interface-scale-provider";
import { NotificationsProvider } from "@/Views/Providers/Notifications/notifications-provider";
import { PersistenceContext } from "@/Views/Providers/Persistence/persistence-context";
import { PreferencesProvider } from "@/Views/Providers/Preferences/preferences-provider";
import { ThemeProvider } from "@/Views/Providers/Theme/theme-provider";
import { I18nInitializer } from "@/Views/Translations";

import { fakeMcpServices } from "@test/Fakes/FakeMcpServices";
import { fakePiAppRuntime } from "@test/Fakes/FakePiAppRuntime";

describe("AppShell Home surface", () => {
  it("renders the Home surface with its section rail", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge({ files: {} });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const homeService = HomeServiceFactory.create(bridge, persistence);
    const preferences = PreferencesServiceFactory.create(persistence.preferences);
    await preferences.setOnboarding({ welcomeTour: 1, firstRunSetup: true });

    const { unmount } = render(
      <AppInfoContext.Provider
        value={{
          name: "NoSVG",
          version: "0.1.0",
          tauriVersion: "2.0.0",
          platform: "linux",
          arch: "x86_64",
        }}
      >
        <PersistenceContext.Provider value={{ persistence, state: persistence.state }}>
          <PreferencesProvider preferences={preferences}>
            <ThemeProvider preferences={preferences} initialMode="system">
              <InterfaceScaleProvider bridge={bridge} preferences={preferences} initialScale={1}>
                <NotificationsProvider>
                  <AppShell
                    bridge={bridge}
                    homeService={homeService}
                    piRuntime={fakePiAppRuntime([])}
                    mcpServices={fakeMcpServices()}
                  />
                </NotificationsProvider>
              </InterfaceScaleProvider>
            </ThemeProvider>
          </PreferencesProvider>
        </PersistenceContext.Provider>
      </AppInfoContext.Provider>,
    );

    await screen.findByTestId("home-screen");
    const titleBar = screen.getByText("NoSVG").closest("header");
    expect(titleBar?.querySelector('img[src="/logo.png"]')).not.toBeNull();
    expect(screen.getByRole("navigation", { name: "Home sections" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Maximize" })).toBeInTheDocument();
    const themeButton = screen.getByRole("button", { name: "Switch to Dark theme" });
    fireEvent.click(themeButton);
    await waitFor(() => expect(screen.getByRole("button", { name: "Switch to Light theme" })).toBeInTheDocument());
    expect(bridge.windowState.maximized).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Error log" }));
    expect(await screen.findByTestId("log-viewer-dialog")).toBeInTheDocument();

    unmount();
    homeService.dispose();
    await persistence.close();
  });

  it("opens project settings in the workspace without leaving a dirty project", async () => {
    I18nInitializer.setup("en");
    const canvasContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const bridge = new MockNativeBridge({ files: {} });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const homeService = HomeServiceFactory.create(bridge, persistence);
    const preferences = PreferencesServiceFactory.create(persistence.preferences);
    await preferences.setOnboarding({ welcomeTour: 1, firstRunSetup: true });

    const { unmount } = render(
      <AppInfoContext.Provider
        value={{
          name: "NoSVG",
          version: "0.1.0",
          tauriVersion: "2.0.0",
          platform: "linux",
          arch: "x86_64",
        }}
      >
        <PersistenceContext.Provider value={{ persistence, state: persistence.state }}>
          <PreferencesProvider preferences={preferences}>
            <ThemeProvider preferences={preferences} initialMode="system">
              <InterfaceScaleProvider bridge={bridge} preferences={preferences} initialScale={1}>
                <NotificationsProvider>
                  <AppShell
                    bridge={bridge}
                    homeService={homeService}
                    piRuntime={fakePiAppRuntime([])}
                    mcpServices={fakeMcpServices()}
                  />
                </NotificationsProvider>
              </InterfaceScaleProvider>
            </ThemeProvider>
          </PreferencesProvider>
        </PersistenceContext.Provider>
      </AppInfoContext.Provider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "New project" }));
    fireEvent.change(screen.getByLabelText("Project name"), { target: { value: "Site" } });
    fireEvent.click(screen.getByRole("button", { name: "Create project" }));

    const toolbar = await screen.findByTestId("editor-toolbar");
    await waitFor(() => expect(bridge.windowState.maximized).toBe(true));
    expect(within(toolbar).getByTestId("editor-toolbar-pack-name")).toHaveTextContent("Pack 1");
    expect(within(toolbar).getByTestId("editor-toolbar-frame-name")).toHaveTextContent("Frame 1");

    const sidebar = screen.getByTestId("workspace-sidebar");
    fireEvent.click(within(sidebar).getByRole("button", { name: "Rename pack" }));
    const packNameInput = within(sidebar).getAllByRole("textbox", { name: "Pack name" }).find((input) => (input as HTMLInputElement).value === "Pack 1");

    if (packNameInput === undefined) {
      throw new Error("expected active pack rename input");
    }

    fireEvent.change(packNameInput, { target: { value: "Icons" } });
    fireEvent.submit(packNameInput.closest("form") as HTMLFormElement);
    await waitFor(() => expect(within(toolbar).getByTestId("editor-toolbar-pack-name")).toHaveTextContent("Icons"));

    const frameNameInput = screen.getByLabelText("Frame name");
    fireEvent.change(frameNameInput, { target: { value: "Landing hero" } });
    fireEvent.blur(frameNameInput);
    await waitFor(() => expect(within(toolbar).getByTestId("editor-toolbar-frame-name")).toHaveTextContent("Landing hero"));

    fireEvent.keyDown(within(toolbar).getByRole("button", { name: /switch project/i }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Project settings…", hidden: true }));

    expect(await screen.findByTestId("project-settings-panel")).toBeInTheDocument();
    expect(screen.getByTestId("workspace-tab-project")).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("dialog", { name: /unsaved/i })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Frame name")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByTestId("workspace-tab-settings"), { button: 0 });
    expect(await screen.findByTestId("settings-panel")).toBeInTheDocument();
    expect(screen.queryByTestId("project-settings-panel")).not.toBeInTheDocument();

    fireEvent.mouseDown(screen.getByTestId("workspace-tab-canvas"), { button: 0 });
    await waitFor(() => expect(screen.queryByTestId("settings-panel")).not.toBeInTheDocument());
    expect(screen.getByTestId("workspace-tab-canvas")).toHaveAttribute("aria-selected", "true");

    unmount();
    canvasContext.mockRestore();
    homeService.dispose();
    await persistence.close();
  });
});
