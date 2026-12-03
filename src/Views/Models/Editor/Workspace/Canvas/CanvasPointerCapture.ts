import type { PointerEvent as ReactPointerEvent } from "react";

export class CanvasPointerCapture
{
  static capture(event: ReactPointerEvent<HTMLCanvasElement>): void
  {
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
    }
  }
}
