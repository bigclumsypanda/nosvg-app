import { DEFAULT_RASTER_BACKGROUND, RASTER_EXPORT_LIMITS } from "../Config/RasterExportLimits";
import type { RasterDimensions } from "../Interfaces/RasterDimensions";
import type { RasterExportPlan } from "../Interfaces/RasterExportPlan";
import type { RasterExportSettings } from "../Interfaces/RasterExportSettings";
import type { RasterExportSource } from "../Interfaces/RasterExportSource";
import { RasterBackgroundNormalizer } from "./RasterBackgroundNormalizer";
import { RasterDimensionMath } from "./RasterDimensionMath";
import { RasterDimensionResolver } from "./RasterDimensionResolver";
import { RasterExportValidationError } from "./RasterExportValidationError";

export class RasterExportPlanner
{
  static plan(source: RasterExportSource, settings: RasterExportSettings = {}): RasterExportPlan
  {
    const sourceBounds = RasterDimensionResolver.paddedBounds(source.bounds, settings.padding ?? 0);
    const preferred = RasterDimensionResolver.preferredDimensions(source, sourceBounds);
    const aspectLocked = settings.aspectLocked ?? true;
    const scale = RasterDimensionResolver.explicitScale(settings);

    const dimensions = RasterDimensionResolver.resolveDimensions({
      sourceBounds,
      preferred,
      aspectLocked,
      scale,
      settings,
    });

    const background = RasterBackgroundNormalizer.normalize(settings.background ?? DEFAULT_RASTER_BACKGROUND);
    const pixelCount = dimensions.width * dimensions.height;
    const estimatedMemoryBytes = RasterDimensionMath.estimateMemoryBytes(dimensions);

    RasterExportPlanner.validateLimits(dimensions, pixelCount, estimatedMemoryBytes);

    return {
      ...dimensions,
      sourceBounds,
      background,
      aspectLocked,
      scale,
      pixelCount,
      estimatedMemoryBytes,
    };
  }

  private static validateLimits(dimensions: RasterDimensions, pixelCount: number, estimatedMemoryBytes: number): void
  {
    if (
      dimensions.width > RASTER_EXPORT_LIMITS.maxDimension
      || dimensions.height > RASTER_EXPORT_LIMITS.maxDimension
    ) {
      throw new RasterExportValidationError("max_dimension", "maxDimension", "PNG export exceeds the maximum image dimension", { max: RASTER_EXPORT_LIMITS.maxDimension });
    }

    if (pixelCount > RASTER_EXPORT_LIMITS.maxPixels) {
      throw new RasterExportValidationError("max_pixels", "maxPixels", "PNG export exceeds the maximum pixel count", { max: RASTER_EXPORT_LIMITS.maxPixels });
    }

    if (estimatedMemoryBytes > RASTER_EXPORT_LIMITS.maxMemoryBytes) {
      throw new RasterExportValidationError("max_memory", "memoryLimit", "PNG export exceeds the estimated raster memory limit", { max: RASTER_EXPORT_LIMITS.maxMemoryBytes });
    }
  }
}
