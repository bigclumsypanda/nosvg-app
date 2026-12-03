import type { CameraState } from "@/Domain/Geometry/Interfaces/CameraState";

import { CameraRig } from "../../Preview/CameraRig";
import type { CameraViewportSize } from "../../Preview/Types/CameraViewportSize";
import type { DrawingCameraConfinement } from "../Interfaces/DrawingCameraConfinement";

export class DrawingCameraBounds
{
  static minimumZoom(input: DrawingCameraConfinement): number | null
  {
    return CameraRig.fitCamera(input.viewport, [input.rect])?.zoom ?? null;
  }

  static clamp(camera: CameraState, input: DrawingCameraConfinement): CameraState
  {
    const minimum = DrawingCameraBounds.minimumZoom(input);

    if (minimum === null || camera.zoom <= 0) {
      return camera;
    }

    const zoom = Math.max(camera.zoom, minimum);
    const center = DrawingCameraBounds.viewportCenter(camera, input.viewport);

    const clamped = {
      x: DrawingCameraBounds.clampAxis(center.x, input.rect.x, input.rect.width, input.viewport.width / zoom),
      y: DrawingCameraBounds.clampAxis(center.y, input.rect.y, input.rect.height, input.viewport.height / zoom),
    };

    return {
      zoom,
      pan: {
        x: input.viewport.width / 2 - clamped.x * zoom,
        y: input.viewport.height / 2 - clamped.y * zoom,
      },
    };
  }

  private static viewportCenter(camera: CameraState, viewport: CameraViewportSize): { readonly x: number; readonly y: number }
  {
    return {
      x: (viewport.width / 2 - camera.pan.x) / camera.zoom,
      y: (viewport.height / 2 - camera.pan.y) / camera.zoom,
    };
  }

  private static clampAxis(center: number, origin: number, extent: number, visible: number): number
  {
    const middle = origin + extent / 2;

    if (visible >= extent) {
      return middle;
    }

    const half = visible / 2;

    return Math.min(origin + extent - half, Math.max(origin + half, center));
  }
}
