import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { CANVAS_ZOOM_CONFIG } from "../Config/CanvasZoomConfig";
import type { CanvasWheelInput } from "./Interfaces/CanvasWheelInput";
import type { CanvasWheelTarget } from "./Interfaces/CanvasWheelTarget";

export class CanvasWheelNavigator
{
  private readonly target: CanvasWheelTarget;
  private pendingZoomLog = 0;
  private pendingPan: Point = { x: 0, y: 0 };
  private anchor: Point = { x: 0, y: 0 };
  private frame = 0;
  private gestureScale: number | null = null;

  constructor(target: CanvasWheelTarget)
  {
    this.target = target;
  }

  wheel(input: CanvasWheelInput): boolean
  {
    const unit = CanvasWheelNavigator.unitOf(input.deltaMode);
    const deltaX = input.deltaX * unit;
    const deltaY = input.deltaY * unit;
    const pinch = input.ctrlKey || input.metaKey;

    // While WebKit reports a pinch as a gesture, its synthetic Ctrl+wheel twin must not zoom a second time.
    if (pinch && this.gestureScale !== null) {
      return true;
    }

    if (pinch || (this.target.zoomsOnPlainWheel() && !input.shiftKey)) {
      const perPixel = pinch ? CANVAS_ZOOM_CONFIG.pinchZoomPerPixel : CANVAS_ZOOM_CONFIG.wheelZoomPerPixel;

      this.zoomBy(-deltaY * perPixel, { x: input.clientX, y: input.clientY });

      return true;
    }

    const horizontal = input.shiftKey && deltaX === 0 ? deltaY : deltaX;
    const vertical = input.shiftKey && deltaX === 0 ? 0 : deltaY;

    this.pendingPan = { x: this.pendingPan.x - horizontal, y: this.pendingPan.y - vertical };
    this.schedule();

    return true;
  }

  gestureStart(): void
  {
    this.gestureScale = 1;
  }

  // WebKit pinch: `scale` is cumulative since the gesture started.
  gestureChange(scale: number, client: Point): void
  {
    const previous = this.gestureScale ?? 1;

    if (!Number.isFinite(scale) || scale <= 0) {
      return;
    }

    this.gestureScale = scale;
    this.zoomBy(Math.log(scale / previous), client);
  }

  gestureEnd(): void
  {
    this.gestureScale = null;
  }

  dispose(): void
  {
    if (this.frame !== 0) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
  }

  private zoomBy(log: number, client: Point): void
  {
    const limit = CANVAS_ZOOM_CONFIG.maxZoomLogPerEvent;
    const origin = this.target.origin();

    this.pendingZoomLog += Math.max(-limit, Math.min(limit, log));
    this.anchor = { x: client.x - origin.x, y: client.y - origin.y };
    this.schedule();
  }

  private schedule(): void
  {
    if (this.frame !== 0) {
      return;
    }

    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.flush();
    });
  }

  private flush(): void
  {
    const pan = this.pendingPan;

    if (pan.x !== 0 || pan.y !== 0) {
      this.pendingPan = { x: 0, y: 0 };
      this.target.panBy(pan);
    }

    if (this.pendingZoomLog === 0) {
      return;
    }

    const gliding = Math.abs(this.pendingZoomLog) > CANVAS_ZOOM_CONFIG.glideThreshold;
    const step = gliding ? this.pendingZoomLog * CANVAS_ZOOM_CONFIG.glideShare : this.pendingZoomLog;

    this.pendingZoomLog -= step;
    this.target.zoomAt(this.anchor, Math.exp(step));

    if (Math.abs(this.pendingZoomLog) < 1e-4) {
      this.pendingZoomLog = 0;

      return;
    }

    this.schedule();
  }

  private static unitOf(deltaMode: number): number
  {
    if (deltaMode === 1) {
      return CANVAS_ZOOM_CONFIG.lineHeightPx;
    }

    return deltaMode === 2 ? CANVAS_ZOOM_CONFIG.pageHeightPx : 1;
  }
}
