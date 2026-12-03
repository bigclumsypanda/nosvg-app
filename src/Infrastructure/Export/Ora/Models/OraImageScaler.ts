import type { OraDecodedImage } from "../Interfaces/OraDecodedImage";

export class OraImageScaler
{
  static fitWithin(image: OraDecodedImage, maxSide: number): OraDecodedImage
  {
    if (image.bytes.length !== image.width * image.height * 4) {
      throw new Error(`ORA thumbnail needs ${image.width * image.height * 4} bytes for a ${image.width}×${image.height} image, got ${image.bytes.length}`);
    }

    if (image.width <= maxSide && image.height <= maxSide) {
      return image;
    }

    const scale = maxSide / Math.max(image.width, image.height);
    const width = Math.max(1, Math.floor(image.width * scale));
    const height = Math.max(1, Math.floor(image.height * scale));
    const bytes = new Uint8Array(width * height * 4);

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        OraImageScaler.resample(image, bytes, x, y, width, height);
      }
    }

    return { width, height, bytes };
  }

  private static resample(source: OraDecodedImage, target: Uint8Array, x: number, y: number, targetWidth: number, targetHeight: number): void
  {
    const sourceX = (x + 0.5) * (source.width / targetWidth) - 0.5;
    const sourceY = (y + 0.5) * (source.height / targetHeight) - 0.5;
    const clampedX = Math.min(Math.max(sourceX, 0), source.width - 1);
    const clampedY = Math.min(Math.max(sourceY, 0), source.height - 1);
    const x0 = Math.floor(clampedX);
    const y0 = Math.floor(clampedY);
    const x1 = Math.min(x0 + 1, source.width - 1);
    const y1 = Math.min(y0 + 1, source.height - 1);
    const weightX = clampedX - x0;
    const weightY = clampedY - y0;

    const top = OraImageScaler.blend(source, x0, y0, x1, y0, weightX);
    const bottom = OraImageScaler.blend(source, x0, y1, x1, y1, weightX);
    const red = top[0] + (bottom[0] - top[0]) * weightY;
    const green = top[1] + (bottom[1] - top[1]) * weightY;
    const blue = top[2] + (bottom[2] - top[2]) * weightY;
    const alpha = top[3] + (bottom[3] - top[3]) * weightY;
    const offset = (y * targetWidth + x) * 4;

    if (alpha <= 0) {
      target[offset] = 0;
      target[offset + 1] = 0;
      target[offset + 2] = 0;
      target[offset + 3] = 0;

      return;
    }

    target[offset] = Math.round(red / alpha * 255);
    target[offset + 1] = Math.round(green / alpha * 255);
    target[offset + 2] = Math.round(blue / alpha * 255);
    target[offset + 3] = Math.round(alpha * 255);
  }

  private static blend(image: OraDecodedImage, x0: number, y0: number, x1: number, y1: number, weight: number): readonly [number, number, number, number]
  {
    const first = OraImageScaler.premultiplied(image, x0, y0);
    const second = OraImageScaler.premultiplied(image, x1, y1);

    return [
      first[0] + (second[0] - first[0]) * weight,
      first[1] + (second[1] - first[1]) * weight,
      first[2] + (second[2] - first[2]) * weight,
      first[3] + (second[3] - first[3]) * weight,
    ];
  }

  private static premultiplied(image: OraDecodedImage, x: number, y: number): readonly [number, number, number, number]
  {
    const offset = (y * image.width + x) * 4;
    const alpha = image.bytes[offset + 3]! / 255;

    return [
      image.bytes[offset]! / 255 * alpha,
      image.bytes[offset + 1]! / 255 * alpha,
      image.bytes[offset + 2]! / 255 * alpha,
      alpha,
    ];
  }
}
