import { zlibSync } from "fflate";
import { describe, expect, it } from "vitest";

import { OraPngDecoder } from "@/Infrastructure/Export/Ora/Models/OraPngDecoder";
import { OraPngEncoder } from "@/Infrastructure/Export/Ora/Models/OraPngEncoder";

function testCrc32(bytes: Uint8Array, start: number, length: number): number
{
  let crc = 0xffffffff;

  for (let index = start; index < start + length; index += 1) {
    crc = (crc >>> 8) ^ testCrcTable[(crc ^ bytes[index]!) & 0xff]!;
  }

  return (crc ^ 0xffffffff) >>> 0;
}

const testCrcTable: Uint32Array = (() => {
  const table = new Uint32Array(256);

  for (let value = 0; value < 256; value += 1) {
    let entry = value;

    for (let bit = 0; bit < 8; bit += 1) {
      entry = entry % 2 === 0 ? entry >>> 1 : (entry >>> 1) ^ 0xedb88320;
    }

    table[value] = entry;
  }

  return table;
})();

function testChunk(type: string, data: Uint8Array): Uint8Array
{
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);

  for (let char = 0; char < 4; char += 1) {
    chunk[4 + char] = type.charCodeAt(char);
  }

  chunk.set(data, 8);
  view.setUint32(8 + data.length, testCrc32(chunk, 4, 4 + data.length));

  return chunk;
}

function testPng(width: number, height: number, filteredRows: Uint8Array, colorType = 6, extraIdat = false): Uint8Array
{
  const header = new Uint8Array(13);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(0, width);
  headerView.setUint32(4, height);
  header[8] = 8;
  header[9] = colorType;
  const compressed = zlibSync(filteredRows);

  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    testChunk("IHDR", header),
  ];

  if (extraIdat) {
    const half = Math.floor(compressed.length / 2);
    parts.push(testChunk("IDAT", compressed.subarray(0, half)));
    parts.push(testChunk("IDAT", compressed.subarray(half)));
  } else {
    parts.push(testChunk("IDAT", compressed));
  }

  parts.push(testChunk("IEND", new Uint8Array()));
  const png = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;

  for (const part of parts) {
    png.set(part, offset);
    offset += part.length;
  }

  return png;
}

describe("ORA PNG decoder", () => {
  it("decodes every PNG filter type, one per row", () => {
    const rows = new Uint8Array([
      0,
      10,
      20,
      30,
      40,
      50,
      60,
      70,
      80,
      1,
      1,
      1,
      1,
      1,
      2,
      2,
      2,
      2,
      2,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      3,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      4,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
    ]);

    const decoded = OraPngDecoder.decode(testPng(2, 5, rows));

    expect(decoded.width).toBe(2);
    expect(decoded.height).toBe(5);

    expect([...decoded.bytes]).toEqual([
      10,
      20,
      30,
      40,
      50,
      60,
      70,
      80,
      1,
      1,
      1,
      1,
      3,
      3,
      3,
      3,
      2,
      2,
      2,
      2,
      4,
      4,
      4,
      4,
      1,
      1,
      1,
      1,
      2,
      2,
      2,
      2,
      1,
      1,
      1,
      1,
      2,
      2,
      2,
      2,
    ]);
  });

  it("decodes Paeth against the reference predictor", () => {
    const rows = new Uint8Array([4, 100, 0, 0, 0, 0, 10, 10, 10]);
    const decoded = OraPngDecoder.decode(testPng(2, 1, rows));

    expect([...decoded.bytes]).toEqual([100, 0, 0, 0, 100, 10, 10, 10]);
  });

  it("decodes split IDAT chunks and skips ancillary chunks", () => {
    const rows = new Uint8Array([0, 1, 2, 3, 4]);
    const png = testPng(1, 1, rows, 6, true);
    const text = testChunk("tEXt", new Uint8Array([72, 105, 0, 0]));
    const spliced = new Uint8Array(png.length + text.length);
    spliced.set(png.subarray(0, 33), 0);
    spliced.set(text, 33);
    spliced.set(png.subarray(33), 33 + text.length);

    expect([...OraPngDecoder.decode(spliced).bytes]).toEqual([1, 2, 3, 4]);
  });

  it("rejects non-PNG input, wrong color types and broken integrity", () => {
    expect(() => OraPngDecoder.decode(new Uint8Array([1, 2, 3]))).toThrow("not a PNG");
    expect(() => OraPngDecoder.decode(testPng(1, 1, new Uint8Array([0, 0]), 2))).toThrow("8-bit RGBA");

    const rows = new Uint8Array([0, 9, 9, 9, 9]);
    const png = testPng(1, 1, rows);
    png[png.length - 6] = (png[png.length - 6]! + 1) & 0xff;

    expect(() => OraPngDecoder.decode(png)).toThrow("integrity check");
  });

  it("peeks headers without inflating pixels", () => {
    const rgba = new Uint8Array([10, 20, 30, 128, 0, 0, 0, 0, 255, 255, 255, 255, 7, 8, 9, 10]);

    expect(OraPngDecoder.peekHeader(OraPngEncoder.encode(2, 2, rgba))).toEqual({ width: 2, height: 2 });
    expect(() => OraPngDecoder.peekHeader(new Uint8Array([1, 2, 3]))).toThrow("not a PNG");
    expect(() => OraPngDecoder.peekHeader(testPng(1, 1, new Uint8Array([0, 0]), 2))).toThrow("8-bit RGBA");
    expect(() => OraPngDecoder.peekHeader(testPng(1, 1, new Uint8Array([0, 0])).slice(0, 20))).toThrow("truncated");
  });
});
