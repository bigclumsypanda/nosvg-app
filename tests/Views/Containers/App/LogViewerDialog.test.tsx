// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { StructuredLoggerFactory } from "@/Application/Diagnostics/Models/StructuredLoggerFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { LogViewerDialog } from "@/Views/Containers/App/LogViewerDialog";
import { PreferencesProvider } from "@/Views/Providers/Preferences/preferences-provider";
import { ThemeProvider } from "@/Views/Providers/Theme/theme-provider";
import { I18nInitializer } from "@/Views/Translations";

afterEach(() => {
  StructuredLoggerFactory.applicationLogger.clear();
});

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

function renderViewer(preferences: PreferencesService, bridge?: MockNativeBridge): void
{
  render(
    <PreferencesProvider preferences={preferences}>
      <ThemeProvider preferences={preferences} initialMode="system">
        <LogViewerDialog bridge={bridge} providerRegistry={undefined} onClose={() => undefined} />
      </ThemeProvider>
    </PreferencesProvider>,
  );
}

describe("LogViewerDialog", () => {
  it("shows warnings and errors with messages and hides info entries", async () => {
    I18nInitializer.setup("en");
    const { preferences } = await readyPreferences();
    StructuredLoggerFactory.applicationLogger.error("viewer.boom", new Error("kaboom"));
    StructuredLoggerFactory.applicationLogger.log("warn", "viewer.hmm", { message: "careful" });
    StructuredLoggerFactory.applicationLogger.log("info", "viewer.noise", { message: "routine" });
    renderViewer(preferences);

    const viewer = screen.getByTestId("log-viewer-dialog");
    expect(within(viewer).getByText("viewer.boom")).toBeInTheDocument();
    expect(within(viewer).getByText("kaboom")).toBeInTheDocument();
    expect(within(viewer).getByText("Error")).toBeInTheDocument();
    expect(within(viewer).getByText("viewer.hmm")).toBeInTheDocument();
    expect(within(viewer).getByText("Warning")).toBeInTheDocument();
    expect(within(viewer).queryByText("viewer.noise")).not.toBeInTheDocument();
    expect(within(viewer).queryByRole("button", { name: "Export diagnostics" })).not.toBeInTheDocument();
  });

  it("reports an empty log", async () => {
    I18nInitializer.setup("en");
    const { preferences } = await readyPreferences();
    renderViewer(preferences);

    expect(screen.getByTestId("log-viewer-dialog")).toHaveTextContent("No errors logged.");
  });

  it("shares the diagnostics bundle through the export action", async () => {
    I18nInitializer.setup("en");
    const { preferences, bridge } = await readyPreferences();
    bridge.nextDiagnosticsPick = { path: "/tmp/nosvg-diagnostics.json" };
    StructuredLoggerFactory.applicationLogger.error("viewer.exported", new Error("shared"));
    renderViewer(preferences, bridge);

    fireEvent.click(screen.getByRole("button", { name: "Export diagnostics" }));

    await waitFor(() => expect(bridge.calls).toContain("exportDiagnostics"));
    await waitFor(() => expect(screen.getByText("Diagnostics bundle saved.")).toBeInTheDocument());
  });
});
