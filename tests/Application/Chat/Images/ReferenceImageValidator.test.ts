import { describe, expect, it } from "vitest";

import { ReferenceImageValidator } from "@/Application/Chat/Images/ReferenceImageValidator";
import { ReferenceImageFixtures } from "@test/ReferenceImageFixtures";

describe("ReferenceImageValidator", () => {
  it("rejects SVG, exotic formats, oversized bytes and MIME/signature mismatches", () => {
    const fixtures = ReferenceImageFixtures;

    expect(ReferenceImageValidator.validate({
      name: "photo.png",
      mimeType: "image/png",
      bytes: fixtures.SVG_BYTES,
    })).toEqual({ rejection: "svg-not-allowed" });

    expect(ReferenceImageValidator.validate({
      name: "photo.bmp",
      mimeType: "image/bmp",
      bytes: fixtures.BMP_BYTES,
    })).toEqual({ rejection: "unsupported-format" });

    expect(ReferenceImageValidator.validate({
      name: "notes.txt",
      mimeType: "text/plain",
      bytes: fixtures.TEXT_BYTES,
    })).toEqual({ rejection: "unsupported-format" });

    expect(ReferenceImageValidator.validate({
      name: "photo.png",
      mimeType: "image/png",
      bytes: fixtures.JPEG_BYTES,
    })).toEqual({ rejection: "signature-mismatch" });

    expect(ReferenceImageValidator.validate({ name: "paste", mimeType: "", bytes: fixtures.JPEG_BYTES })).toMatchObject({ valid: { kind: "jpeg", mediaType: "image/jpeg" } });
    expect(ReferenceImageValidator.validate({ name: "huge.png", mimeType: "image/png", bytes: fixtures.PNG_BYTES }, { ...fixtures.TINY_LIMITS, maxBytes: 4 })).toEqual({ rejection: "too-large" });
  });
});
