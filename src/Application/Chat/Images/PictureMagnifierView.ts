import { PICTURE_MAGNIFIER } from "../Config/PictureMagnifierConfig";
import type { MagnifierPlan } from "../Interfaces/MagnifierPlan";
import type { PicturePoint } from "../Interfaces/PicturePoint";
import type { PictureRegion } from "../Interfaces/PictureRegion";
import type { PictureSize } from "../Interfaces/PictureSize";

export class PictureMagnifierView
{
  static plan(picture: PictureSize, region: PictureRegion | null, space: PictureSize, kind: "raster" | "svg"): MagnifierPlan
  {
    const scaleX = picture.width / space.width;
    const scaleY = picture.height / space.height;
    const asked = region ?? { x: 0, y: 0, width: space.width, height: space.height };
    const raster = kind === "raster";
    const minSide = raster ? PICTURE_MAGNIFIER.minRasterSide : Math.max(picture.width, picture.height) * PICTURE_MAGNIFIER.minVectorShare;
    const x = PictureMagnifierView.span(asked.x * scaleX, asked.width * scaleX, picture.width, minSide, raster);
    const y = PictureMagnifierView.span(asked.y * scaleY, asked.height * scaleY, picture.height, minSide, raster);

    if (x === null || y === null) {
      throw new Error(`region x ${asked.x}, y ${asked.y}, ${asked.width}×${asked.height} lies outside the picture (${space.width}×${space.height})`);
    }

    const fit = PICTURE_MAGNIFIER.outputSide / Math.max(x.size, y.size);
    const scale = raster ? Math.min(fit, PICTURE_MAGNIFIER.maxZoom) : fit;
    const output = { width: Math.max(1, Math.round(x.size * scale)), height: Math.max(1, Math.round(y.size * scale)) };
    const shownWidth = x.size / scaleX;

    return {
      crop: { x: x.start, y: y.start, width: x.size, height: y.size },
      output,
      crisp: raster && scale >= PICTURE_MAGNIFIER.crispZoom,
      region: {
        x: PictureMagnifierView.round(x.start / scaleX),
        y: PictureMagnifierView.round(y.start / scaleY),
        width: PictureMagnifierView.round(shownWidth),
        height: PictureMagnifierView.round(y.size / scaleY),
      },
      zoom: PictureMagnifierView.round(output.width / shownWidth),
    };
  }

  static locate(point: PicturePoint, picture: PictureSize, space: PictureSize): PicturePoint | null
  {
    const x = (point.x * picture.width) / space.width;
    const y = (point.y * picture.height) / space.height;

    return x >= 0 && y >= 0 && x < picture.width && y < picture.height ? { x, y } : null;
  }

  static onImage(at: PicturePoint, plan: MagnifierPlan): PicturePoint | null
  {
    const { crop, output } = plan;
    const x = ((at.x - crop.x) * output.width) / crop.width;
    const y = ((at.y - crop.y) * output.height) / crop.height;

    return x >= 0 && y >= 0 && x < output.width && y < output.height ? { x, y } : null;
  }

  private static span(start: number, size: number, limit: number, minSide: number, whole: boolean): { readonly start: number; readonly size: number } | null
  {
    let from = Math.max(0, start);
    let to = Math.min(limit, start + size);

    if (!(to > from)) {
      return null;
    }

    const needed = Math.min(minSide, limit);

    if (to - from < needed) {
      from = Math.min(Math.max(0, (from + to - needed) / 2), limit - needed);
      to = from + needed;
    }

    if (whole) {
      from = Math.floor(from);
      to = Math.min(limit, Math.ceil(to));
    }

    return { start: from, size: to - from };
  }

  private static round(value: number): number
  {
    return Math.round(value * 100) / 100;
  }
}
