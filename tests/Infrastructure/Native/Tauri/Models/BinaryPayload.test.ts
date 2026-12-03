import { describe, expect, it } from "vitest";

import { BinaryPayload } from "@/Infrastructure/Native/Tauri/Models/BinaryPayload";

describe("BinaryPayload base64 transport", () => {
  it("round-trips arbitrary bytes through standard base64", () => {
    const bytes = new Uint8Array([0x38, 0x42, 0x50, 0x53, 0x00, 0x01, 137, 80, 78, 71, 255, 0, 128]);

    expect(BinaryPayload.toBase64(bytes)).toBe(Buffer.from(bytes).toString("base64"));
  });

  it("pads partial trailing groups explicitly", () => {
    expect(BinaryPayload.toBase64(new Uint8Array())).toBe("");
    expect(BinaryPayload.toBase64(new Uint8Array([0xff]))).toBe("/w==");
    expect(BinaryPayload.toBase64(new Uint8Array([0xff, 0x00]))).toBe("/wA=");
    expect(BinaryPayload.toBase64(new Uint8Array([0xff, 0x00, 0x80]))).toBe("/wCA");
  });
});
