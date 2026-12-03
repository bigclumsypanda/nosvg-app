import { unzlibSync } from "fflate";

import type { AseParsedCel } from "./Interfaces/AseParsedCel";
import type { AseParsedFile } from "./Interfaces/AseParsedFile";
import type { AseParsedLayer } from "./Interfaces/AseParsedLayer";

export class AseFileValidator
{
  static parse(bytes: Uint8Array): AseParsedFile
  {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const cursor = { offset: 0 };
    const fileSize = AseFileValidator.readU32(view, bytes, cursor);

    if (fileSize !== bytes.length) {
      throw new Error(`ASE test file declares ${fileSize} bytes but holds ${bytes.length}`);
    }

    if (AseFileValidator.readU16(view, bytes, cursor) !== 0xa5e0) {
      throw new Error("ASE test file has a bad header magic");
    }

    const frames = AseFileValidator.readU16(view, bytes, cursor);
    const width = AseFileValidator.readU16(view, bytes, cursor);
    const height = AseFileValidator.readU16(view, bytes, cursor);
    const depth = AseFileValidator.readU16(view, bytes, cursor);
    const flags = AseFileValidator.readU32(view, bytes, cursor);
    cursor.offset += 2;
    AseFileValidator.assertZeros(view, bytes, cursor, 4 + 4, "header zero DWORDs");
    AseFileValidator.assertZeros(view, bytes, cursor, 1, "indexed transparent index");
    AseFileValidator.assertZeros(view, bytes, cursor, 3, "header padding");
    cursor.offset += 2;
    AseFileValidator.assertZeros(view, bytes, cursor, 1 + 1 + 2 + 2 + 2 + 2, "pixel ratio and grid");
    AseFileValidator.assertZeros(view, bytes, cursor, 84, "header future");

    if (cursor.offset !== 128) {
      throw new Error("ASE test reader mismeasured the 128-byte header");
    }

    const frameSize = AseFileValidator.readU32(view, bytes, cursor);

    if (frameSize !== bytes.length - 128) {
      throw new Error(`ASE test frame declares ${frameSize} bytes but holds ${bytes.length - 128}`);
    }

    if (AseFileValidator.readU16(view, bytes, cursor) !== 0xf1fa) {
      throw new Error("ASE test frame has a bad magic");
    }

    const oldChunks = AseFileValidator.readU16(view, bytes, cursor);
    const frameDuration = AseFileValidator.readU16(view, bytes, cursor);
    AseFileValidator.assertZeros(view, bytes, cursor, 2, "frame future");
    const newChunks = AseFileValidator.readU32(view, bytes, cursor);
    const chunkCount = newChunks === 0 ? oldChunks : newChunks;
    const layers: AseParsedLayer[] = [];
    const cels: AseParsedCel[] = [];
    let profileType = -1;

    for (let index = 0; index < chunkCount; index += 1) {
      const chunkSize = AseFileValidator.readU32(view, bytes, cursor);
      const chunkType = AseFileValidator.readU16(view, bytes, cursor);
      const chunkEnd: number = cursor.offset + chunkSize - 6;

      if (chunkSize < 6 || chunkEnd > bytes.length) {
        throw new Error(`ASE test chunk ${index} overruns the file`);
      }

      if (chunkType === 0x2004) {
        layers.push(AseFileValidator.readLayer(view, bytes, cursor));
      } else if (chunkType === 0x2005) {
        cels.push(AseFileValidator.readCel(view, bytes, cursor, chunkEnd));
      } else if (chunkType === 0x2007) {
        profileType = view.getUint16(cursor.offset, true);
        cursor.offset += 2 + 2 + 4;
        AseFileValidator.assertZeros(view, bytes, cursor, 8, "profile reserved");
      } else {
        throw new Error(`ASE test file has an unexpected chunk 0x${chunkType.toString(16)}`);
      }

      if (cursor.offset !== chunkEnd) {
        throw new Error(`ASE test chunk ${index} mismeasured its payload`);
      }
    }

    for (const cel of cels) {
      if (cel.layerIndex >= layers.length) {
        throw new Error(`ASE test cel references missing layer ${cel.layerIndex}`);
      }
    }

    return { fileSize, frames, width, height, depth, flags, frameDuration, chunkCount, layers, cels, profileType };
  }

  private static readLayer(view: DataView, bytes: Uint8Array, cursor: { offset: number }): AseParsedLayer
  {
    const flags = AseFileValidator.readU16(view, bytes, cursor);

    if ((flags & ~0x07) !== 0) {
      throw new Error(`ASE test layer uses unknown flags 0x${flags.toString(16)}`);
    }

    const type = AseFileValidator.readU16(view, bytes, cursor);
    const level = AseFileValidator.readU16(view, bytes, cursor);
    AseFileValidator.assertZeros(view, bytes, cursor, 2 + 2, "layer default size");
    const blendMode = AseFileValidator.readU16(view, bytes, cursor);
    const opacity = AseFileValidator.readU8(view, bytes, cursor);
    AseFileValidator.assertZeros(view, bytes, cursor, 3, "layer future");
    const name = AseFileValidator.readString(view, bytes, cursor);

    return { flags, type, level, opacity, blendMode, name };
  }

  private static readCel(view: DataView, bytes: Uint8Array, cursor: { offset: number }, end: number): AseParsedCel
  {
    const layerIndex = AseFileValidator.readU16(view, bytes, cursor);
    const x = AseFileValidator.readI16(view, bytes, cursor);
    const y = AseFileValidator.readI16(view, bytes, cursor);
    const opacity = AseFileValidator.readU8(view, bytes, cursor);
    const celType = AseFileValidator.readU16(view, bytes, cursor);
    const zIndex = AseFileValidator.readI16(view, bytes, cursor);
    AseFileValidator.assertZeros(view, bytes, cursor, 5, "cel future");

    if (celType !== 2) {
      throw new Error(`ASE test cel uses unsupported type ${celType}`);
    }

    const width = AseFileValidator.readU16(view, bytes, cursor);
    const height = AseFileValidator.readU16(view, bytes, cursor);
    const pixels = unzlibSync(bytes.slice(cursor.offset, end));
    cursor.offset = end;

    if (pixels.length !== width * height * 4) {
      throw new Error(`ASE test cel inflates to ${pixels.length} bytes for a ${width}×${height} image`);
    }

    return { layerIndex, x, y, opacity, celType, zIndex, width, height, pixels };
  }

  private static readString(view: DataView, bytes: Uint8Array, cursor: { offset: number }): string
  {
    const length = AseFileValidator.readU16(view, bytes, cursor);

    if (cursor.offset + length > bytes.length) {
      throw new Error("ASE test string overruns the file");
    }

    const value = new TextDecoder().decode(bytes.subarray(cursor.offset, cursor.offset + length));
    cursor.offset += length;

    return value;
  }

  private static readU8(view: DataView, bytes: Uint8Array, cursor: { offset: number }): number
  {
    AseFileValidator.assertReadable(bytes, cursor.offset, 1);
    const value = view.getUint8(cursor.offset);
    cursor.offset += 1;

    return value;
  }

  private static readU16(view: DataView, bytes: Uint8Array, cursor: { offset: number }): number
  {
    AseFileValidator.assertReadable(bytes, cursor.offset, 2);
    const value = view.getUint16(cursor.offset, true);
    cursor.offset += 2;

    return value;
  }

  private static readI16(view: DataView, bytes: Uint8Array, cursor: { offset: number }): number
  {
    AseFileValidator.assertReadable(bytes, cursor.offset, 2);
    const value = view.getInt16(cursor.offset, true);
    cursor.offset += 2;

    return value;
  }

  private static readU32(view: DataView, bytes: Uint8Array, cursor: { offset: number }): number
  {
    AseFileValidator.assertReadable(bytes, cursor.offset, 4);
    const value = view.getUint32(cursor.offset, true);
    cursor.offset += 4;

    return value;
  }

  private static assertReadable(bytes: Uint8Array, offset: number, length: number): void
  {
    if (offset + length > bytes.length) {
      throw new Error("ASE test file ends mid-value");
    }
  }

  private static assertZeros(view: DataView, bytes: Uint8Array, cursor: { offset: number }, length: number, what: string): void
  {
    AseFileValidator.assertReadable(bytes, cursor.offset, length);

    for (let index = 0; index < length; index += 1) {
      if (view.getUint8(cursor.offset + index) !== 0) {
        throw new Error(`ASE test ${what} is not zeroed`);
      }
    }

    cursor.offset += length;
  }
}
