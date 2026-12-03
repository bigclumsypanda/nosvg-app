import { ShortcutActionResolver, ShortcutKey } from "@/Views/Translations";

import { FRAME_IMAGE_PASTE_SURFACES } from "./Config/FrameImagePasteConfig";

export class FrameImagePasteTarget
{
  static isPaste(event: Pick<KeyboardEvent, "altKey" | "ctrlKey" | "metaKey" | "shiftKey" | "key" | "code" | "target" | "repeat" | "defaultPrevented">): boolean
  {
    const primary = event.ctrlKey !== event.metaKey;

    if (!primary || event.altKey || event.shiftKey || event.repeat || event.defaultPrevented || ShortcutKey.of(event) !== "v") {
      return false;
    }

    if (ShortcutActionResolver.isEditableTarget(event.target) || !(event.target instanceof Element)) {
      return false;
    }

    const target = event.target;

    return FRAME_IMAGE_PASTE_SURFACES.some((selector) => target.closest(selector) !== null);
  }
}
