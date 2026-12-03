import { zlibSync } from "fflate";

import { OraPngCrc32 } from "./OraPngCrc32";

export class OraPngEncoder
{
  static encode(width: number, height: number, rgba: Uint8Array): Uint8Array
  {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
      throw new Error(`ORA PNG needs positive integer dimensions, got ${width}×${height}`);
    }

    if (rgba.length !== width * height * 4) {
      throw new Error(`ORA PNG needs ${width * height * 4} bytes for a ${width}×${height} image, got ${rgba.length}`);
    }

    const stride = width * 4;
    const raw = new Uint8Array(height * (stride + 1));

    for (let row = 0; row < height; row += 1) {
      raw.set(rgba.subarray(row * stride, (row + 1) * stride), row * (stride + 1) + 1);
    }

    const header = new Uint8Array(13);
    const headerView = new DataView(header.buffer);
    headerView.setUint32(0, width);
    headerView.setUint32(4, height);
    header[8] = 8;
    header[9] = 6;
    const idat = zlibSync(raw);

    return OraPngEncoder.assemble([
      { type: "IHDR", data: header },
      { type: "IDAT", data: idat },
      { type: "IEND", data: new Uint8Array() },
    ]);
  }

  private static assemble(chunks: readonly { readonly type: string; readonly data: Uint8Array }[]): Uint8Array
  {
    const signature = [137, 80, 78, 71, 13, 10, 26, 10];
    let length = signature.length;

    for (const chunk of chunks) {
      length += 12 + chunk.data.length;
    }

    const png = new Uint8Array(length);
    const view = new DataView(png.buffer);
    png.set(signature, 0);
    let offset = signature.length;

    for (const chunk of chunks) {
      view.setUint32(offset, chunk.data.length);

      for (let char = 0; char < 4; char += 1) {
        png[offset + 4 + char] = chunk.type.charCodeAt(char);
      }

      png.set(chunk.data, offset + 8);
      view.setUint32(offset + 8 + chunk.data.length, OraPngCrc32.checksum(png, offset + 4, 4 + chunk.data.length));
      offset += 12 + chunk.data.length;
    }

    return png;
  }
}
