import type { RenderBounds } from "@/Application/Ports/Interfaces/RenderBounds";

import type { RasterDimensions } from "../Interfaces/RasterDimensions";
import type { RasterExportSettings } from "../Interfaces/RasterExportSettings";
import type { RasterExportSource } from "../Interfaces/RasterExportSource";
import { RasterDimensionMath } from "./RasterDimensionMath";
import { RasterExportValidationError } from "./RasterExportValidationError";

export class RasterDimensionResolver
{
  static paddedBounds(bounds: RenderBounds, padding: number): RenderBounds
  {
    if (
      !Number.isFinite(bounds.x)
      || !Number.isFinite(bounds.y)
      || !Number.isFinite(bounds.width)
      || !Number.isFinite(bounds.height)
      || bounds.width <= 0
      || bounds.height <= 0
    ) {
      throw new RasterExportValidationError("empty_bounds", "emptyBounds", "PNG export needs positive, measurable source bounds");
    }

    if (!Number.isFinite(padding) || padding < 0) {
      throw new RasterExportValidationError("invalid_padding", "padding", "PNG export padding must be finite and non-negative");
    }

    const width = bounds.width + padding * 2;
    const height = bounds.height + padding * 2;

    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      throw new RasterExportValidationError("invalid_padding", "padding", "PNG export padding produced invalid source bounds");
    }

    return {
      x: bounds.x - padding,
      y: bounds.y - padding,
      width,
      height,
    };
  }

  static preferredDimensions(source: RasterExportSource, sourceBounds: RenderBounds): RasterDimensions
  {
    const dimensions = source.preferredDimensions;

    if (dimensions === undefined) {
      return {
        width: RasterDimensionMath.round(sourceBounds.width),
        height: RasterDimensionMath.round(sourceBounds.height),
      };
    }

    const preferredWidth = RasterDimensionResolver.positivePreferredDimension(dimensions.width, "preferred width");
    const preferredHeight = RasterDimensionResolver.positivePreferredDimension(dimensions.height, "preferred height");
    const horizontalScale = preferredWidth / source.bounds.width;
    const verticalScale = preferredHeight / source.bounds.height;

    return {
      width: RasterDimensionResolver.positivePreferredDimension(preferredWidth + (sourceBounds.width - source.bounds.width) * horizontalScale, "preferred width"),
      height: RasterDimensionResolver.positivePreferredDimension(preferredHeight + (sourceBounds.height - source.bounds.height) * verticalScale, "preferred height"),
    };
  }

  static explicitScale(settings: RasterExportSettings): number | null
  {
    if (settings.scale !== undefined) {
      RasterDimensionResolver.validateScale(settings.scale);

      return settings.scale;
    }

    if (settings.scalePreset === undefined) {
      return null;
    }

    return settings.scalePreset === "1x" ? 1 : 2;
  }

  static resolveDimensions(input: {
    readonly sourceBounds: RenderBounds;
    readonly preferred: RasterDimensions;
    readonly aspectLocked: boolean;
    readonly scale: number | null;
    readonly settings: RasterExportSettings;
  }): RasterDimensions
  {
    const { sourceBounds, preferred, aspectLocked, scale, settings } = input;
    const widthOverride = settings.width;
    const heightOverride = settings.height;
    const hasWidth = widthOverride !== undefined;
    const hasHeight = heightOverride !== undefined;

    if (hasWidth) {
      RasterDimensionResolver.validateDimensionOverride(widthOverride, "width");
    }

    if (hasHeight) {
      RasterDimensionResolver.validateDimensionOverride(heightOverride, "height");
    }

    if (hasWidth && hasHeight) {
      return {
        width: RasterDimensionMath.round(widthOverride),
        height: RasterDimensionMath.round(heightOverride),
      };
    }

    if (scale !== null) {
      return {
        width: RasterDimensionMath.round(preferred.width * scale),
        height: RasterDimensionMath.round(preferred.height * scale),
      };
    }

    const sourceAspect = sourceBounds.width / sourceBounds.height;

    if (hasWidth) {
      const width = RasterDimensionMath.round(widthOverride);

      return {
        width,
        height: aspectLocked ? RasterDimensionMath.round(width / sourceAspect) : preferred.height,
      };
    }

    if (hasHeight) {
      const height = RasterDimensionMath.round(heightOverride);

      return {
        width: aspectLocked ? RasterDimensionMath.round(height * sourceAspect) : preferred.width,
        height,
      };
    }

    return preferred;
  }

  private static positivePreferredDimension(value: number, axis: string): number
  {
    if (!Number.isFinite(value) || value <= 0) {
      throw new RasterExportValidationError("invalid_dimension", "invalidDimension", `${axis} must be finite and greater than zero`);
    }

    return RasterDimensionMath.round(value);
  }

  private static validateScale(value: number): void
  {
    if (!Number.isFinite(value) || value <= 0) {
      throw new RasterExportValidationError("invalid_scale", "scale", "PNG export scale must be finite and greater than zero");
    }
  }

  private static validateDimensionOverride(value: number | undefined, axis: string): void
  {
    if (value === undefined || !Number.isFinite(value) || value <= 0) {
      throw new RasterExportValidationError("invalid_dimension", "invalidDimension", `raster ${axis} must be finite and greater than zero`);
    }
  }
}
