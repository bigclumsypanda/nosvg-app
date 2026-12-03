import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { AppUpdateService } from "@/Application/Updates/Models/AppUpdateService";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { AppUpdateIndicator } from "@/Views/Containers/App/AppUpdateIndicator";
import { AppUpdatesProvider } from "@/Views/Providers/Updates/app-updates-provider";
import { I18nInitializer } from "@/Views/Translations";
import { renderWithNotifications } from "@test/render-with-notifications";

describe("AppUpdateIndicator", () => {
  it("stays hidden until a release is downloaded, then shows its notes and restarts only on request", async () => {
    await I18nInitializer.apply("en");
    const bridge = new MockNativeBridge();
    const persistence = DatabaseServiceFactory.create(new MockNativeBridge());

    await persistence.init();

    bridge.nextAppUpdateCheck = {
      status: "available",
      currentVersion: "8.0.0",
      version: "8.0.1",
      notes: "- Sharper [previews](https://example.com/notes)",
      publishedAt: null,
      installMode: "automatic",
    };

    const service = new AppUpdateService({ port: bridge, preferences: PreferencesServiceFactory.create(persistence.preferences) });

    renderWithNotifications(
      <AppUpdatesProvider browser={bridge} service={service}>
        <AppUpdateIndicator browser={bridge} />
      </AppUpdatesProvider>,
    );

    expect(screen.queryByTestId("app-update-indicator")).not.toBeInTheDocument();

    await act(() => service.check());
    expect(screen.getAllByRole("button", { name: "Restart to update" })).toHaveLength(2);
    fireEvent.click(screen.getByTestId("app-update-indicator"));

    const popover = await screen.findByTestId("app-update-popover");

    expect(popover).toHaveTextContent("Version 8.0.1 is ready to install");
    expect(bridge.appUpdateInstalled).toBe(false);

    fireEvent.click(screen.getByRole("link", { name: "previews" }));
    fireEvent.click(screen.getByTestId("app-update-action-install"));

    await waitFor(() => expect(bridge.appUpdateInstalled).toBe(true));
    expect(bridge.openedExternalUrls).toEqual(["https://example.com/notes"]);
  });

  it("offers a release it found with automatic updates off, and downloads it on request", async () => {
    await I18nInitializer.apply("en");
    const bridge = new MockNativeBridge();
    const persistence = DatabaseServiceFactory.create(new MockNativeBridge());

    await persistence.init();
    bridge.nextAppUpdateCheck = { status: "available", currentVersion: "8.0.0", version: "8.0.2", notes: "", publishedAt: null, installMode: "automatic" };

    const service = new AppUpdateService({ port: bridge, preferences: PreferencesServiceFactory.create(persistence.preferences) });

    await service.setAutomatic(false);

    renderWithNotifications(
      <AppUpdatesProvider browser={bridge} service={service}>
        <AppUpdateIndicator browser={bridge} />
      </AppUpdatesProvider>,
    );

    await act(() => service.check());
    expect(await screen.findByText("NoSVG 8.0.2 is available.")).toBeInTheDocument();
    expect(bridge.calls).not.toContain("downloadAppUpdate");

    fireEvent.click(screen.getByRole("button", { name: "Download" }));

    expect(await screen.findByText("NoSVG 8.0.2 is ready to install.")).toBeInTheDocument();
  });
});
