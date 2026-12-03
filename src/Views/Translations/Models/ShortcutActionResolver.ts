import type { AppShortcutAction } from "../Types/AppShortcutAction";
import { ShortcutFormatter } from "./ShortcutFormatter";
import { ShortcutKey } from "./ShortcutKey";

export class ShortcutActionResolver
{
  static isEditableTarget(target: EventTarget | null): boolean
  {
    if (target === null || typeof target !== "object") {
      return false;
    }

    const element = target as EventTarget & {
      readonly getAttribute?: (name: string) => string | null;
      readonly isContentEditable?: boolean;
      readonly tagName?: string;
    };

    const tagName = element.tagName?.toUpperCase();
    const role = element.getAttribute?.("role")?.toLowerCase();
    const contentEditable = element.getAttribute?.("contenteditable")?.toLowerCase();

    return (
      element.isContentEditable === true
      || tagName === "INPUT"
      || tagName === "TEXTAREA"
      || tagName === "SELECT"
      || role === "textbox"
      || role === "searchbox"
      || role === "combobox"
      || (contentEditable !== undefined && contentEditable !== null && contentEditable !== "false")
    );
  }

  static resolve(event: Pick<KeyboardEvent, "altKey" | "ctrlKey" | "key" | "metaKey" | "shiftKey" | "target"> & Partial<Pick<KeyboardEvent, "code">>, platform?: string): AppShortcutAction | null
  {
    if (ShortcutActionResolver.isEditableTarget(event.target) || event.altKey) {
      return null;
    }

    const isMac = ShortcutFormatter.platform(platform) === "mac";
    const hasPrimaryModifier = isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;

    if (!hasPrimaryModifier) {
      return null;
    }

    const key = ShortcutKey.of(event);

    if (key === "s" && !event.shiftKey) {
      return "save";
    }

    if (key === "z") {
      return event.shiftKey ? "redo" : "undo";
    }

    if (!isMac && key === "y" && !event.shiftKey) {
      return "redo";
    }

    return null;
  }
}
