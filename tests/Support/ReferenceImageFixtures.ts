import { DEFAULT_REFERENCE_IMAGE_LIMITS } from "@/Application/Chat/Config/ReferenceImageDefaults";
import type { BrowserFileLike } from "@/Application/Chat/Interfaces/BrowserFileLike";
import type { ReferenceImageDecoder } from "@/Application/Chat/Interfaces/ReferenceImageDecoder";
import type { ReferenceImageLimits } from "@/Application/Chat/Interfaces/ReferenceImageLimits";

export class ReferenceImageFixtures
{
  static readonly PNG_BYTES = new Uint8Array([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    0x00,
    0x00,
    0x00,
    0x0d,
  ]);

  static readonly JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
  static readonly GIF_BYTES = new Uint8Array([
    0x47,
    0x49,
    0x46,
    0x38,
    0x39,
    0x61,
    0x01,
    0x00,
    0x01,
    0x00,
    0x80,
    0x00,
    0x00,
  ]);

  static readonly WEBP_BYTES = new Uint8Array([
    0x52,
    0x49,
    0x46,
    0x46,
    0x24,
    0x00,
    0x00,
    0x00,
    0x57,
    0x45,
    0x42,
    0x50,
    0x56,
    0x50,
  ]);

  static readonly SVG_BYTES = new Uint8Array([...`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>`].map((char) => char.charCodeAt(0)));
  static readonly BMP_BYTES = new Uint8Array([0x42, 0x4d, 0x36, 0x00, 0x00, 0x00, 0x00, 0x00]);
  static readonly TEXT_BYTES = new Uint8Array([..."just a text file"].map((char) => char.charCodeAt(0)));
  static readonly EXIF_JPEG_BYTES = new Uint8Array([
    0xff,
    0xd8,
    0xff,
    0xe1,
    0x00,
    0x10,
    0x45,
    0x78,
    0x69,
    0x66,
    0x00,
    0x00,
    0x47,
    0x50,
    0x53,
  ]);

  static readonly TINY_LIMITS: ReferenceImageLimits = {
    ...DEFAULT_REFERENCE_IMAGE_LIMITS,
    maxBytes: 64,
    maxDimension: 100,
    maxPixels: 4_000,
    maxImagesPerTurn: 2,
  };

  static photoBytes(): Uint8Array
  {
    return new Uint8Array([
      ...ReferenceImageFixtures.EXIF_JPEG_BYTES,
      0xff,
      0xd8,
      0xff,
      0x00,
      0x01,
    ]);
  }

  static fakeDecoder(overrides: {
    readonly width?: number;
    readonly height?: number;
    readonly thumbnailDataUrl?: string | null;
    readonly modelDataUrl?: string | null;
  } = {}): ReferenceImageDecoder
  {
    const { width = 800, height = 600 } = overrides;
    const thumbnailDataUrl = "thumbnailDataUrl" in overrides ? (overrides.thumbnailDataUrl ?? null) : "data:image/jpeg;base64,QUJD";
    const modelDataUrl = "modelDataUrl" in overrides ? (overrides.modelDataUrl ?? null) : "data:image/jpeg;base64,R0hJ";

    return {
      decode: () => Promise.resolve({ width, height, thumbnailDataUrl, modelDataUrl }),
    };
  }

  static fileLike(name: string, type: string, bytes: Uint8Array): BrowserFileLike
  {
    return {
      name,
      type,
      size: bytes.length,
      arrayBuffer: () => Promise.resolve(bytes.buffer.slice(0) as ArrayBuffer),
    };
  }

  static pngHeaderBytes(width: number, height: number): Uint8Array
  {
    const bytes = new Uint8Array(33);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    bytes.set([0, 0, 0, 13], 8);
    bytes.set([0x49, 0x48, 0x44, 0x52], 12);
    bytes[16] = (width >>> 24) & 0xff;
    bytes[17] = (width >>> 16) & 0xff;
    bytes[18] = (width >>> 8) & 0xff;
    bytes[19] = width & 0xff;
    bytes[20] = (height >>> 24) & 0xff;
    bytes[21] = (height >>> 16) & 0xff;
    bytes[22] = (height >>> 8) & 0xff;
    bytes[23] = height & 0xff;
    bytes[24] = 8;
    bytes[25] = 6;

    return bytes;
  }
}
