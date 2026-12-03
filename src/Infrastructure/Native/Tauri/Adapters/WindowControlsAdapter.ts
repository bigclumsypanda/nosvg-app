import { LogicalSize } from "@tauri-apps/api/dpi";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";

import type { WindowControlsPort } from "@/Application/Ports/Interfaces/WindowControlsPort";

import { FULLSCREEN_SETTLE_POLL_MS, FULLSCREEN_SETTLE_TIMEOUT_MS, RESIZE_DIRECTIONS } from "../Config/WindowControlsConfig";

export class WindowControlsAdapter
{
  private static async waitForWindowFlag(read: () => Promise<boolean>, expected: boolean): Promise<void>
  {
    const deadline = Date.now() + FULLSCREEN_SETTLE_TIMEOUT_MS;

    while (Date.now() < deadline) {
      if (await read() === expected) {
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, FULLSCREEN_SETTLE_POLL_MS));
    }
  }

  static create(): WindowControlsPort
  {
    const appWindow = getCurrentWindow();
    let maximizeChange = Promise.resolve();

    const watchWindowFlag = (read: () => Promise<boolean>) => async (listener: (value: boolean) => void): Promise<() => void> => {
      let active = true;
      let checking = false;
      let queued = false;

      const sync = (): void => {
        if (checking) {
          queued = true;

          return;
        }

        checking = true;

        void read().then((value) => {
          if (active) {
            listener(value);
          }
        }).catch(() => undefined).finally(() => {
          checking = false;

          if (active && queued) {
            queued = false;
            sync();
          }
        });
      };

      const unlisten = await appWindow.onResized(sync);
      sync();

      return () => {
        active = false;
        unlisten();
      };
    };

    return {
      minimizeWindow(): Promise<void>
      {
        return appWindow.minimize();
      },

      startDraggingWindow(): Promise<void>
      {
        return appWindow.startDragging();
      },

      startResizeDraggingWindow(direction): Promise<void>
      {
        return appWindow.startResizeDragging(RESIZE_DIRECTIONS[direction]);
      },

      toggleMaximizeWindow(): Promise<void>
      {
        return appWindow.toggleMaximize();
      },

      setWindowMaximizable(maximizable): Promise<void>
      {
        return appWindow.setMaximizable(maximizable);
      },

      setWindowResizable(resizable): Promise<void>
      {
        return appWindow.setResizable(resizable);
      },

      setWindowMaximized(maximized): Promise<void>
      {
        const change = maximizeChange.catch(() => undefined).then(async () => {
          const isMaximized = await appWindow.isMaximized();

          if (isMaximized !== maximized) {
            await appWindow.toggleMaximize();
            await WindowControlsAdapter.waitForWindowFlag(() => appWindow.isMaximized(), maximized);
          }
        });

        maximizeChange = change.catch(() => undefined);

        return change;
      },

      async setWindowFullscreen(fullscreen): Promise<void>
      {
        await appWindow.setFullscreen(fullscreen);
        await WindowControlsAdapter.waitForWindowFlag(() => appWindow.isFullscreen(), fullscreen);
      },

      setWindowSize(size): Promise<void>
      {
        return appWindow.setSize(new LogicalSize(size.width, size.height));
      },

      showWindow(): Promise<void>
      {
        return appWindow.show();
      },

      closeWindow(): Promise<void>
      {
        return appWindow.close();
      },

      setWebviewZoom(scale): Promise<void>
      {
        return getCurrentWebview().setZoom(scale);
      },

      isWindowMaximized(): Promise<boolean>
      {
        return appWindow.isMaximized();
      },

      isWindowFocused(): Promise<boolean>
      {
        return appWindow.isFocused();
      },

      watchWindowMaximized: watchWindowFlag(() => appWindow.isMaximized()),
      watchWindowFullscreen: watchWindowFlag(() => appWindow.isFullscreen()),

      async watchWindowFocused(listener): Promise<() => void>
      {
        const unlisten = await appWindow.onFocusChanged(({ payload: focused }) => listener(focused));

        return unlisten;
      },
    };
  }
}
