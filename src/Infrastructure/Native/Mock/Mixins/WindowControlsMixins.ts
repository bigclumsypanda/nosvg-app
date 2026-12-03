import type { WindowResizeDirection } from "@/Application/Ports/Interfaces/WindowResizeDirection";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const windowControlsMockMethods = {
  minimizeWindow(this: MockNativeBridge): Promise<void>
  {
    this.calls.push("minimizeWindow");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve();
  },

  startDraggingWindow(this: MockNativeBridge): Promise<void>
  {
    this.calls.push("startDraggingWindow");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve();
  },

  startResizeDraggingWindow(this: MockNativeBridge, direction: WindowResizeDirection): Promise<void>
  {
    this.calls.push(`startResizeDraggingWindow:${direction}`);

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve();
  },

  toggleMaximizeWindow(this: MockNativeBridge): Promise<void>
  {
    this.calls.push("toggleMaximizeWindow");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.windowState = { ...this.windowState, maximized: !this.windowState.maximized };

    for (const listener of this.windowMaximizedListeners) {
      listener(this.windowState.maximized);
    }

    return Promise.resolve();
  },

  setWindowMaximizable(this: MockNativeBridge, maximizable: boolean): Promise<void>
  {
    this.calls.push(`setWindowMaximizable:${String(maximizable)}`);

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.windowMaximizable = maximizable;

    return Promise.resolve();
  },

  setWindowResizable(this: MockNativeBridge, resizable: boolean): Promise<void>
  {
    this.calls.push(`setWindowResizable:${String(resizable)}`);

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.windowResizable = resizable;

    return Promise.resolve();
  },

  setWindowMaximized(this: MockNativeBridge, maximized: boolean): Promise<void>
  {
    this.calls.push(`setWindowMaximized:${String(maximized)}`);

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.windowState = { ...this.windowState, maximized };

    for (const listener of this.windowMaximizedListeners) {
      listener(maximized);
    }

    return Promise.resolve();
  },

  setWindowFullscreen(this: MockNativeBridge, fullscreen: boolean): Promise<void>
  {
    this.calls.push(`setWindowFullscreen:${String(fullscreen)}`);

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.windowFullscreen = fullscreen;

    for (const listener of this.windowFullscreenListeners) {
      listener(fullscreen);
    }

    return Promise.resolve();
  },

  setWindowSize(this: MockNativeBridge, size: { readonly width: number; readonly height: number }): Promise<void>
  {
    this.calls.push(`setWindowSize:${size.width}x${size.height}`);

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.windowState = { ...this.windowState, width: size.width, height: size.height };

    return Promise.resolve();
  },

  showWindow(this: MockNativeBridge): Promise<void>
  {
    this.calls.push("showWindow");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve();
  },

  closeWindow(this: MockNativeBridge): Promise<void>
  {
    this.calls.push("closeWindow");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve();
  },

  setWebviewZoom(this: MockNativeBridge, scale: number): Promise<void>
  {
    this.calls.push(`setWebviewZoom:${scale}`);

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    if (typeof document !== "undefined") {
      document.documentElement.style.zoom = String(scale);
    }

    return Promise.resolve();
  },

  isWindowMaximized(this: MockNativeBridge): Promise<boolean>
  {
    this.calls.push("isWindowMaximized");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve(this.windowState.maximized);
  },

  isWindowFocused(this: MockNativeBridge): Promise<boolean>
  {
    this.calls.push("isWindowFocused");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve(this.windowFocused);
  },

  watchWindowMaximized(this: MockNativeBridge, listener: (maximized: boolean) => void): Promise<() => void>
  {
    this.calls.push("watchWindowMaximized");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.windowMaximizedListeners.add(listener);
    listener(this.windowState.maximized);

    return Promise.resolve(() => {
      this.windowMaximizedListeners.delete(listener);
    });
  },

  watchWindowFullscreen(this: MockNativeBridge, listener: (fullscreen: boolean) => void): Promise<() => void>
  {
    this.calls.push("watchWindowFullscreen");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.windowFullscreenListeners.add(listener);
    listener(this.windowFullscreen);

    return Promise.resolve(() => {
      this.windowFullscreenListeners.delete(listener);
    });
  },

  watchWindowFocused(this: MockNativeBridge, listener: (focused: boolean) => void): Promise<() => void>
  {
    this.calls.push("watchWindowFocused");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.windowFocusedListeners.add(listener);
    listener(this.windowFocused);

    return Promise.resolve(() => {
      this.windowFocusedListeners.delete(listener);
    });
  },
};
