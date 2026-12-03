// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

import { usePersistence } from "@/Views/Providers/Persistence/persistence-context";
import { PersistenceProvider } from "@/Views/Providers/Persistence/persistence-provider";

function PersistenceDiagnostic()
{
  const { state } = usePersistence();

  return <output data-testid="persistence-state">{state.detail ?? state.kind}</output>;
}

describe("PersistenceProvider", () => {
  it("initializes the shared store without blocking the shell and exposes a failure diagnostic", async () => {
    const bridge = new MockNativeBridge();
    bridge.failWith = new Error("database is locked");
    const persistence = DatabaseServiceFactory.create(bridge);

    render(
      <PersistenceProvider persistence={persistence}>
        <div>file-backed shell</div>
        <PersistenceDiagnostic />
      </PersistenceProvider>,
    );

    expect(screen.getByText("file-backed shell")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId("persistence-state")).toHaveTextContent("database is locked");
    });

    expect(screen.getByTestId("persistence-state")).toHaveTextContent("Artwork is unaffected");
  });

  it("closes the shared connection best-effort when the window is hidden", async () => {
    const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
    const close = vi.spyOn(persistence, "close");

    render(
      <PersistenceProvider persistence={persistence}>
        <PersistenceDiagnostic />
      </PersistenceProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("persistence-state")).toHaveTextContent("ready");
    });

    window.dispatchEvent(new Event("pagehide"));

    await waitFor(() => {
      expect(close).toHaveBeenCalledTimes(1);
    });
  });
});
