import { describe, expect, it } from "vitest";

import type { OraDecodedImage } from "@/Infrastructure/Export/Ora/Interfaces/OraDecodedImage";
import { OraImageScaler } from "@/Infrastructure/Export/Ora/Models/OraImageScaler";

function testImage(width: number, height: number, bytes: readonly number[]): OraDecodedImage
{
  return { width, height, bytes: new Uint8Array(bytes) };
}

describe("ORA image scaler", () => {
  it("passes images within bounds through untouched", () => {
    const image = testImage(2, 2, [255, 0, 0, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const scaled = OraImageScaler.fitWithin(image, 256);

    expect(scaled).toBe(image);
  });

  it("downscales uniform colors exactly and preserves aspect", () => {
    const red = new Array(32).fill(0).map((_, index) => (index % 4 === 0 || index % 4 === 3 ? 255 : 0));
    const scaled = OraImageScaler.fitWithin(testImage(4, 2, red), 2);

    expect(scaled.width).toBe(2);
    expect(scaled.height).toBe(1);
    expect([...scaled.bytes]).toEqual([255, 0, 0, 255, 255, 0, 0, 255]);
  });

  it("blends translucent edges without darkening toward transparent black", () => {
    const scaled = OraImageScaler.fitWithin(testImage(2, 1, [0, 0, 0, 0, 255, 0, 0, 255]), 1);

    expect(scaled.width).toBe(1);
    expect(scaled.height).toBe(1);
    expect([...scaled.bytes]).toEqual([255, 0, 0, 128]);
  });

  it("clamps degenerate dimensions to one pixel", () => {
    const scaled = OraImageScaler.fitWithin(testImage(1000, 1, new Array(4000).fill(255)), 256);

    expect(scaled.width).toBe(256);
    expect(scaled.height).toBe(1);
  });
});
