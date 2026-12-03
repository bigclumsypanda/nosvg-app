import { describe, expect, it } from "vitest";

import { McpDataUri } from "@/Application/McpServer/Models/McpDataUri";

describe("McpDataUri", () => {
  it("reads the type and name of a base64 data: URI, and refuses an oversized one before decoding it", () => {
    const decoded = McpDataUri.decode("data:image/png;name=mood%20board.png;base64,iVBORw0KGgo=", 1024);

    expect(decoded).toEqual({ ok: true, bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), mediaType: "image/png", name: "mood board.png" });
    expect(McpDataUri.decode(`data:text/plain;base64,${"A".repeat(4000)}`, 1024)).toEqual({ ok: false, error: expect.stringContaining("larger than") as unknown });
    expect(McpDataUri.decode("data:text/plain,plain%20text", 1024).ok).toBe(false);
  });
});
