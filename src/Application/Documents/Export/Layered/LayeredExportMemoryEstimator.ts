import { RASTER_EXPORT_LIMITS } from "@/Application/Documents/Config/RasterExportLimits";
import { RasterDimensionMath } from "@/Application/Documents/Export/RasterDimensionMath";
import { RasterExportValidationError } from "@/Application/Documents/Export/RasterExportValidationError";
import type { RasterDimensions } from "@/Application/Documents/Interfaces/RasterDimensions";

export class LayeredExportMemoryEstimator
{
  static estimateTotal(canvas: RasterDimensions, rasterCount: number): number
  {
    const canvasEstimate = RasterDimensionMath.estimateMemoryBytes(canvas);
    const canvasPixels = canvas.width * canvas.height;
    const croppedBytesPerLayer = canvasPixels * RASTER_EXPORT_LIMITS.bytesPerPixel;
    const estimate = canvasEstimate + (rasterCount + 1) * croppedBytesPerLayer;

    if (!Number.isSafeInteger(estimate)) {
      throw new RasterExportValidationError("max_memory", "memoryLimit", "layered export memory estimate overflowed the safe integer range");
    }

    return estimate;
  }

  static assertTotalWithinLimits(canvas: RasterDimensions, rasterCount: number): number
  {
    const estimate = LayeredExportMemoryEstimator.estimateTotal(canvas, rasterCount);

    if (estimate > RASTER_EXPORT_LIMITS.maxMemoryBytes) {
      throw new RasterExportValidationError("max_memory", "memoryLimit", "layered export exceeds the estimated raster memory limit", { max: RASTER_EXPORT_LIMITS.maxMemoryBytes });
    }

    return estimate;
  }
}
