import type { CameraState } from "@/Domain/Geometry/Interfaces/CameraState";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";
import { PreviewCamera } from "@/Views/Models/Editor/Preview/PreviewCamera";

import { CAMERA_FIT_LABEL_HEIGHT_PX, CAMERA_FIT_MAX_ZOOM, CAMERA_FIT_PADDING_PX, CAMERA_FIT_TOOLBAR_RESERVE_PX } from "./Config/CameraAnimationConfig";
import type { CameraFlight } from "./Types/CameraFlight";
import type { CameraViewportSize } from "./Types/CameraViewportSize";

export class CameraRig
{
  static fitCamera(viewport: CameraViewportSize, rects: readonly FrameRect[]): CameraState | null
  {
    if (rects.length === 0 || viewport.width <= 0 || viewport.height <= 0) {
      return null;
    }

    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;

    for (const rect of rects) {
      minX = Math.min(minX, rect.x);
      minY = Math.min(minY, rect.y);
      maxX = Math.max(maxX, rect.x + rect.width);
      maxY = Math.max(maxY, rect.y + rect.height);
    }

    const topReserve = CAMERA_FIT_LABEL_HEIGHT_PX + CAMERA_FIT_TOOLBAR_RESERVE_PX;
    const availableWidth = Math.max(1, viewport.width - CAMERA_FIT_PADDING_PX * 2);
    const availableHeight = Math.max(1, viewport.height - CAMERA_FIT_PADDING_PX * 2 - topReserve);
    const contentWidth = Math.max(1, maxX - minX);
    const contentHeight = Math.max(1, maxY - minY);
    const zoom = Math.min(availableWidth / contentWidth, availableHeight / contentHeight, CAMERA_FIT_MAX_ZOOM);

    return PreviewCamera.clamp({
      zoom,
      pan: {
        x: CAMERA_FIT_PADDING_PX + (availableWidth - contentWidth * zoom) / 2 - minX * zoom,
        y: CAMERA_FIT_PADDING_PX + topReserve + (availableHeight - contentHeight * zoom) / 2 - minY * zoom,
      },
    });
  }

  static easeInOutCubic(t: number): number
  {
    if (t <= 0) {
      return 0;
    }

    if (t >= 1) {
      return 1;
    }

    return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  }

  static interpolate(from: CameraState, to: CameraState, t: number): CameraState
  {
    const eased = CameraRig.easeInOutCubic(t);

    return PreviewCamera.clamp({
      zoom: from.zoom + (to.zoom - from.zoom) * eased,
      pan: {
        x: from.pan.x + (to.pan.x - from.pan.x) * eased,
        y: from.pan.y + (to.pan.y - from.pan.y) * eased,
      },
    });
  }

  static prefersReducedMotion(): boolean
  {
    return typeof window !== "undefined"
      && typeof window.matchMedia === "function"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  static animate(flight: CameraFlight): () => void
  {
    if (flight.durationMs <= 0 || CameraRig.prefersReducedMotion()) {
      flight.onFrame(flight.to);
      flight.onDone?.();

      return () => undefined;
    }

    let raf = 0;
    const start = performance.now();

    const tick = (now: number): void => {
      const t = Math.min(1, (now - start) / flight.durationMs);
      flight.onFrame(CameraRig.interpolate(flight.from, flight.to, t));

      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        flight.onDone?.();
      }
    };

    raf = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(raf);
  }
}
