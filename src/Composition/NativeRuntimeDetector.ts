declare global
{
  interface Window
  {
    __TAURI_INTERNALS__?: unknown;
  }
}

export class NativeRuntimeDetector
{
  static isTauriWebview(): boolean
  {
    return typeof window !== "undefined" && window.__TAURI_INTERNALS__ !== undefined;
  }
}
