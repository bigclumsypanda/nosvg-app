import { unzlibSync } from "fflate";

import type { OraDecodedImage } from "../Interfaces/OraDecodedImage";
import { OraPngCrc32 } from "./OraPngCrc32";

// PNG data is zlib-wrapped: use `unzlibSync`; the raw `inflateSync` rejects every real PNG.
export class OraPngDecoder
{
  static decode(png: Uint8Array): OraDecodedImage
  {
    OraPngDecoder.assertSignature(png);

    const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
    let offset = 8;
    let width = 0;
    let height = 0;
    let headerSeen = false;
    const idatParts: Uint8Array[] = [];
    let idatLength = 0;

    while (offset + 8 <= png.length) {
      const length = view.getUint32(offset);
      const type = OraPngDecoder.chunkType(png, offset + 4);
      const dataStart = offset + 8;
      const dataEnd = dataStart + length;

      if (dataEnd + 4 > png.length) {
        throw new Error("ORA PNG is truncated inside a chunk");
      }

      OraPngDecoder.assertChunkCrc(png, view, offset, type, dataStart, length);

      if (type === "IHDR") {
        if (headerSeen || offset !== 8) {
          throw new Error("ORA PNG has its IHDR outside the first chunk");
        }

        headerSeen = true;
        width = view.getUint32(dataStart);
        height = view.getUint32(dataStart + 4);
        OraPngDecoder.assertRgba8Header(view, dataStart, width, height);
      } else if (type === "IDAT") {
        if (!headerSeen) {
          throw new Error("ORA PNG has image data before its header");
        }

        idatParts.push(png.subarray(dataStart, dataEnd));
        idatLength += length;
      } else if (type === "IEND") {
        break;
      } else if (type === "PLTE" || type === "tRNS" || type === "hIST") {
        throw new Error(`ORA PNG uses an unsupported ${type} chunk (8-bit RGBA only)`);
      }

      offset = dataEnd + 4;
    }

    if (!headerSeen) {
      throw new Error("ORA PNG has no header chunk");
    }

    if (idatParts.length === 0) {
      throw new Error("ORA PNG has no image data");
    }

    const compressed = new Uint8Array(idatLength);
    let cursor = 0;

    for (const part of idatParts) {
      compressed.set(part, cursor);
      cursor += part.length;
    }

    return OraPngDecoder.unfilter(width, height, unzlibSync(compressed));
  }

  static peekHeader(png: Uint8Array): { readonly width: number; readonly height: number }
  {
    OraPngDecoder.assertSignature(png);

    if (png.length < 33) {
      throw new Error("ORA PNG is truncated inside its header");
    }

    const view = new DataView(png.buffer, png.byteOffset, png.byteLength);

    if (view.getUint32(8) !== 13 || OraPngDecoder.chunkType(png, 12) !== "IHDR") {
      throw new Error("ORA PNG has its IHDR outside the first chunk");
    }

    OraPngDecoder.assertChunkCrc(png, view, 8, "IHDR", 16, 13);

    const width = view.getUint32(16);
    const height = view.getUint32(20);
    OraPngDecoder.assertRgba8Header(view, 16, width, height);

    return { width, height };
  }

  private static unfilter(width: number, height: number, filtered: Uint8Array): OraDecodedImage
  {
    const stride = width * 4;

    if (filtered.length !== height * (stride + 1)) {
      throw new Error(`ORA PNG has ${filtered.length} filtered bytes for a ${width}×${height} image`);
    }

    const bytes = new Uint8Array(height * stride);
    let previous = new Uint8Array(stride);

    for (let row = 0; row < height; row += 1) {
      const filter = filtered[row * (stride + 1)];
      const current = bytes.subarray(row * stride, (row + 1) * stride);
      const raw = filtered.subarray(row * (stride + 1) + 1, (row + 1) * (stride + 1));

      if (filter === undefined) {
        throw new Error("ORA PNG is truncated inside a scanline");
      }

      OraPngDecoder.reconstructRow(filter, raw, current, previous, stride);
      previous = new Uint8Array(current);
    }

    return { width, height, bytes };
  }

  private static reconstructRow(filter: number, raw: Uint8Array, current: Uint8Array, previous: Uint8Array, stride: number): void
  {
    if (filter > 4) {
      throw new Error(`ORA PNG uses unknown filter ${filter}`);
    }

    for (let index = 0; index < stride; index += 1) {
      const left = index >= 4 ? current[index - 4]! : 0;
      const up = previous[index]!;
      const upperLeft = index >= 4 ? previous[index - 4]! : 0;
      let predict = 0;

      if (filter === 1) {
        predict = left;
      } else if (filter === 2) {
        predict = up;
      } else if (filter === 3) {
        predict = (left + up) >> 1;
      } else if (filter === 4) {
        predict = OraPngDecoder.paeth(left, up, upperLeft);
      }

      current[index] = (raw[index]! + predict) & 0xff;
    }
  }

  private static paeth(left: number, up: number, upperLeft: number): number
  {
    const estimate = left + up - upperLeft;
    const distanceLeft = Math.abs(estimate - left);
    const distanceUp = Math.abs(estimate - up);
    const distanceUpperLeft = Math.abs(estimate - upperLeft);

    if (distanceLeft <= distanceUp && distanceLeft <= distanceUpperLeft) {
      return left;
    }

    if (distanceUp <= distanceUpperLeft) {
      return up;
    }

    return upperLeft;
  }

  private static assertSignature(png: Uint8Array): void
  {
    const signature = [137, 80, 78, 71, 13, 10, 26, 10];

    if (png.length < signature.length || !signature.every((byte, index) => png[index] === byte)) {
      throw new Error("ORA layer bytes are not a PNG image");
    }
  }

  private static chunkType(png: Uint8Array, offset: number): string
  {
    return String.fromCharCode(png[offset]!, png[offset + 1]!, png[offset + 2]!, png[offset + 3]!);
  }

  private static assertChunkCrc(png: Uint8Array, view: DataView, offset: number, type: string, dataStart: number, length: number): void
  {
    const stored = view.getUint32(dataStart + length);
    const computed = OraPngCrc32.checksum(png, offset + 4, 4 + length);

    if (stored !== computed) {
      throw new Error(`ORA PNG ${type} chunk failed its integrity check`);
    }
  }

  private static assertRgba8Header(view: DataView, dataStart: number, width: number, height: number): void
  {
    const bitDepth = view.getUint8(dataStart + 8);
    const colorType = view.getUint8(dataStart + 9);
    const interlace = view.getUint8(dataStart + 12);

    if (width <= 0 || height <= 0) {
      throw new Error(`ORA PNG has invalid dimensions ${width}×${height}`);
    }

    if (bitDepth !== 8 || colorType !== 6) {
      throw new Error(`ORA PNG needs 8-bit RGBA, got depth ${bitDepth} color type ${colorType}`);
    }

    if (interlace !== 0) {
      throw new Error("ORA PNG must not be interlaced");
    }
  }
}
