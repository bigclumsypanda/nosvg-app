import { CANVAS_TOUCH_CONFIG } from "./Config/CanvasTouchConfig";

export class CanvasPointerReach
{
  static scale(pointerType: string): number
  {
    if (pointerType === "touch") {
      return CANVAS_TOUCH_CONFIG.fingerReachScale;
    }

    return pointerType === "pen" ? CANVAS_TOUCH_CONFIG.penReachScale : 1;
  }
}
