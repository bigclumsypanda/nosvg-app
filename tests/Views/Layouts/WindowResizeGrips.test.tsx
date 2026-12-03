// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { WindowResizeGrips } from "@/Views/Layouts/WindowResizeGrips";

function gripsBridge(maximized = false): NativeBridge
{
  const bridge = new MockNativeBridge();

  bridge.windowState = { ...bridge.windowState, maximized };

  vi.spyOn(bridge, "watchWindowMaximized").mockImplementation((listener) => {
    listener(bridge.windowState.maximized);

    return Promise.resolve(() => undefined);
  });

  return bridge;
}

describe("WindowResizeGrips", () => {
  it("renders invisible edge grips that start a native resize drag", () => {
    const bridge = gripsBridge();

    render(<WindowResizeGrips bridge={bridge} platform="linux" />);

    expect(screen.getByTestId("window-resize-grips")).toBeInTheDocument();
    expect(screen.getByTestId("window-resize-grip-east")).toHaveClass("cursor-ew-resize");

    const start = vi.spyOn(bridge, "startResizeDraggingWindow");
    fireEvent.mouseDown(screen.getByTestId("window-resize-grip-east"));

    expect(start).toHaveBeenCalledWith("east");

    fireEvent.mouseDown(screen.getByTestId("window-resize-grip-north"));

    expect(start).toHaveBeenCalledWith("north");
  });

  it("stays hidden for maximized windows and macOS chrome", () => {
    const maximized = render(<WindowResizeGrips bridge={gripsBridge(true)} platform="linux" />);
    expect(maximized.queryByTestId("window-resize-grips")).toBeNull();
    maximized.unmount();

    const mac = render(<WindowResizeGrips bridge={gripsBridge()} platform="macos" />);
    expect(mac.queryByTestId("window-resize-grips")).toBeNull();
    mac.unmount();
  });
});
