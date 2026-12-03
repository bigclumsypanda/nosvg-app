import { ShortcutActionResolver, ShortcutKey } from "@/Views/Translations";

import { REFERENCE_PASTE_SCOPE } from "../Config/ReferencePasteConfig";
import type { PasteKeyEvent } from "../Types/PasteKeyEvent";

export class ReferencePasteTarget
{
  static isPasteChord(event: PasteKeyEvent): boolean
  {
    const primary = event.ctrlKey !== event.metaKey;

    return primary && !event.altKey && !event.shiftKey && !event.repeat && ShortcutKey.of(event) === "v";
  }

  static claims(event: PasteKeyEvent & Pick<KeyboardEvent, "target" | "defaultPrevented">): boolean
  {
    if (event.defaultPrevented || !ReferencePasteTarget.isPasteChord(event)) {
      return false;
    }

    const target = event.target;

    if (!(target instanceof Element) || ShortcutActionResolver.isEditableTarget(target)) {
      return false;
    }

    return target === target.ownerDocument.body || target.closest(REFERENCE_PASTE_SCOPE) !== null;
  }
}
