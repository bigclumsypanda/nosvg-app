import type { RenderBounds } from "@/Application/Ports/Interfaces/RenderBounds";
import type { RenderFontConfig } from "@/Application/Ports/Interfaces/RenderFontConfig";
import type { RenderBackground } from "@/Application/Ports/Types/RenderBackground";

export interface ThumbnailSettings
{
  readonly width?: number;
  readonly height?: number;
  readonly scale?: number;
  readonly bounds?: RenderBounds;
  readonly background?: RenderBackground;
  readonly fonts?: RenderFontConfig;
}
