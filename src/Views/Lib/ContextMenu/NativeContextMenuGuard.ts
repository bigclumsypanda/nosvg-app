// WebKitGTK and WebView2 show Back/Reload in release builds too; Reload would discard unsaved work.
export class NativeContextMenuGuard
{
  private static installed = false;

  static install(): void
  {
    if (NativeContextMenuGuard.installed || typeof document === "undefined") {
      return;
    }

    NativeContextMenuGuard.installed = true;

    document.addEventListener("contextmenu", (event) => {
      if (NativeContextMenuGuard.isEditable(event.target)) {
        return;
      }

      event.preventDefault();
    });
  }

  private static isEditable(target: EventTarget | null): boolean
  {
    if (!(target instanceof HTMLElement)) {
      return false;
    }

    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      return !target.disabled && !target.readOnly;
    }

    return target.isContentEditable;
  }
}
