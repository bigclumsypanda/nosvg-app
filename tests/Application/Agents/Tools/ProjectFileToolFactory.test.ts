// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";
import { ProjectFileToolFactory } from "@/Application/Agents/Tools/ProjectFileToolFactory";
import type { NoSvgToolOutcome } from "@/Application/Agents/Types/NoSvgToolOutcome";
import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import type { WorkspaceFileReading } from "@/Application/Projects/Files/Types/WorkspaceFileReading";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { PlanningPictureMagnifier } from "@test/Fakes/PlanningPictureMagnifier";
import { fixtureManifest } from "@test/TransactionFixtures";

const PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

const ARTWORK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><g data-nosvg-id="base" id="base"><rect id="sky" width="400" height="300" fill="#9cf"/></g></svg>`;

function file(id: string, name: string, mediaType: string): WorkspaceFile
{
  return { id, name, mediaType, sizeBytes: 42, sha256: id.padEnd(64, "0"), addedAt: "2026-10-16T00:00:00Z" };
}

const FILES = [file("f1", "Photo.png", "image/png"), file("f2", "Brief.md", "text/markdown"), file("f3", "Spin.gif", "image/gif")];

function makeEngine(): TransactionEngine
{
  const ingest = SvgIngestServiceFactory.create(new MockNativeBridge());
  const manifest = fixtureManifest();

  return new TransactionEngine({
    manifest: { ...manifest, canvas: { ...manifest.canvas, viewBox: { minX: 0, minY: 0, width: 400, height: 300 } }, layers: { base: { name: "Base" } } },
    artwork: ARTWORK,
    preview: null,
    references: {},
  }, {
    sanitizeSubtree: (xml) => ingest.sanitizeFragment(xml),
    sanitizeDocument: (svg) => ingest.sanitizeDocument(svg),
  });
}

function tools(engine: TransactionEngine): ReadonlyMap<string, NoSvgBoundTool>
{
  const read = (entry: WorkspaceFile, part: number): Promise<WorkspaceFileReading> => {
    if (entry.mediaType === "text/markdown") {
      return Promise.resolve({ kind: "document", text: `# Brief part ${part}`, part, parts: 2 });
    }

    return Promise.resolve({ kind: "image", mediaType: "image/png", dataBase64: PIXEL, width: 1, height: 1 });
  };

  const magnifier = new PlanningPictureMagnifier();

  const bound = ProjectFileToolFactory.create({
    files: () => FILES,
    reader: { read, magnify: (entry, request) => magnifier.magnify({ kind: "raster", bytes: new Uint8Array([1]), mediaType: entry.mediaType }, request) },
    magnifier,
    readBytes: () => Promise.resolve(new Uint8Array([1])),
    placeable: { preparePlaceable: () => Promise.resolve({ kind: "raster", mediaType: "image/png", width: 320, height: 180, data: PIXEL }) },
    ingest: SvgIngestServiceFactory.create(new MockNativeBridge()),
    saveImageFromUrl: (url, name) =>
      url.startsWith("https://cdn.example.com/") ? Promise.resolve({ ...FILES[0]!, name: name ?? "fox.png" }) : Promise.reject(new Error(`${url} answered 404 Not Found`)),
  }, { frame: () => ({ ok: true, frameId: "frame-1", engine }) });

  return new Map(bound.map((tool) => [tool.name, tool]));
}

async function call(map: ReadonlyMap<string, NoSvgBoundTool>, name: string, input: Record<string, unknown>): Promise<NoSvgToolOutcome>
{
  const tool = map.get(name);

  if (tool === undefined) {
    throw new Error(`missing tool ${name}`);
  }

  return tool.handle(input, { contextKey: "chat", isCurrent: () => true });
}

describe("project file tools", () => {
  it("lists the library by kind and page, and reads a picture as an image and a document by parts", async () => {
    const map = tools(makeEngine());

    expect(await call(map, "list_project_files", { kind: "image", limit: 1 })).toMatchObject({
      ok: true,
      data: { total: 2, files: [{ id: "f1", name: "Photo.png", kind: "image" }], nextOffset: 1 },
    });

    expect(await call(map, "read_project_file", { file: "photo.PNG" })).toMatchObject({ ok: true, data: { id: "f1", image: { mediaType: "image/png", dataBase64: PIXEL } } });

    expect(await call(map, "read_project_file", { file: "f1", region: { x: 990, y: 0, width: 40, height: 20 } })).toMatchObject({
      ok: true,
      data: { id: "f1", region: { x: 990, y: 0, width: 10, height: 20 }, shown: { width: 320, height: 640 }, zoom: 32, colors: [{ hex: "#3366CC" }] },
    });

    expect(await call(map, "read_project_file", { file: "f1", grid: true, pick: [{ x: 10, y: 10 }, { x: 5000, y: 0 }] })).toMatchObject({
      ok: true,
      data: { region: { x: 0, y: 0, width: 1000, height: 800 }, picked: [{ x: 10, y: 10, hex: "#3366CC" }, { x: 5000, y: 0, hex: null }], grid: { step: 10 } },
    });

    expect(await call(map, "read_project_file", { file: "f2", part: 2 })).toMatchObject({ ok: true, data: { part: 2, parts: 2, text: "# Brief part 2" } });
    expect(await call(map, "read_project_file", { file: "Photo.jpg" })).toMatchObject({ ok: false, error: expect.stringContaining("Photo.png (f1)") as unknown });
  });

  it("places a picture as one undoable layer and refuses documents and GIFs", async () => {
    const engine = makeEngine();
    const map = tools(engine);
    const outcome = await call(map, "place_project_file", { file: "f1", operationId: "op-1", baseRevision: engine.revision });

    expect(outcome).toMatchObject({ ok: true, data: { fit: "contain" } });
    expect(engine.artwork).toContain(`data:image/png;base64,${PIXEL}`);

    engine.undo();

    expect(engine.artwork).not.toContain(PIXEL);
    expect(await call(map, "place_project_file", { file: "f2", operationId: "op-2", baseRevision: engine.revision })).toMatchObject({ ok: false });
    expect(await call(map, "place_project_file", { file: "f3", operationId: "op-3", baseRevision: engine.revision })).toMatchObject({ ok: false });
  });

  it("saves the picture a link points to as a project file and reports a failed link", async () => {
    const map = tools(makeEngine());

    expect(await call(map, "save_image_from_url", { url: "https://cdn.example.com/out/fox.png", name: "Fox.png" })).toMatchObject({ ok: true, data: { file: { id: "f1", name: "Fox.png" } } });
    expect(await call(map, "save_image_from_url", { url: "https://elsewhere.example.com/gone.png" })).toMatchObject({ ok: false, error: expect.stringContaining("404") as unknown });
  });
});
