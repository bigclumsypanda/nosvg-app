import { describe, expect, it } from "vitest";

import type { McpCallResult } from "@/Application/Mcp/Interfaces/McpCallResult";
import type { McpReceivedFile } from "@/Application/Mcp/Interfaces/McpReceivedFile";
import type { McpResultFileStore } from "@/Application/Mcp/Interfaces/McpResultFileStore";
import { McpResultFiles } from "@/Application/Mcp/Models/McpResultFiles";

function store(received: McpReceivedFile[]): McpResultFileStore
{
  return {
    keep: (files) => {
      received.push(...files);

      return Promise.resolve({ files: files.map((file, index) => ({ id: `f00000000000${index}`, name: file.name, mediaType: "image/png" })), problems: [] });
    },
  };
}

describe("McpResultFiles", () => {
  it("names a single picture after the file its structured content gives", async () => {
    const received: McpReceivedFile[] = [];

    const result: McpCallResult = {
      isError: false,
      content: [{ type: "image", mimeType: "image/png", dataBase64: "iVBORw==" }],
      structuredContent: { file: "2026-10-16/transparent-234052.png", width: 1440 },
    };

    const kept = await McpResultFiles.keep(result, store(received), "view_image");

    expect(received.map((file) => file.name)).toEqual(["transparent-234052.png"]);
    expect(received[0]?.bytes).toEqual(new Uint8Array([0x89, 0x50, 0x4e, 0x47]));
    expect(kept.kept?.files).toHaveLength(1);
  });

  it("keeps embedded resources of library types under their URI's name and reports the rest", async () => {
    const received: McpReceivedFile[] = [];

    const result: McpCallResult = {
      isError: false,
      content: [
        { type: "image", mimeType: "image/png", dataBase64: "iVBORw==" },
        { type: "image", mimeType: "image/png", dataBase64: "iVBORw==" },
        { type: "resource", uri: "https://host/out/brief%20v2.md?x=1", mimeType: "text/markdown", text: "# Brief", blobBase64: null },
        { type: "resource", uri: "https://host/out/clip.wav", mimeType: "audio/wav", text: null, blobBase64: "AAAA" },
        { type: "resource", uri: "memo://plain", mimeType: null, text: "just text", blobBase64: null },
      ],
      structuredContent: { file: "fox.png" },
    };

    const kept = await McpResultFiles.keep(result, store(received), "render");

    expect(received.map((file) => file.name)).toEqual(["render.png", "render.png", "brief v2.md"]);
    expect(new TextDecoder().decode(received[2]?.bytes)).toBe("# Brief");
    expect(kept.kept?.problems).toEqual(["https://host/out/clip.wav (audio/wav) is not a type project files hold"]);
  });

  it("leaves a result without files untouched", async () => {
    const result: McpCallResult = { isError: false, content: [{ type: "text", text: "ok" }], structuredContent: null };

    expect(await McpResultFiles.keep(result, store([]), "list")).toBe(result);
  });

  it("hands a picture of another format on under its own extension for the store to convert", async () => {
    const received: McpReceivedFile[] = [];
    const result: McpCallResult = { isError: false, content: [{ type: "image", mimeType: "image/avif", dataBase64: "AAAA" }], structuredContent: null };

    await McpResultFiles.keep(result, store(received), "render");

    expect(received.map((file) => file.name)).toEqual(["render.avif"]);
  });

  it("names each picture after the file its structured content lists for it, nested lists included", async () => {
    const received: McpReceivedFile[] = [];

    const result: McpCallResult = {
      isError: false,
      content: [{ type: "image", mimeType: "image/png", dataBase64: "iVBORw==" }, { type: "image", mimeType: "image/png", dataBase64: "iVBORw==" }],
      structuredContent: { images: [{ url: "http://host/outputs/day/edit-1.png", file: "day/edit-1.png" }, { file: "day/edit-2.png" }], status: "completed" },
    };

    await McpResultFiles.keep(result, store(received), "get_job");

    expect(received.map((file) => file.name)).toEqual(["edit-1.png", "edit-2.png"]);
  });
});
