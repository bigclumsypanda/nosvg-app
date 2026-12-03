import type { PointerEvent as ReactPointerEvent } from "react";

import { DRAWING_WIDTH_RANGE } from "@/Domain/Drawing/Config/DrawingBrushDefaults";

import { DRAWING_PEN_BUTTONS } from "../Config/DrawingPenButtons";
import type { PointerSample } from "../Interfaces/PointerSample";

export class DrawingPointerInput
{
  static samples(event: ReactPointerEvent<HTMLCanvasElement>): readonly PointerSample[]
  {
    const native = event.nativeEvent;

    if (typeof native.getCoalescedEvents !== "function") {
      return [native];
    }

    const coalesced = native.getCoalescedEvents();

    return coalesced.length > 0 ? coalesced : [native];
  }

  static isPenEraser(event: { readonly pointerType: string; readonly button: number; readonly buttons: number }): boolean
  {
    const eraserDown = event.button === DRAWING_PEN_BUTTONS.eraserButton || (event.buttons & DRAWING_PEN_BUTTONS.eraserMask) !== 0;

    return event.pointerType === "pen" && eraserDown;
  }

  static clampWidth(value: number): number
  {
    return Math.min(DRAWING_WIDTH_RANGE.maximum, Math.max(DRAWING_WIDTH_RANGE.minimum, value));
  }
}
