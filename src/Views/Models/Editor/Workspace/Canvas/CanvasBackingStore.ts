import type { CameraViewportSize } from "../../Preview/Types/CameraViewportSize";
import { CANVAS_SURFACE_CONFIG } from "../Config/CanvasSurfaceConfig";

export class CanvasBackingStore
{
  static needsResize(canvas: HTMLCanvasElement, viewport: CameraViewportSize, dpr: number): boolean
  {
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    const tooSmall = width < viewport.width || height < viewport.height;
    const tooLarge = width - viewport.width > CANVAS_SURFACE_CONFIG.shrinkSlackPx || height - viewport.height > CANVAS_SURFACE_CONFIG.shrinkSlackPx;

    return tooSmall || tooLarge;
  }

  static resize(canvas: HTMLCanvasElement, viewport: CameraViewportSize, dpr: number): void
  {
    const width = CanvasBackingStore.stepped(viewport.width);
    const height = CanvasBackingStore.stepped(viewport.height);

    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }

  private static stepped(side: number): number
  {
    const step = CANVAS_SURFACE_CONFIG.growStepPx;

    return Math.max(step, Math.ceil(side / step) * step);
  }
}
