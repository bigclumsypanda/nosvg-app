import { PICTURE_MAGNIFIER } from "../Config/PictureMagnifierConfig";
import type { PictureColor } from "../Interfaces/PictureColor";

export class PictureColorSummary
{
  static of(rgba: ArrayLike<number>): { readonly colors: readonly PictureColor[]; readonly transparent: number }
  {
    const buckets = new Map<number, { red: number; green: number; blue: number; count: number }>();
    let opaque = 0;
    let total = 0;

    for (let index = 0; index + 3 < rgba.length; index += 4) {
      total += 1;

      if ((rgba[index + 3] ?? 0) < 128) {
        continue;
      }

      const red = rgba[index] ?? 0;
      const green = rgba[index + 1] ?? 0;
      const blue = rgba[index + 2] ?? 0;
      const key = ((red >> 3) << 10) | ((green >> 3) << 5) | (blue >> 3);
      const bucket = buckets.get(key) ?? { red: 0, green: 0, blue: 0, count: 0 };

      bucket.red += red;
      bucket.green += green;
      bucket.blue += blue;
      bucket.count += 1;
      buckets.set(key, bucket);
      opaque += 1;
    }

    const merged: { red: number; green: number; blue: number; count: number }[] = [];

    for (const bucket of [...buckets.values()].sort((left, right) => right.count - left.count)) {
      const near = merged.find((color) => PictureColorSummary.distance(color, bucket) < PICTURE_MAGNIFIER.colorMergeDistance);

      if (near === undefined) {
        merged.push({ ...bucket });
      } else {
        near.red += bucket.red;
        near.green += bucket.green;
        near.blue += bucket.blue;
        near.count += bucket.count;
      }
    }

    const colors = merged
      .filter((color) => opaque > 0 && color.count / opaque >= PICTURE_MAGNIFIER.minColorShare)
      .sort((left, right) => right.count - left.count)
      .slice(0, PICTURE_MAGNIFIER.maxColors)
      .map((color) => ({ hex: PictureColorSummary.hex(color.red / color.count, color.green / color.count, color.blue / color.count), share: Math.round((color.count / opaque) * 100) / 100 }));

    return { colors, transparent: total === 0 ? 0 : Math.round(((total - opaque) / total) * 100) / 100 };
  }

  static hex(red: number, green: number, blue: number): string
  {
    return `#${[red, green, blue].map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
  }

  private static distance(left: { red: number; green: number; blue: number; count: number }, right: { red: number; green: number; blue: number; count: number }): number
  {
    const red = left.red / left.count - right.red / right.count;
    const green = left.green / left.count - right.green / right.count;
    const blue = left.blue / left.count - right.blue / right.count;

    return Math.sqrt(red * red + green * green + blue * blue);
  }
}
