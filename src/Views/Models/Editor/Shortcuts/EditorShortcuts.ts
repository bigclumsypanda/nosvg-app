import { ShortcutActionResolver, ShortcutFormatter, ShortcutKey } from "@/Views/Translations";

import type { ShortcutMatchContext } from "./Interfaces/ShortcutMatchContext";
import type { EditorShortcutAction } from "./Types/EditorShortcutAction";

export class EditorShortcuts
{
  static isModalOpen(): boolean
  {
    if (typeof document === "undefined") {
      return false;
    }

    return (
      document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]') !== null
    );
  }

  static match(
    event: Pick<KeyboardEvent, "altKey" | "ctrlKey" | "key" | "metaKey" | "shiftKey" | "target"> & Partial<Pick<KeyboardEvent, "code">>,
    context: ShortcutMatchContext = {},
  ): EditorShortcutAction | null
  {
    if (ShortcutActionResolver.isEditableTarget(event.target) || event.altKey) {
      return null;
    }

    if (context.modalOpen ?? EditorShortcuts.isModalOpen()) {
      return null;
    }

    const isMac = ShortcutFormatter.platform(context.platform) === "mac";
    const primary = isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;

    if (!primary) {
      return null;
    }

    const key = ShortcutKey.of(event);
    const shift = event.shiftKey;

    // The backslash key types ґ or ё on some layouts; match its physical position.
    if (key === "\\" || event.code === "Backslash") {
      return shift ? null : "full-view";
    }

    switch (key) {
      case "s":
        return shift ? "save-as" : "save";

      case "z":
        return shift ? "redo" : "undo";

      case "y":
        return !isMac && !shift ? "redo" : null;

      case "=":
      case "+":
        return "zoom-in";

      case "-":
      case "_":
        return "zoom-out";

      case "0":
      case ")":
        return "zoom-reset";

      case "f":
        return shift ? "fit" : null;

      case "d":
        return "duplicate-drawing";

      case "e":
        return shift ? "export" : null;

      default:
        return null;
    }
  }

  static matchNavigation(event: Pick<KeyboardEvent, "altKey" | "key" | "target">, context: ShortcutMatchContext = {}): "previous" | "next" | null
  {
    if (ShortcutActionResolver.isEditableTarget(event.target) || !event.altKey) {
      return null;
    }

    if (context.modalOpen ?? EditorShortcuts.isModalOpen()) {
      return null;
    }

    if (event.key === "ArrowLeft") {
      return "previous";
    }

    if (event.key === "ArrowRight") {
      return "next";
    }

    return null;
  }
}
