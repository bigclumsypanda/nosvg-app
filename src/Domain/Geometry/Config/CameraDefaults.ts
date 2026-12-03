import type { CameraState } from "../Interfaces/CameraState";

export const DEFAULT_CAMERA: CameraState = Object.freeze({
  zoom: 1,
  pan: Object.freeze({ x: 0, y: 0 }),
});
