import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { SUPPORT_PLATFORMS } from "@/Views/Models/About/Config/SupportPlatforms";
import { AboutPage } from "@/Views/Pages/About/AboutPage";
import { PreferencesProvider } from "@/Views/Providers/Preferences/preferences-provider";
import { I18nInitializer } from "@/Views/Translations";

async function renderAbout(bridge: MockNativeBridge): Promise<void>
{
  await I18nInitializer.apply("en");
  const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
  await persistence.init();

  render(
    <PreferencesProvider preferences={PreferencesServiceFactory.create(persistence.preferences)}>
      <AboutPage appVersion="0.4.2" bridge={bridge} />
    </PreferencesProvider>,
  );
}

describe("AboutPage", () => {
  it("shows the live version and opens the bundled license and the error log", async () => {
    await renderAbout(new MockNativeBridge());

    expect(screen.getByTestId("about-legal-version")).toHaveTextContent("0.4.2 Beta");
    expect(screen.getByText("© 2026 Andrii Plaksin. Released under the MIT License.")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("about-legal-license"));
    const viewer = await screen.findByTestId("legal-document-dialog");
    await waitFor(() => expect(viewer).toHaveTextContent("MIT License"));

    fireEvent.keyDown(viewer, { key: "Escape" });
    fireEvent.click(screen.getByTestId("about-legal-errors"));
    expect(await screen.findByTestId("log-viewer-dialog")).toBeInTheDocument();
  });

  it("opens every support platform in the system browser, over https", async () => {
    const bridge = new MockNativeBridge();
    await renderAbout(bridge);

    for (const platform of SUPPORT_PLATFORMS) {
      fireEvent.click(screen.getByTestId(`support-${platform.id}`));
    }

    await waitFor(() => expect(bridge.openedExternalUrls).toEqual(SUPPORT_PLATFORMS.map((platform) => platform.url)));
    expect(bridge.openedExternalUrls.every((url) => url.startsWith("https://"))).toBe(true);
  });

  it("offers the address when the browser cannot be opened", async () => {
    const bridge = new MockNativeBridge();
    bridge.failWith = new Error("no browser");
    await renderAbout(bridge);

    fireEvent.click(screen.getByTestId("support-kofi"));

    expect(await screen.findByRole("alert")).toHaveTextContent("https://ko-fi.com/skystm");
  });
});
