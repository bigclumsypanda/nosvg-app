import { describe, expect, it } from "vitest";

import { MCP_MAX_RESULT_BYTES } from "@/Application/Mcp/Config/McpConfig";
import type { McpCallResult } from "@/Application/Mcp/Interfaces/McpCallResult";
import { McpContentConverter } from "@/Application/Mcp/Models/McpContentConverter";

function result(overrides: Partial<McpCallResult>): McpCallResult
{
  return { isError: false, content: [], structuredContent: null, ...overrides };
}

describe("McpContentConverter", () => {
  it("converts text blocks into Pi text content", () => {
    const conversion = McpContentConverter.toPiContent(result({ content: [{ type: "text", text: "hello" }] }));

    expect(conversion.content).toEqual([{ type: "text", text: "hello" }]);
    expect(conversion.summary).toBe("hello");
  });

  it("converts a bounded image into Pi image content", () => {
    const conversion = McpContentConverter.toPiContent(result({
      content: [{ type: "image", mimeType: "image/png", dataBase64: "AAAA" }],
    }));

    expect(conversion.content).toEqual([{ type: "image", mimeType: "image/png", data: "AAAA" }]);
  });

  it("degrades an unsupported image mime type to text", () => {
    const conversion = McpContentConverter.toPiContent(result({
      content: [{ type: "image", mimeType: "image/tiff", dataBase64: "AAAA" }],
    }));

    expect(conversion.content).toHaveLength(1);
    expect(conversion.content[0]?.type).toBe("text");
    expect(JSON.stringify(conversion.content)).toContain("image omitted");
  });

  it("passes pictures of any size whole, even past the text budget", () => {
    const big = "A".repeat(24 * 1024 * 1024);

    const conversion = McpContentConverter.toPiContent(result({
      content: [{ type: "text", text: "a".repeat(200_000) }, { type: "image", mimeType: "image/png", dataBase64: big }, { type: "image", mimeType: "image/jpeg", dataBase64: big }],
    }));

    expect(conversion.content.filter((entry) => entry.type === "image")).toHaveLength(2);
    expect(JSON.stringify(conversion.content)).not.toContain("image omitted");
  });

  it("shows a picture resource, reads a text resource and names the files kept in the project", () => {
    const conversion = McpContentConverter.toPiContent(result({
      content: [
        { type: "resource", uri: "file:///out/fox.png", mimeType: "image/png", text: null, blobBase64: "AAAA" },
        { type: "resource", uri: "file:///out/notes.md", mimeType: "text/markdown", text: "# Fox", blobBase64: null },
      ],
      kept: { files: [{ id: "f0123456789ab", name: "fox.png", mediaType: "image/png" }], problems: ["notes.md: the project is full"] },
    }));

    expect(conversion.content[1]).toEqual({ type: "image", mimeType: "image/png", data: "AAAA" });

    const text = conversion.content[0]?.type === "text" ? conversion.content[0].text : "";

    expect(text).toContain("# Fox");
    expect(text).toContain("Saved to project files: fox.png (fileId f0123456789ab)");
    expect(text).toContain("Not saved to project files: notes.md: the project is full");
  });

  it("serializes structured content as bounded text", () => {
    const conversion = McpContentConverter.toPiContent(result({ structuredContent: { answer: 42 } }));

    expect(JSON.stringify(conversion.content)).toContain("structured");
    expect(JSON.stringify(conversion.content)).toContain("42");
  });

  it("truncates an oversized text result instead of blowing the budget", () => {
    const conversion = McpContentConverter.toPiContent(result({
      content: [{ type: "text", text: "a".repeat(200_000) }],
    }));

    expect(conversion.truncated).toBe(true);
    expect(JSON.stringify(conversion.content)).toContain("result truncated");
  });

  it("keeps all text, the kept-file note and diagnostics included, within the budget and still names the kept files", () => {
    const conversion = McpContentConverter.toPiContent(result({
      content: [{ type: "text", text: "a".repeat(200_000) }, { type: "image", mimeType: "image/tiff", dataBase64: "AAAA" }],
      structuredContent: { more: "b".repeat(50_000) },
      kept: { files: [{ id: "f0123456789ab", name: "fox.png", mediaType: "image/png" }], problems: [`${"x".repeat(500_000)} is not a type project files hold`] },
    }));

    const text = conversion.content[0]?.type === "text" ? conversion.content[0].text : "";

    expect(new TextEncoder().encode(text).length).toBeLessThanOrEqual(MCP_MAX_RESULT_BYTES);
    expect(text).toContain("fox.png (fileId f0123456789ab)");
    expect(conversion.truncated).toBe(true);
  });
});
