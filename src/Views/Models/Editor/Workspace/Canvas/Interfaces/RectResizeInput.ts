import type { FrameResizeEdge } from "@/Application/Projects/ProjectFiles/Types/FrameResizeEdge";

export interface RectResizeInput
{
  readonly edge: FrameResizeEdge;
  readonly dx: number;
  readonly dy: number;
  readonly minSize: number;
  readonly keepAspect: boolean;
}
