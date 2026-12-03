// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

import { StartupGate } from "@/Views/Layouts/StartupGate";

describe("StartupGate", () => {
  it("renders the shell once startup is ready", async () => {
    render(
      <StartupGate bridge={new MockNativeBridge()}>
        <div>shell-content</div>
      </StartupGate>,
    );

    expect(await screen.findByText("shell-content")).toBeInTheDocument();
  });

  it("shows a diagnosable error panel when a native health check fails", async () => {
    const bridge = new MockNativeBridge({
      health: { ok: false, checks: [{ id: "app-data-dir", ok: false, detail: "disk full" }] },
    });

    render(
      <StartupGate bridge={bridge}>
        <div>shell-content</div>
      </StartupGate>,
    );

    expect(await screen.findByTestId("startup-failed")).toBeInTheDocument();
    expect(screen.getByText("Startup failed")).toBeInTheDocument();
    expect(screen.getByText(/disk full/)).toBeInTheDocument();
    expect(screen.queryByText("shell-content")).not.toBeInTheDocument();
  });

  it("recovers via Retry once the native runtime is healthy again", async () => {
    const bridge = new MockNativeBridge();
    bridge.failWith = new Error("IPC channel closed");

    render(
      <StartupGate bridge={bridge}>
        <div>shell-content</div>
      </StartupGate>,
    );

    expect(await screen.findByTestId("startup-failed")).toBeInTheDocument();

    bridge.failWith = undefined;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("shell-content")).toBeInTheDocument();
  });

  it("shows the loading state while startup is in flight", () => {
    render(
      <StartupGate bridge={new MockNativeBridge()}>
        <div>shell-content</div>
      </StartupGate>,
    );

    expect(screen.getByTestId("startup-loading")).toBeInTheDocument();
  });
});
