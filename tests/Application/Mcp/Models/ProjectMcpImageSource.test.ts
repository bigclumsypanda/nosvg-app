import { describe, expect, it } from "vitest";

import { ProjectMcpImageSource } from "@/Application/Mcp/Models/ProjectMcpImageSource";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

function file(id: string, name: string, mediaType: string): WorkspaceFile
{
  return { id, name, mediaType, sizeBytes: 3, sha256: id.padEnd(64, "0"), addedAt: "2026-10-17T00:00:00.000Z" };
}

const FILES = [file("f0000000000a1", "fox.webp", "image/webp"), file("f0000000000a2", "logo.svg", "image/svg+xml"), file("f0000000000a3", "brief.md", "text/markdown")];

describe("ProjectMcpImageSource", () => {
  const source = new ProjectMcpImageSource({
    files: () => FILES,
    readBytes: () => Promise.resolve(new Uint8Array([7, 7, 7])),
    placeable: { preparePlaceable: () => Promise.resolve({ kind: "svg", mediaType: "image/svg+xml", width: 24, height: 12, data: "<svg/>" }) },
    renderSvg: (svg, width, height) => Promise.resolve(new Uint8Array([svg.length, width / 64, height / 64])),
    render: (frameId, layerId) => Promise.resolve({ bytes: new Uint8Array([frameId.length, layerId?.length ?? 0]), mediaType: "image/png" }),
  });

  it("sends a stored picture as it is, an SVG as a PNG of its sanitized markup (a small one drawn larger) and a render as PNG", async () => {
    expect(await source.image({ kind: "file", fileId: "f0000000000a1" })).toEqual({ bytes: new Uint8Array([7, 7, 7]), mediaType: "image/webp" });
    expect(await source.image({ kind: "file", fileId: "logo.svg" })).toEqual({ bytes: new Uint8Array([6, 16, 8]), mediaType: "image/png" });
    expect(await source.image({ kind: "render", frameId: "frame", layerId: null })).toEqual({ bytes: new Uint8Array([5, 0]), mediaType: "image/png" });
  });

  it("refuses a document and a file the project does not hold", async () => {
    await expect(source.image({ kind: "file", fileId: "f0000000000a3" })).rejects.toThrow("is a document");
    await expect(source.image({ kind: "file", fileId: "f9999999999999" })).rejects.toThrow("no project file");
  });
});
