import { BROWSER_SHORTCUT_KEYS_ALONE, BROWSER_SHORTCUT_KEYS_WITH_MODIFIER } from "./BrowserShortcutConfig";

export class BrowserShortcutGuard
{
  private static installed = false;

  static install(): void
  {
    if (BrowserShortcutGuard.installed || typeof document === "undefined") {
      return;
    }

    BrowserShortcutGuard.installed = true;

    document.addEventListener("keydown", (event) => {
      if (BrowserShortcutGuard.isBrowserShortcut(event)) {
        event.preventDefault();
      }
    }, { capture: true });
  }

  private static isBrowserShortcut(event: KeyboardEvent): boolean
  {
    const modified = (event.ctrlKey || event.metaKey) && !event.altKey;

    if (modified && BROWSER_SHORTCUT_KEYS_WITH_MODIFIER.includes(event.code)) {
      return true;
    }

    return BROWSER_SHORTCUT_KEYS_ALONE.includes(event.code);
  }
}
