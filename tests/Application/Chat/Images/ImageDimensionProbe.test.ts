import { describe, expect, it } from "vitest";

import { ImageDimensionProbe } from "@/Application/Chat/Images/ImageDimensionProbe";
import { ReferenceImageFixtures } from "@test/ReferenceImageFixtures";

describe("ImageDimensionProbe", () => {
  it("probes declared dimensions from PNG/GIF/JPEG/WebP headers without decoding", () => {
    expect(ImageDimensionProbe.probe(ReferenceImageFixtures.pngHeaderBytes(800, 600))).toEqual({
      width: 800,
      height: 600,
    });

    const gif = new Uint8Array([
      0x47,
      0x49,
      0x46,
      0x38,
      0x39,
      0x61,
      0x20,
      0x03,
      0x58,
      0x02,
      0x80,
      0x00,
      0x00,
    ]);

    expect(ImageDimensionProbe.probe(gif)).toEqual({ width: 800, height: 600 });

    const jpeg = new Uint8Array([
      0xff,
      0xd8,
      0xff,
      0xc0,
      0x00,
      0x11,
      0x08,
      0x02,
      0x58,
      0x03,
      0x20,
      0x03,
      0x01,
      0x11,
      0x00,
      0x02,
      0x11,
      0x01,
      0x03,
      0x11,
      0x01,
    ]);

    expect(ImageDimensionProbe.probe(jpeg)).toEqual({ width: 800, height: 600 });
    const webpX = new Uint8Array(30);
    webpX.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58], 0);
    webpX[24] = 0x1f;
    webpX[25] = 0x03;
    webpX[27] = 0x57;
    webpX[28] = 0x02;
    expect(ImageDimensionProbe.probe(webpX)).toEqual({ width: 800, height: 600 });
    expect(ImageDimensionProbe.probe(ReferenceImageFixtures.TEXT_BYTES)).toBeNull();
    expect(ImageDimensionProbe.probe(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
    expect(ImageDimensionProbe.probe(new Uint8Array(0))).toBeNull();
  });
});
