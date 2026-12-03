import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import type { CameraViewportSize } from "../../Preview/Types/CameraViewportSize";

export type DrawingCameraConfinement = {
  readonly viewport: CameraViewportSize;
  readonly rect: FrameRect;
};
