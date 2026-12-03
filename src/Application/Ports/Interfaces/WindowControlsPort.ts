import type { WindowResizeDirection } from "./WindowResizeDirection";
import type { WindowSize } from "./WindowSize";

export interface WindowControlsPort
{
  minimizeWindow(): Promise<void>;
  startDraggingWindow(): Promise<void>;
  startResizeDraggingWindow(direction: WindowResizeDirection): Promise<void>;
  toggleMaximizeWindow(): Promise<void>;
  setWindowMaximizable(maximizable: boolean): Promise<void>;
  setWindowResizable(resizable: boolean): Promise<void>;
  setWindowMaximized(maximized: boolean): Promise<void>;
  setWindowFullscreen(fullscreen: boolean): Promise<void>;
  setWindowSize(size: WindowSize): Promise<void>;
  showWindow(): Promise<void>;
  closeWindow(): Promise<void>;
  // Native page zoom keeps pointer, layout and canvas coordinates in one CSS pixel space; CSS `zoom` would not.
  setWebviewZoom(scale: number): Promise<void>;
  isWindowMaximized(): Promise<boolean>;
  isWindowFocused(): Promise<boolean>;
  watchWindowMaximized(listener: (maximized: boolean) => void): Promise<() => void>;
  watchWindowFullscreen(listener: (fullscreen: boolean) => void): Promise<() => void>;
  watchWindowFocused(listener: (focused: boolean) => void): Promise<() => void>;
}
