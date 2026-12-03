import { DOCUMENT_READ_RENDER_LIMITS } from "../Config/DocumentReadBudgets";
import type { RasterFitLimits } from "../Interfaces/RasterFitLimits";

export class DocumentReadRenderDimensions
{
  static fit(
    viewBox: { width: number; height: number },
    requested: { width?: number; height?: number },
    limits: RasterFitLimits = DOCUMENT_READ_RENDER_LIMITS,
  ): { width: number; height: number; logicalWidth: number; logicalHeight: number; clamped: boolean }
  {
    const logical = DocumentReadRenderDimensions.proportional(viewBox, requested, limits.defaultLongestSide);
    const sideScale = limits.maxDimension / Math.max(logical.width, logical.height);
    const pixelScale = Math.sqrt(limits.maxPixels / (logical.width * logical.height));
    const scale = Math.min(1, sideScale, pixelScale);

    if (scale === 1) {
      return { ...logical, logicalWidth: logical.width, logicalHeight: logical.height, clamped: false };
    }

    return {
      width: Math.max(1, Math.floor(logical.width * scale)),
      height: Math.max(1, Math.floor(logical.height * scale)),
      logicalWidth: logical.width,
      logicalHeight: logical.height,
      clamped: true,
    };
  }

  private static proportional(viewBox: { width: number; height: number }, requested: { width?: number; height?: number }, defaultLongestSide: number): { width: number; height: number }
  {
    const hasArea = viewBox.width > 0 && viewBox.height > 0;

    if (!hasArea) {
      const side = Math.max(1, Math.round(requested.width ?? requested.height ?? defaultLongestSide));

      return { width: side, height: side };
    }

    const scale = DocumentReadRenderDimensions.scale(viewBox, requested, defaultLongestSide);

    return { width: Math.max(1, Math.round(viewBox.width * scale)), height: Math.max(1, Math.round(viewBox.height * scale)) };
  }

  private static scale(viewBox: { width: number; height: number }, requested: { width?: number; height?: number }, defaultLongestSide: number): number
  {
    const { width, height } = requested;

    if (width !== undefined && height !== undefined) {
      return Math.min(width / viewBox.width, height / viewBox.height);
    }

    if (width !== undefined) {
      return width / viewBox.width;
    }

    if (height !== undefined) {
      return height / viewBox.height;
    }

    return defaultLongestSide / Math.max(viewBox.width, viewBox.height);
  }
}
