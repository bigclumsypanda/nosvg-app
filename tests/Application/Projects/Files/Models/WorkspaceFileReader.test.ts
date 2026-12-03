import { describe, expect, it } from "vitest";

import { WORKSPACE_FILE_READING } from "@/Application/Projects/Files/Config/WorkspaceFileReadingConfig";
import { WorkspaceFileReader } from "@/Application/Projects/Files/Models/WorkspaceFileReader";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

function file(name: string, mediaType: string, sha256: string): WorkspaceFile
{
  return { id: "f1", name, mediaType, sizeBytes: 10, sha256, addedAt: "2026-10-16T00:00:00Z" };
}

describe("WorkspaceFileReader", () => {
  it("reads a long document in parts cut at line breaks and reads it once", async () => {
    const line = `${"x".repeat(99)}\n`;
    const text = line.repeat(Math.ceil((WORKSPACE_FILE_READING.partChars * 1.5) / line.length));
    let reads = 0;

    const reader = new WorkspaceFileReader({
      readWorkspaceFile: () => {
        reads += 1;

        return Promise.resolve(new TextEncoder().encode(text));
      },
    });

    const notes = file("notes.md", "text/markdown", "a".repeat(64));

    const first = await reader.read(notes, 1);
    const second = await reader.read(notes, 2);

    expect(first).toMatchObject({ kind: "document", part: 1, parts: 2 });
    expect(first.kind === "document" && first.text.endsWith("\n")).toBe(true);
    expect(second.kind === "document" && first.kind === "document" && first.text + second.text).toBe(text);
    expect(reads).toBe(1);
  });

  it("says when a file is not on this computer and when an SVG cannot be read here", async () => {
    const reader = new WorkspaceFileReader({ readWorkspaceFile: () => Promise.reject(new Error("missing")) });

    await expect(reader.read(file("photo.png", "image/png", "b".repeat(64)))).rejects.toThrow("photo.png is not on this computer");

    const withoutVectors = new WorkspaceFileReader({ readWorkspaceFile: () => Promise.resolve(new Uint8Array([60])) });

    await expect(withoutVectors.read(file("logo.svg", "image/svg+xml", "c".repeat(64)))).rejects.toThrow("cannot be read here");
  });
});
