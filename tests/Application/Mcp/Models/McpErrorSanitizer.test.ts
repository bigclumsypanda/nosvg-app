import { describe, expect, it } from "vitest";

import { McpErrorSanitizer } from "@/Application/Mcp/Models/McpErrorSanitizer";

describe("McpErrorSanitizer", () => {
  it("redacts a Bearer token pattern", () => {
    const message = McpErrorSanitizer.message(new Error("request failed: Authorization: Bearer abc.def-123"));

    expect(message).not.toContain("abc.def-123");
    expect(message).toContain("Bearer [redacted]");
  });

  it("redacts a token embedded in a query string", () => {
    const message = McpErrorSanitizer.message(new Error("fetch failed for https://mcp.example.com/?api_key=super-secret-value"));

    expect(message).not.toContain("super-secret-value");
  });

  it("redacts a known secret even when it appears in a shape no pattern recognizes", () => {
    const secret = "tok_3f9a1c27e8b04d6a_5e21c9b7d4a8f013";
    const message = McpErrorSanitizer.message(new Error(`upstream said: invalid credential "${secret}" for this account`), [secret]);

    expect(message).not.toContain(secret);
    expect(message).toContain("[redacted]");
  });

  it("ignores a known secret shorter than the minimum length to avoid over-redacting incidental text", () => {
    const message = McpErrorSanitizer.message(new Error("field 'key' is required"), ["key"]);

    expect(message).toBe("field 'key' is required");
  });

  it("ignores a null known secret", () => {
    const message = McpErrorSanitizer.message(new Error("plain failure"), [null]);

    expect(message).toBe("plain failure");
  });

  it("bounds the message length", () => {
    const message = McpErrorSanitizer.message(new Error("x".repeat(1000)));

    expect(message.length).toBe(500);
  });
});
