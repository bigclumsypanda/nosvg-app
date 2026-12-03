import type { CameraState } from "@/Domain/Geometry/Interfaces/CameraState";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";

export interface ZoomAtPointOptions
{
  readonly camera: CameraState;
  readonly factor: number;
  readonly anchor: Point;
}
