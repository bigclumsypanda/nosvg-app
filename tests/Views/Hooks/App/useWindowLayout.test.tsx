import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { WindowControlsPort } from "@/Application/Ports/Interfaces/WindowControlsPort";
import type { WindowResizeDirection } from "@/Application/Ports/Interfaces/WindowResizeDirection";
import type { WindowSize } from "@/Application/Ports/Interfaces/WindowSize";
import { useWindowLayout } from "@/Views/Hooks/App/useWindowLayout";

function fakePort(calls: string[]): WindowControlsPort
{
  const unsupported = (): Promise<void> => Promise.resolve();

  return {
    minimizeWindow: unsupported,
    startDraggingWindow: unsupported,
    startResizeDraggingWindow: (_direction: WindowResizeDirection): Promise<void> => Promise.resolve(),
    toggleMaximizeWindow: unsupported,
    setWebviewZoom: unsupported,
    setWindowMaximizable: (maximizable: boolean): Promise<void> => {
      calls.push(`maximizable:${String(maximizable)}`);

      return Promise.resolve();
    },
    setWindowMaximized: (maximized: boolean): Promise<void> => {
      calls.push(`maximized:${String(maximized)}`);

      return Promise.resolve();
    },
    setWindowFullscreen: (fullscreen: boolean): Promise<void> => {
      calls.push(`fullscreen:${String(fullscreen)}`);

      return Promise.resolve();
    },
    setWindowResizable: (resizable: boolean): Promise<void> => {
      calls.push(`resizable:${String(resizable)}`);

      return Promise.resolve();
    },
    setWindowSize: (size: WindowSize): Promise<void> => {
      calls.push(`size:${size.width}x${size.height}`);

      return Promise.resolve();
    },
    showWindow: unsupported,
    closeWindow: unsupported,
    isWindowMaximized: (): Promise<boolean> => Promise.resolve(false),
    isWindowFocused: (): Promise<boolean> => Promise.resolve(false),
    watchWindowMaximized: (): Promise<() => void> => Promise.resolve(() => undefined),
    watchWindowFullscreen: (): Promise<() => void> => Promise.resolve(() => undefined),
    watchWindowFocused: (): Promise<() => void> => Promise.resolve(() => undefined),
  };
}

describe("useWindowLayout", () => {
  it("maximizes the project window off macOS", async () => {
    const calls: string[] = [];

    renderHook(({ active, platform }: { readonly active: boolean; readonly platform: string }) => useWindowLayout(fakePort(calls), active, platform), {
      initialProps: { active: true, platform: "linux" },
    });

    await waitFor(() => expect(calls).toEqual(["maximized:true"]));
  });

  it("opens the macOS project window in native fullscreen", async () => {
    const calls: string[] = [];

    renderHook(({ active, platform }: { readonly active: boolean; readonly platform: string }) => useWindowLayout(fakePort(calls), active, platform), {
      initialProps: { active: true, platform: "macos" },
    });

    await waitFor(() => expect(calls).toEqual(["fullscreen:true"]));
  });

  it("leaves the window alone on Home", async () => {
    const calls: string[] = [];

    const { result } = renderHook(({ active, platform }: { readonly active: boolean; readonly platform: string }) => useWindowLayout(fakePort(calls), active, platform), {
      initialProps: { active: false, platform: "macos" },
    });

    await waitFor(() => expect(result.current).toBe(true));
    expect(calls).toEqual([]);
  });
});
