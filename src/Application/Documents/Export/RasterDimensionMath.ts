import { RASTER_EXPORT_LIMITS } from "../Config/RasterExportLimits";
import type { RasterDimensions } from "../Interfaces/RasterDimensions";
import { RasterExportValidationError } from "./RasterExportValidationError";

export class RasterDimensionMath
{
  static round(value: number): number
  {
    if (!Number.isFinite(value) || value <= 0) {
      throw new RasterExportValidationError("invalid_dimension", "invalidDimension", "raster dimensions must be finite and greater than zero");
    }

    return Math.max(1, Math.floor(value + 0.5));
  }

  static estimateMemoryBytes(dimensions: RasterDimensions): number
  {
    if (
      !Number.isSafeInteger(dimensions.width)
      || !Number.isSafeInteger(dimensions.height)
      || dimensions.width <= 0
      || dimensions.height <= 0
    ) {
      throw new RasterExportValidationError("invalid_dimension", "invalidDimension", "raster dimensions must be positive integers before memory can be estimated");
    }

    const pixels = dimensions.width * dimensions.height;
    const bytesPerPixel = RASTER_EXPORT_LIMITS.bytesPerPixel + RASTER_EXPORT_LIMITS.encoderBytesPerPixel;
    const estimate = pixels * bytesPerPixel + RASTER_EXPORT_LIMITS.fixedOverheadBytes;

    if (!Number.isSafeInteger(estimate)) {
      throw new RasterExportValidationError("max_memory", "memoryLimit", "raster memory estimate overflowed the safe integer range");
    }

    return estimate;
  }
}
