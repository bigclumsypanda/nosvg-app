// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { WindowTitleBar } from "@/Views/Layouts/WindowTitleBar";
import { I18nInitializer } from "@/Views/Translations";

describe("WindowTitleBar", () => {
  it("renders Linux controls and delegates their actions through the native bridge", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge();

    render(
      <WindowTitleBar bridge={bridge} platform="linux">
        <span>NoSVG</span>
      </WindowTitleBar>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Minimize" }));
    fireEvent.click(screen.getByRole("button", { name: "Maximize" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Restore" })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Close window" }));

    expect(bridge.calls).toContain("minimizeWindow");
    expect(bridge.calls).toContain("toggleMaximizeWindow");
    expect(bridge.calls).toContain("closeWindow");
    expect(document.querySelector("[data-tauri-drag-region]")).toBeInTheDocument();
    expect(document.querySelector("header")).toHaveClass("border-b");
    expect(screen.getByRole("button", { name: "Minimize" })).not.toHaveClass("bg-muted/70");
  });

  it("draws its own macOS traffic lights with the native hover glyphs", () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge();

    const { container } = render(
      <WindowTitleBar bridge={bridge} platform="macos">
        <span>NoSVG</span>
      </WindowTitleBar>,
    );

    const group = screen.getByRole("group", { name: "Window controls" });
    expect(group).toHaveAttribute("data-testid", "mac-traffic-lights");
    expect(container.querySelector("header")).toHaveAttribute("data-platform", "macos");
    expect(screen.getByTestId("window-title-content").style.paddingLeft).toBe("5rem");
    expect(screen.getByRole("button", { name: "Close window" }).querySelector("svg")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Minimize" }).querySelector("svg")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Enter Full Screen" }).querySelector("svg")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Minimize" }));
    fireEvent.click(screen.getByRole("button", { name: "Close window" }));

    expect(bridge.calls).toContain("minimizeWindow");
    expect(bridge.calls).toContain("closeWindow");
  });

  it("toggles native fullscreen from the macOS green dot", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge();

    render(
      <WindowTitleBar bridge={bridge} platform="macos">
        <span>NoSVG</span>
      </WindowTitleBar>,
    );

    await waitFor(() => expect(document.documentElement).toHaveClass("windowed"));

    fireEvent.click(screen.getByRole("button", { name: "Enter Full Screen" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Exit Full Screen" })).toBeInTheDocument());
    expect(bridge.calls).toContain("setWindowFullscreen:true");
    await waitFor(() => expect(document.documentElement).not.toHaveClass("windowed"));

    fireEvent.click(screen.getByRole("button", { name: "Exit Full Screen" }));

    expect(bridge.calls).toContain("setWindowFullscreen:false");
    await waitFor(() => expect(document.documentElement).toHaveClass("windowed"));
  });

  it("grays the macOS traffic lights while the window is inactive", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge();

    render(
      <WindowTitleBar bridge={bridge} platform="macos">
        <span>NoSVG</span>
      </WindowTitleBar>,
    );

    const group = screen.getByTestId("mac-traffic-lights");
    const dot = screen.getByRole("button", { name: "Close window" });

    expect(group).toHaveAttribute("data-focused", "true");
    expect(dot.style.backgroundColor).toContain("255, 95, 87");

    for (const listener of bridge.windowFocusedListeners) {
      listener(false);
    }

    await waitFor(() => expect(group).toHaveAttribute("data-focused", "false"));
    expect(dot.style.backgroundColor).toContain("217, 217, 217");

    for (const listener of bridge.windowFocusedListeners) {
      listener(true);
    }

    await waitFor(() => expect(dot.style.backgroundColor).toContain("255, 95, 87"));
  });

  it("disables the macOS zoom dot and drops its glyph when maximizing is locked", () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge();

    render(
      <WindowTitleBar bridge={bridge} canMaximize={false} platform="macos">
        <span>NoSVG</span>
      </WindowTitleBar>,
    );

    const maximize = screen.getByRole("button", { name: "Enter Full Screen" });

    expect(maximize).toBeDisabled();
    expect(maximize.querySelector("svg")).toBeNull();
    expect(screen.getByRole("button", { name: "Minimize" })).toBeEnabled();
  });

  it("keeps macOS traffic-light space when callers pass their own horizontal padding", () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge();

    render(
      <WindowTitleBar bridge={bridge} contentClassName="justify-between px-4 sm:px-6" platform="macos">
        <span>NoSVG</span>
      </WindowTitleBar>,
    );

    expect(screen.getByTestId("window-title-content").style.paddingLeft).toBe("5rem");
  });

  it("uses the native window state when toggling after an external maximize", async () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge();

    render(
      <WindowTitleBar bridge={bridge} platform="linux">
        <span>NoSVG</span>
      </WindowTitleBar>,
    );

    await screen.findByRole("button", { name: "Maximize" });
    bridge.windowState = { ...bridge.windowState, maximized: true };

    for (const listener of bridge.windowMaximizedListeners) {
      listener(true);
    }

    fireEvent.click(await screen.findByRole("button", { name: "Restore" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Maximize" })).toBeInTheDocument());
    expect(bridge.windowState.maximized).toBe(false);
  });

  it("manually drags without exposing native double-click maximize when maximize is disabled", () => {
    I18nInitializer.setup("en");
    const bridge = new MockNativeBridge();

    render(
      <WindowTitleBar bridge={bridge} canMaximize={false} platform="linux">
        <span>NoSVG</span>
      </WindowTitleBar>,
    );

    const dragRegion = screen.getByTestId("window-drag-region");
    expect(dragRegion).not.toHaveAttribute("data-tauri-drag-region");
    expect(screen.queryByRole("button", { name: "Maximize" })).not.toBeInTheDocument();

    fireEvent.mouseDown(dragRegion, { buttons: 1, detail: 1 });
    fireEvent.mouseDown(dragRegion, { buttons: 1, detail: 2 });

    expect(bridge.calls.filter((call) => call === "startDraggingWindow")).toHaveLength(1);
    expect(bridge.calls).not.toContain("toggleMaximizeWindow");
  });
});
