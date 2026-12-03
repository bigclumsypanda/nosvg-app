import { describe, expect, it } from "vitest";

import { ImageSignatureDetector } from "@/Application/Chat/Images/ImageSignatureDetector";
import { ReferenceImageFixtures } from "@test/ReferenceImageFixtures";

describe("ImageSignatureDetector", () => {
  it("detects raster signatures and sniffs SVG hiding behind raster names", () => {
    const fixtures = ReferenceImageFixtures;
    expect(ImageSignatureDetector.detect(fixtures.PNG_BYTES)).toBe("png");
    expect(ImageSignatureDetector.detect(fixtures.JPEG_BYTES)).toBe("jpeg");
    expect(ImageSignatureDetector.detect(fixtures.GIF_BYTES)).toBe("gif");
    expect(ImageSignatureDetector.detect(fixtures.WEBP_BYTES)).toBe("webp");
    expect(ImageSignatureDetector.detect(fixtures.SVG_BYTES)).toBe("svg");
    expect(ImageSignatureDetector.detect(fixtures.BMP_BYTES)).toBe("unknown");
    expect(ImageSignatureDetector.detect(fixtures.TEXT_BYTES)).toBe("unknown");
  });
});
