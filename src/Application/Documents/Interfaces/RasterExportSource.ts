import type { RenderBounds } from "@/Application/Ports/Interfaces/RenderBounds";

import type { RasterDimensions } from "./RasterDimensions";

export interface RasterExportSource
{
  readonly bounds: RenderBounds;
  readonly preferredDimensions?: RasterDimensions;
}
