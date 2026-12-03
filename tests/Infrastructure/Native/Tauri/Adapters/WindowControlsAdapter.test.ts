import { describe, expect, it, vi } from "vitest";

const { appWindow, getCurrentWindowMock, fullscreenState, maximizedState } = vi.hoisted(() => {
  const fullscreen = { value: false };
  const maximized = { value: false };

  return {
    appWindow: {
      close: vi.fn(() => Promise.resolve()),
      isFocused: vi.fn(() => Promise.resolve(false)),
      isFullscreen: vi.fn(() => Promise.resolve(fullscreen.value)),
      isMaximized: vi.fn(() => Promise.resolve(maximized.value)),
      minimize: vi.fn(() => Promise.resolve()),
      onFocusChanged: vi.fn(() => Promise.resolve(vi.fn())),
      onResized: vi.fn(() => Promise.resolve(vi.fn())),
      setFullscreen: vi.fn((value: boolean) => {
        fullscreen.value = value;

        return Promise.resolve();
      }),
      setMaximizable: vi.fn(() => Promise.resolve()),
      setResizable: vi.fn(() => Promise.resolve()),
      setSize: vi.fn(() => Promise.resolve()),
      show: vi.fn(() => Promise.resolve()),
      startDragging: vi.fn(() => Promise.resolve()),
      startResizeDragging: vi.fn(() => Promise.resolve()),
      toggleMaximize: vi.fn(() => {
        maximized.value = !maximized.value;

        return Promise.resolve();
      }),
    },
    getCurrentWindowMock: vi.fn(),
    fullscreenState: fullscreen,
    maximizedState: maximized,
  };
});

getCurrentWindowMock.mockReturnValue(appWindow);
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: getCurrentWindowMock }));

import { WindowControlsAdapter } from "@/Infrastructure/Native/Tauri/Adapters/WindowControlsAdapter";

describe("window controls adapter", () => {
  it("delegates custom chrome actions to the current Tauri window", async () => {
    const controls = WindowControlsAdapter.create();

    await controls.minimizeWindow();
    await controls.startDraggingWindow();
    await controls.toggleMaximizeWindow();
    await controls.setWindowMaximizable(false);
    await controls.setWindowResizable(false);
    await controls.setWindowMaximized(false);
    await controls.setWindowFullscreen(true);
    await controls.setWindowSize({ width: 960, height: 680 });
    await expect(controls.isWindowMaximized()).resolves.toBe(false);
    await expect(controls.isWindowFocused()).resolves.toBe(false);
    const unlisten = await controls.watchWindowMaximized(vi.fn());
    unlisten();
    const unlistenFullscreen = await controls.watchWindowFullscreen(vi.fn());
    unlistenFullscreen();
    const focusListener = vi.fn();
    const unlistenFocus = await controls.watchWindowFocused(focusListener);
    unlistenFocus();
    await controls.showWindow();
    await controls.closeWindow();

    expect(appWindow.onFocusChanged).toHaveBeenCalledOnce();
    expect(appWindow.setFullscreen).toHaveBeenCalledWith(true);

    expect(appWindow.minimize).toHaveBeenCalledOnce();
    expect(appWindow.startDragging).toHaveBeenCalledOnce();
    expect(appWindow.toggleMaximize).toHaveBeenCalledTimes(2);
    expect(appWindow.setMaximizable).toHaveBeenCalledWith(false);
    expect(appWindow.setResizable).toHaveBeenCalledWith(false);

    const directions = [
      ["north", "North"],
      ["south", "South"],
      ["east", "East"],
      ["west", "West"],
      ["north-east", "NorthEast"],
      ["north-west", "NorthWest"],
      ["south-east", "SouthEast"],
      ["south-west", "SouthWest"],
    ] as const;

    for (const [direction, expected] of directions) {
      await controls.startResizeDraggingWindow(direction);
      expect(appWindow.startResizeDragging).toHaveBeenLastCalledWith(expected);
    }

    expect(appWindow.isMaximized).toHaveBeenCalledTimes(4);
    expect(maximizedState.value).toBe(false);
    expect(fullscreenState.value).toBe(true);
    expect(appWindow.isFullscreen).toHaveBeenCalled();
    expect(appWindow.isFocused).toHaveBeenCalledOnce();
    expect(appWindow.setSize).toHaveBeenCalledWith(expect.objectContaining({ width: 960, height: 680 }));
    expect(appWindow.onResized).toHaveBeenCalledTimes(2);
    expect(appWindow.show).toHaveBeenCalledOnce();
    expect(appWindow.close).toHaveBeenCalledOnce();
  });
});
