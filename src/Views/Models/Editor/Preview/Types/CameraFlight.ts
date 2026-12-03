import type { CameraState } from "@/Domain/Geometry/Interfaces/CameraState";

export type CameraFlight = {
  readonly from: CameraState;
  readonly to: CameraState;
  readonly durationMs: number;
  readonly onFrame: (camera: CameraState) => void;
  readonly onDone?: () => void;
};
