import type { RenderBounds } from "@/Application/Ports/Interfaces/RenderBounds";
import type { RenderBackground } from "@/Application/Ports/Types/RenderBackground";

import type { RasterDimensions } from "./RasterDimensions";

export interface RasterExportPlan extends RasterDimensions
{
  readonly sourceBounds: RenderBounds;
  readonly background: RenderBackground;
  readonly aspectLocked: boolean;
  readonly scale: number | null;
  readonly pixelCount: number;
  readonly estimatedMemoryBytes: number;
}
