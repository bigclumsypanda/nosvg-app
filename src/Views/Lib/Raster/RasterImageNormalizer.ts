import type { DecodedImage } from "./Interfaces/DecodedImage";
import type { NormalizedRaster } from "./Interfaces/NormalizedRaster";
import type { RasterEncodingPolicy } from "./Interfaces/RasterEncodingPolicy";
import { RasterImageDecodeError } from "./RasterImageDecodeError";
import type { RasterMediaType } from "./Types/RasterMediaType";

export class RasterImageNormalizer
{
  static async normalize(blob: Blob, policy: RasterEncodingPolicy): Promise<NormalizedRaster>
  {
    const decoded = await RasterImageNormalizer.decode(blob);

    try {
      return await RasterImageNormalizer.encode(decoded, policy);
    } finally {
      decoded.release();
    }
  }

  private static async encode(decoded: DecodedImage, policy: RasterEncodingPolicy): Promise<NormalizedRaster>
  {
    let scale = Math.min(1, policy.maxDimension / Math.max(decoded.width, decoded.height));
    let quality = policy.jpegQuality;
    let transparent: boolean | null = null;

    for (let attempt = 0; attempt < policy.maxAttempts; attempt += 1) {
      const canvas = RasterImageNormalizer.draw(decoded, scale);
      transparent ??= RasterImageNormalizer.hasTransparency(canvas);
      const mediaType: RasterMediaType = transparent ? "image/png" : "image/jpeg";
      const bytes = await RasterImageNormalizer.toBytes(canvas, mediaType, quality);

      if (bytes.byteLength <= policy.maxBytes) {
        return { bytes, mediaType, width: canvas.width, height: canvas.height };
      }

      if (mediaType === "image/jpeg" && quality > policy.minJpegQuality) {
        quality = policy.minJpegQuality;
        continue;
      }

      scale *= policy.downscaleStep;
    }

    throw new RasterImageDecodeError("the image is too large even after downscaling");
  }

  private static async decode(blob: Blob): Promise<DecodedImage>
  {
    if (typeof createImageBitmap === "function" && blob.type !== "image/svg+xml") {
      try {
        const bitmap = await createImageBitmap(blob);

        return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
      } catch {
        // Some formats (and some WebKit builds) only decode through <img>.
      }
    }

    return RasterImageNormalizer.decodeWithElement(blob);
  }

  private static decodeWithElement(blob: Blob): Promise<DecodedImage>
  {
    const url = URL.createObjectURL(blob);
    const image = new Image();

    return new Promise((resolve, reject) => {
      image.onload = () => {
        const width = image.naturalWidth;
        const height = image.naturalHeight;

        if (width === 0 || height === 0) {
          URL.revokeObjectURL(url);
          reject(new RasterImageDecodeError("the image has no intrinsic size"));

          return;
        }

        resolve({ source: image, width, height, release: () => URL.revokeObjectURL(url) });
      };

      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new RasterImageDecodeError("the file is not a supported image"));
      };

      image.src = url;
    });
  }

  private static draw(decoded: DecodedImage, scale: number): HTMLCanvasElement
  {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(decoded.width * scale));
    canvas.height = Math.max(1, Math.round(decoded.height * scale));
    const context = RasterImageNormalizer.context(canvas);
    context.imageSmoothingQuality = "high";
    context.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);

    return canvas;
  }

  private static hasTransparency(canvas: HTMLCanvasElement): boolean
  {
    const pixels = RasterImageNormalizer.context(canvas).getImageData(0, 0, canvas.width, canvas.height).data;

    for (let index = 3; index < pixels.length; index += 4) {
      if (pixels[index] !== 255) {
        return true;
      }
    }

    return false;
  }

  private static context(canvas: HTMLCanvasElement): CanvasRenderingContext2D
  {
    const context = canvas.getContext("2d", { willReadFrequently: true });

    if (context === null) {
      throw new RasterImageDecodeError("2D canvas is unavailable");
    }

    return context;
  }

  private static toBytes(canvas: HTMLCanvasElement, mediaType: RasterMediaType, quality: number): Promise<Uint8Array>
  {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (encoded) => {
          if (encoded === null) {
            reject(new RasterImageDecodeError("the image could not be encoded"));

            return;
          }

          void encoded.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)), reject);
        },
        mediaType,
        quality,
      );
    });
  }
}
