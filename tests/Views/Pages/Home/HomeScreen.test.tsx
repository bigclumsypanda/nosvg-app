// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HomeServiceFactory } from "@/Application/Home/Models/HomeServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { HomeScreen } from "@/Views/Pages/Home/HomeScreen";
import { I18nInitializer } from "@/Views/Translations";

import { renderWithNotifications } from "@test/render-with-notifications";

describe("Home screen", () => {
  it("opens AI settings pages from the rail and the overview, which shows the setup at a glance", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge({ files: {} });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeServiceFactory.create(bridge, persistence);

    const pages = {
      providers: <p>providers page</p>,
      skills: <p>skills page</p>,
      servers: <p>servers page</p>,
      mcpMode: <p>mcp mode page</p>,
      settings: <p>settings page</p>,
      about: <p>about page</p>,
    };

    renderWithNotifications(
      <HomeScreen
        service={service}
        settings={{ pages, status: { readyProviders: 0, models: 0, defaultModel: null, skills: 3, servers: 0, serversOnByDefault: 0, mcpModeRunning: false, mcpModePort: null } }}
      />,
    );

    expect(await screen.findByTestId("home-projects")).toBeInTheDocument();
    expect(screen.getByTestId("home-rail-skills")).toHaveTextContent("3");
    expect(screen.getByTestId("home-rail-servers")).toHaveTextContent("");
    expect(screen.getByTestId("home-overview-model")).toHaveTextContent("Add a provider to chat");

    fireEvent.click(screen.getByTestId("home-overview-mcpMode"));
    expect(await screen.findByText("mcp mode page")).toBeVisible();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Skills" }));

    expect(await screen.findByText("skills page")).toBeVisible();
    service.dispose();
  });
});
