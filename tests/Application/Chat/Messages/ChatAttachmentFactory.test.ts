import { describe, expect, it } from "vitest";

import { ChatAttachmentFactory } from "@/Application/Chat/Messages/ChatAttachmentFactory";

describe("ChatAttachmentFactory", () => {
  it("defaults new attachment metadata and marks explicit invalid states", () => {
    const ready = ChatAttachmentFactory.create({
      name: "ref.png",
      mediaType: "image/png",
      sizeBytes: 512,
      width: 800,
      height: 600,
      thumbnailDataUrl: "data:image/jpeg;base64,AAA",
      modelDataUrl: "data:image/jpeg;base64,BBB",
    });

    expect(ready.status).toBe("ready");
    expect(ready.errorCode).toBeNull();
    expect(ready.width).toBe(800);
    expect(ready.modelDataUrl).toContain("data:image/jpeg");

    const invalid = ChatAttachmentFactory.create({
      name: "broken.png",
      mediaType: "image/png",
      width: 10,
      height: 10,
      thumbnailDataUrl: null,
      modelDataUrl: null,
      status: "invalid",
      errorCode: "thumbnail-unavailable",
    });

    expect(invalid.status).toBe("invalid");
    expect(invalid.errorCode).toBe("thumbnail-unavailable");

    const oversizedModel = ChatAttachmentFactory.create({
      name: "big.jpg",
      mediaType: "image/jpeg",
      modelDataUrl: `data:image/jpeg;base64,${"B".repeat(900_000)}`,
    });

    expect(oversizedModel.modelDataUrl).toBeNull();
  });

  it("stores safe attachment references without filesystem paths", () => {
    const ref = ChatAttachmentFactory.create({
      name: "C:\\Users\\me\\secret\\door.png",
      mediaType: "image/png",
      sizeBytes: 1234,
      thumbnailDataUrl: "data:image/jpeg;base64,AAA",
    });

    expect(ref.name).toBe("door.png");
    expect(ref.name).not.toContain("\\");
    expect(ref.thumbnailDataUrl).toContain("data:image");

    const oversized = ChatAttachmentFactory.create({
      name: "big.png",
      mediaType: "image/png",
      thumbnailDataUrl: `data:image/png;base64,${"B".repeat(200_000)}`,
    });

    expect(oversized.thumbnailDataUrl).toBeNull();
  });
});
