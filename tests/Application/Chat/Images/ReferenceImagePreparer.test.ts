import { describe, expect, it } from "vitest";

import { DEFAULT_REFERENCE_IMAGE_LIMITS } from "@/Application/Chat/Config/ReferenceImageDefaults";
import { ReferenceImagePreparer } from "@/Application/Chat/Images/ReferenceImagePreparer";
import type { ReferenceImageDecoder } from "@/Application/Chat/Interfaces/ReferenceImageDecoder";
import { ReferenceImageFixtures } from "@test/ReferenceImageFixtures";

describe("ReferenceImagePreparer", () => {
  it("rejects huge-dimensions-small-bytes decompression bombs after decode", async () => {
    const decoder = ReferenceImageFixtures.fakeDecoder({ width: 9000, height: 9000 });

    const result = await new ReferenceImagePreparer({
      decoder,
      limits: ReferenceImageFixtures.TINY_LIMITS,
    }).prepare({
      name: "bomb.png",
      mimeType: "image/png",
      bytes: ReferenceImageFixtures.PNG_BYTES,
    });

    expect(result).toMatchObject({ rejection: { code: "too-many-pixels" } });
  });

  it("rejects header bombs before decode without invoking the decoder", async () => {
    let decoded = 0;

    const decoder: ReferenceImageDecoder = {
      decode: () => {
        decoded += 1;

        return Promise.resolve({
          width: 1,
          height: 1,
          thumbnailDataUrl: "data:image/jpeg;base64,QUJD",
          modelDataUrl: "data:image/jpeg;base64,R0hJ",
        });
      },
    };

    const result = await new ReferenceImagePreparer({ decoder }).prepare({
      name: "bomb.png",
      mimeType: "image/png",
      bytes: ReferenceImageFixtures.pngHeaderBytes(40_000, 40_000),
    });

    expect(result).toMatchObject({ rejection: { code: "too-many-pixels" } });
    expect(decoded).toBe(0);
  });

  it("rejects corrupt content whose extension looks valid", async () => {
    const decoder: ReferenceImageDecoder = {
      decode: () => Promise.reject(new Error("boom")),
    };

    const result = await new ReferenceImagePreparer({ decoder }).prepare({
      name: "valid.png",
      mimeType: "image/png",
      bytes: ReferenceImageFixtures.PNG_BYTES,
    });

    expect(result).toMatchObject({ rejection: { code: "decode-failed" } });
  });

  it("keeps a clear invalid state when derivatives are unavailable instead of crashing", async () => {
    const decoder = ReferenceImageFixtures.fakeDecoder({
      thumbnailDataUrl: null,
      modelDataUrl: null,
    });

    const result = await new ReferenceImagePreparer({ decoder }).prepare({
      name: "photo.jpg",
      mimeType: "image/jpeg",
      bytes: ReferenceImageFixtures.JPEG_BYTES,
    });

    expect("attachment" in result && result.attachment.status).toBe("invalid");

    if ("attachment" in result) {
      expect(result.attachment.thumbnailDataUrl).toBeNull();
      expect(result.attachment.modelDataUrl).toBeNull();
    }
  });

  it("produces the same attachment model for picker, paste and drop bytes", async () => {
    const decoder = ReferenceImageFixtures.fakeDecoder();
    const preparer = new ReferenceImagePreparer({ decoder });

    const viaPicker = await preparer.prepareFiles([
      ReferenceImageFixtures.fileLike("C:\\Users\\me\\secret\\ref.png", "image/png", ReferenceImageFixtures.PNG_BYTES),
    ], 0);

    const viaPaste = await preparer.prepareFiles([ReferenceImageFixtures.fileLike("ref.png", "", ReferenceImageFixtures.PNG_BYTES)], 0);

    const viaDrop = await preparer.prepareFiles([
      ReferenceImageFixtures.fileLike("/tmp/dl/ref.png", "image/png", ReferenceImageFixtures.PNG_BYTES),
    ], 0);

    expect(viaPicker.rejected).toEqual([]);

    const strip = (attachment: {
      readonly id: string;
      readonly name: string;
      readonly mediaType: string;
      readonly sizeBytes: number | null;
      readonly width: number | null;
      readonly height: number | null;
      readonly thumbnailDataUrl: string | null;
      readonly modelDataUrl: string | null;
      readonly status: "ready" | "invalid";
      readonly errorCode: string | null;
    }) => {
      const { id: _dropped, ...rest } = attachment;

      return rest;
    };

    expect(viaPicker.attachments.map(strip)).toEqual(viaPaste.attachments.map(strip));
    expect(viaPicker.attachments.map(strip)).toEqual(viaDrop.attachments.map(strip));
    expect(viaPicker.attachments[0]?.name).toBe("ref.png");
  });

  it("bounds the model derivative and drops EXIF/GPS segments", async () => {
    const withoutExif = "data:image/jpeg;base64,UVJTVFVWV1hZWg";

    const decoder = ReferenceImageFixtures.fakeDecoder({
      width: 4000,
      height: 3000,
      thumbnailDataUrl: "data:image/jpeg;base64,QUJD",
      modelDataUrl: withoutExif,
    });

    const result = await new ReferenceImagePreparer({ decoder }).prepare({
      name: "camera.jpg",
      mimeType: "image/jpeg",
      bytes: ReferenceImageFixtures.photoBytes(),
    });

    expect("attachment" in result).toBe(true);

    if (!("attachment" in result)) {
      return;
    }

    expect(Buffer.from(ReferenceImageFixtures.photoBytes()).toString("binary")).toContain("Exif");
    const modelPayload = Buffer.from(result.attachment.modelDataUrl?.split(",")[1] ?? "", "base64").toString("binary");
    expect(modelPayload).not.toContain("Exif");
    expect(modelPayload).not.toContain("GPS");
    expect(result.attachment.width).toBe(4000);
    expect(result.attachment.height).toBe(3000);
    expect(modelPayload.length).toBeLessThanOrEqual(DEFAULT_REFERENCE_IMAGE_LIMITS.modelMaxDataUrlChars);
  });
});
