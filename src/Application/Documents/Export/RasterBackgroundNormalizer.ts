import type { RenderBackground } from "@/Application/Ports/Types/RenderBackground";

import { DEFAULT_RASTER_BACKGROUND } from "../Config/RasterExportLimits";
import { RasterExportValidationError } from "./RasterExportValidationError";

export class RasterBackgroundNormalizer
{
  static normalize(background: RenderBackground): RenderBackground
  {
    if (!RasterBackgroundNormalizer.isSupported(background)) {
      throw new RasterExportValidationError("invalid_background", "background", "PNG export background must be transparent or a supported hexadecimal color");
    }

    if (background.kind === "transparent") {
      return DEFAULT_RASTER_BACKGROUND;
    }

    return { kind: "solid", color: background.color.trim() };
  }

  static isSupported(background: RenderBackground): boolean
  {
    return background.kind === "transparent" || RasterBackgroundNormalizer.isHexColor(background.color);
  }

  private static isHexColor(value: string): boolean
  {
    return /^#[0-9a-f]{3,4}$|^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(value.trim());
  }
}
