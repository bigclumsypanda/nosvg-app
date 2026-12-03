import type { RenderBackground } from "@/Application/Ports/Types/RenderBackground";

import type { RasterScalePreset } from "../Types/RasterScalePreset";

export interface RasterExportSettings
{
  readonly width?: number;
  readonly height?: number;
  readonly aspectLocked?: boolean;
  readonly scale?: number;
  readonly scalePreset?: RasterScalePreset;
  readonly background?: RenderBackground;
  readonly padding?: number;
}
