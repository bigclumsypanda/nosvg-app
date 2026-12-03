import { DEFAULT_CAMERA } from "@/Domain/Geometry/Config/CameraDefaults";
import type { CameraState } from "@/Domain/Geometry/Interfaces/CameraState";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { PREVIEW_CAMERA_LIMITS } from "./Config/PreviewCameraLimits";
import type { ZoomAtPointOptions } from "./Interfaces/ZoomAtPointOptions";
import type { CameraViewportSize } from "./Types/CameraViewportSize";

export class PreviewCamera
{
  static clamp(camera: CameraState): CameraState
  {
    const zoom = Number.isFinite(camera.zoom) ? PreviewCamera.clampValue(camera.zoom, PREVIEW_CAMERA_LIMITS.minZoom, PREVIEW_CAMERA_LIMITS.maxZoom) : DEFAULT_CAMERA.zoom;

    const pan = {
      x: PreviewCamera.clampFinite(camera.pan.x, PREVIEW_CAMERA_LIMITS.maxPan),
      y: PreviewCamera.clampFinite(camera.pan.y, PREVIEW_CAMERA_LIMITS.maxPan),
    };

    return { zoom, pan };
  }

  static zoomAtPoint(options: ZoomAtPointOptions): CameraState
  {
    const camera = PreviewCamera.clamp(options.camera);

    if (!Number.isFinite(options.factor) || options.factor <= 0) {
      return camera;
    }

    const nextZoom = PreviewCamera.clampValue(camera.zoom * options.factor, PREVIEW_CAMERA_LIMITS.minZoom, PREVIEW_CAMERA_LIMITS.maxZoom);

    const anchor = {
      x: Number.isFinite(options.anchor.x) ? options.anchor.x : 0,
      y: Number.isFinite(options.anchor.y) ? options.anchor.y : 0,
    };

    const basePoint = {
      x: (anchor.x - camera.pan.x) / camera.zoom,
      y: (anchor.y - camera.pan.y) / camera.zoom,
    };

    return PreviewCamera.clamp({
      zoom: nextZoom,
      pan: {
        x: anchor.x - basePoint.x * nextZoom,
        y: anchor.y - basePoint.y * nextZoom,
      },
    });
  }

  static isNear(current: CameraState, target: CameraState, options: { readonly viewport: CameraViewportSize; readonly tolerance: number }): boolean
  {
    const zoomRatio = target.zoom / Math.max(current.zoom, Number.EPSILON);
    const panSlack = Math.max(options.viewport.width, options.viewport.height) * options.tolerance;
    const zoomSettled = Math.abs(zoomRatio - 1) <= options.tolerance;

    return zoomSettled && Math.abs(target.pan.x - current.pan.x) <= panSlack && Math.abs(target.pan.y - current.pan.y) <= panSlack;
  }

  static panBy(camera: CameraState, delta: Point): CameraState
  {
    const current = PreviewCamera.clamp(camera);

    return PreviewCamera.clamp({
      zoom: current.zoom,
      pan: {
        x: current.pan.x + (Number.isFinite(delta.x) ? delta.x : 0),
        y: current.pan.y + (Number.isFinite(delta.y) ? delta.y : 0),
      },
    });
  }

  static clampValue(value: number, minimum: number, maximum: number): number
  {
    return Math.min(maximum, Math.max(minimum, value));
  }

  private static clampFinite(value: number, maximum: number): number
  {
    return Number.isFinite(value) ? PreviewCamera.clampValue(value, -maximum, maximum) : 0;
  }
}
