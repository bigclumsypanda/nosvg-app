// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { InitialPreferencesLoader } from "@/Application/Preferences/Models/InitialPreferencesLoader";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { AppBootstrap } from "@/Views/Layouts/AppBootstrap";
import { ErrorBoundary } from "@/Views/Layouts/ErrorBoundary";
import { WELCOME_TOUR_VERSION } from "@/Views/Models/App/Config/WelcomeTourConfig";
import { I18nInitializer } from "@/Views/Translations";

import { fakeMcpServices } from "@test/Fakes/FakeMcpServices";
import { fakePiAppRuntime } from "@test/Fakes/FakePiAppRuntime";

function bootstrapProps(bridge: MockNativeBridge, env: Readonly<Record<string, string | undefined>> = {})
{
  const persistence = DatabaseServiceFactory.create(bridge);
  const preferences = PreferencesServiceFactory.create(persistence.preferences);

  return {
    env,
    bridge,
    persistence,
    preferences,
    piRuntime: fakePiAppRuntime(),
    mcpServices: fakeMcpServices(),
    initialThemeMode: "system" as const,
    initialInterfaceScale: 1,
  };
}

describe("AppBootstrap", () => {
  it("owns one non-fatal persistence initialization after native startup", async () => {
    const bridge = new MockNativeBridge();
    const props = bootstrapProps(bridge);

    render(<AppBootstrap {...props} />);

    expect(await screen.findByTestId("home-screen")).toBeInTheDocument();

    await waitFor(() => {
      expect(props.persistence.state.kind).toBe("ready");
    });

    expect(bridge.calls.filter((call) => call === "load")).toHaveLength(1);
  });

  it("greets the very first start with the welcome tour over the start screen", async () => {
    const bridge = new MockNativeBridge();

    render(
      <StrictMode>
        <AppBootstrap {...bootstrapProps(bridge)} />
      </StrictMode>,
    );

    expect(await screen.findByTestId("welcome-tour")).toBeInTheDocument();
    expect(screen.getByTestId("home-screen")).toBeInTheDocument();
    expect(screen.getByTestId("welcome-tour-next")).toHaveTextContent("Next");
  });

  it("renders a diagnosable fallback when frontend configuration is invalid", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const bridge = new MockNativeBridge();

    render(
      <ErrorBoundary>
        <AppBootstrap {...bootstrapProps(bridge, { VITE_PROVIDER_TOKEN: "not-rendered" })} />
      </ErrorBoundary>,
    );

    expect(screen.getByTestId("error-boundary")).toBeInTheDocument();
    expect(screen.getByText(/unsupported frontend environment variables/)).toBeInTheDocument();
    expect(screen.queryByText("The editor, layer tree and chat arrive in later milestones.")).not.toBeInTheDocument();

    consoleSpy.mockRestore();
  });

  it("renders the FIRST paint in the persisted locale after a restart", async () => {
    const bridge = new MockNativeBridge();
    const firstPersistence = DatabaseServiceFactory.create(bridge);
    await firstPersistence.init();
    const firstPreferences = PreferencesServiceFactory.create(firstPersistence.preferences);
    await firstPreferences.setLocale("en");
    await firstPreferences.setOnboarding({ welcomeTour: WELCOME_TOUR_VERSION });

    const restartedPersistence = DatabaseServiceFactory.create(bridge);
    await restartedPersistence.init();
    const initial = await InitialPreferencesLoader.load(PreferencesServiceFactory.create(restartedPersistence.preferences));
    expect(initial.locale).toBe("en");

    I18nInitializer.setup(initial.locale);

    render(
      <AppBootstrap
        env={{}}
        bridge={bridge}
        persistence={restartedPersistence}
        preferences={PreferencesServiceFactory.create(restartedPersistence.preferences)}
        piRuntime={fakePiAppRuntime()}
        mcpServices={fakeMcpServices()}
        initialThemeMode={initial.themeMode}
        initialInterfaceScale={initial.interfaceScale}
      />,
    );

    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open project" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Projects" })).toHaveAttribute("aria-selected", "true");
  });
});
