import { MeasurementGridEffect } from "@/Application/Rendering/Effects/Models/MeasurementGridEffect";

import type { MagnifierGrid } from "../Interfaces/MagnifierGrid";
import type { PictureRegion } from "../Interfaces/PictureRegion";
import type { PictureSize } from "../Interfaces/PictureSize";

export class MagnifierGridOverlay
{
  static svg(imageDataUrl: string, size: PictureSize, region: PictureRegion): { readonly svg: string; readonly width: number; readonly height: number; readonly grid: MagnifierGrid }
  {
    const { width, height } = size;

    const scene = {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><image href="${imageDataUrl}" width="${width}" height="${height}"/></svg>`,
      width,
      height,
      artwork: { x: 0, y: 0, width, height },
      viewBox: { minX: region.x, minY: region.y, width: region.width, height: region.height },
    };

    const result = new MeasurementGridEffect().apply(scene, {});
    const step = typeof result.report["step"] === "number" ? result.report["step"] : 0;

    return { svg: result.scene.svg, width: result.scene.width, height: result.scene.height, grid: { step, offset: { x: result.scene.artwork.x, y: result.scene.artwork.y } } };
  }
}
