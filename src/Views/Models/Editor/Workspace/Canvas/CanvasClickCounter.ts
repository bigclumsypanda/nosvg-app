import { CANVAS_LAYER_CONFIG } from "./Config/CanvasLayerConfig";

// No reliable click count across webviews, and preventDefault on press can swallow dblclick in WebKitGTK: count by hand.
export class CanvasClickCounter
{
  private lastTime = Number.NEGATIVE_INFINITY;
  private lastX = 0;
  private lastY = 0;
  private count = 0;

  register(press: { readonly clientX: number; readonly clientY: number; readonly timeStamp: number }): number
  {
    const isQuick = press.timeStamp - this.lastTime <= CANVAS_LAYER_CONFIG.doubleClickMs;
    const isNear = Math.hypot(press.clientX - this.lastX, press.clientY - this.lastY) <= CANVAS_LAYER_CONFIG.doubleClickDistancePx;
    this.count = isQuick && isNear ? this.count + 1 : 1;
    this.lastTime = press.timeStamp;
    this.lastX = press.clientX;
    this.lastY = press.clientY;

    return this.count;
  }
}
