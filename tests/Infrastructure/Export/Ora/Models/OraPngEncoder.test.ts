import { describe, expect, it } from "vitest";

import { OraPngDecoder } from "@/Infrastructure/Export/Ora/Models/OraPngDecoder";
import { OraPngEncoder } from "@/Infrastructure/Export/Ora/Models/OraPngEncoder";

describe("ORA PNG encoder", () => {
  it("round-trips encode to decode byte-identically", () => {
    const rgba = new Uint8Array([10, 20, 30, 128, 0, 0, 0, 0, 255, 255, 255, 255, 7, 8, 9, 10]);
    const encoded = OraPngEncoder.encode(2, 2, rgba);
    const decoded = OraPngDecoder.decode(encoded);

    expect(decoded.width).toBe(2);
    expect(decoded.height).toBe(2);
    expect(decoded.bytes).toEqual(rgba);

    expect(encoded[41]).toBe(0x78);
  });

  it("rejects invalid dimensions and short buffers", () => {
    expect(() => OraPngEncoder.encode(2, 2, new Uint8Array(4))).toThrow("needs 16 bytes");
    expect(() => OraPngEncoder.encode(0, 2, new Uint8Array())).toThrow("positive integer dimensions");
  });
});
