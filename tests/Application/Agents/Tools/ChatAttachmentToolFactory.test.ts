// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import type { ChatAttachmentEntry } from "@/Application/Agents/Interfaces/ChatAttachmentEntry";
import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";
import { ChatAttachmentToolFactory } from "@/Application/Agents/Tools/ChatAttachmentToolFactory";
import type { NoSvgToolOutcome } from "@/Application/Agents/Types/NoSvgToolOutcome";
import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import type { ChatAttachmentSourceRecord } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRecord";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { PlanningPictureMagnifier } from "@test/Fakes/PlanningPictureMagnifier";
import { fixtureManifest } from "@test/TransactionFixtures";

const TV_ARTWORK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">`
  + `<g data-nosvg-id="base" id="base">`
  + `<g data-nosvg-id="tv" id="tv" data-nosvg-clip-children="#tv-screen" transform="translate(100 50)">`
  + `<rect id="tv-body" width="200" height="150" fill="#333"/><rect id="tv-screen" x="20" y="20" width="160" height="90" fill="#111"/>`
  + `</g></g></svg>`;

const PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

function ref(id: string, overrides: Partial<ChatAttachmentRef> = {}): ChatAttachmentRef
{
  return {
    id,
    name: `${id}.png`,
    mediaType: "image/png",
    sizeBytes: 100,
    width: 320,
    height: 180,
    thumbnailDataUrl: `data:image/png;base64,${PIXEL}`,
    modelDataUrl: `data:image/png;base64,${PIXEL}`,
    status: "ready",
    errorCode: null,
    ...overrides,
  };
}

function makeEngine(): TransactionEngine
{
  const ingest = SvgIngestServiceFactory.create(new MockNativeBridge());
  const manifest = fixtureManifest();

  return new TransactionEngine({
    manifest: { ...manifest, canvas: { ...manifest.canvas, viewBox: { minX: 0, minY: 0, width: 400, height: 300 } }, layers: { base: { name: "Base" }, tv: { name: "TV" } } },
    artwork: TV_ARTWORK,
    preview: null,
    references: {},
  }, {
    sanitizeSubtree: (xml) => ingest.sanitizeFragment(xml),
    sanitizeDocument: (svg) => ingest.sanitizeDocument(svg),
  });
}

function tools(
  engine: TransactionEngine,
  entries: readonly ChatAttachmentEntry[],
  sources: Readonly<Record<string, ChatAttachmentSourceRecord>>,
  magnifier = new PlanningPictureMagnifier(),
): ReadonlyMap<string, NoSvgBoundTool>
{
  const bound = ChatAttachmentToolFactory.create({
    attachments: () => entries,
    loadSource: (attachmentId) => Promise.resolve(sources[attachmentId] ?? null),
    magnifier,
    ingest: SvgIngestServiceFactory.create(new MockNativeBridge()),
    frame: () => ({ ok: true, frameId: "frame-1", engine }),
  });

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

const RASTER: ChatAttachmentSourceRecord = { attachmentId: "photo", kind: "raster", mediaType: "image/png", width: 320, height: 180, data: PIXEL };

describe("chat attachment tools", () => {
  it("lists every attachment of the chat with its id and whether it can be placed", async () => {
    const map = tools(makeEngine(), [{ ref: ref("old"), current: false }, { ref: ref("brief", { mediaType: "text/plain", documentText: "notes" }), current: true }], {});
    const outcome = await call(map, "list_chat_attachments", {});

    expect(outcome.ok && outcome.data).toMatchObject({
      attachments: [
        { attachmentId: "old", kind: "image", message: "an earlier message", placeable: true },
        { attachmentId: "brief", kind: "document", message: "this message", placeable: false },
      ],
    });
  });

  it("shows an earlier picture again as an image block", async () => {
    const outcome = await call(tools(makeEngine(), [{ ref: ref("old"), current: false }], {}), "view_chat_attachment", { attachmentId: "old" });

    expect(outcome.ok && outcome.data).toMatchObject({ attachmentId: "old", image: { mediaType: "image/png", dataBase64: PIXEL } });
  });

  it("magnifies a region from the placeable copy, in the size the attachment was reported at", async () => {
    const magnifier = new PlanningPictureMagnifier({ width: 640, height: 360 });
    const map = tools(makeEngine(), [{ ref: ref("old"), current: false }], { old: RASTER }, magnifier);
    const outcome = await call(map, "view_chat_attachment", { attachmentId: "old", region: { x: 100, y: 50, width: 20, height: 10 } });

    expect(magnifier.calls[0]).toMatchObject({ source: { kind: "raster" }, request: { space: { width: 320, height: 180 } } });
    expect(outcome.ok && outcome.data).toMatchObject({ region: { x: 100, y: 50, width: 20, height: 10 }, shown: { width: 1024, height: 512 }, zoom: 51.2 });

    expect(await call(tools(makeEngine(), [{ ref: ref("old"), current: false }], {}), "view_chat_attachment", { attachmentId: "old", region: { x: 0, y: 0, width: 5, height: 5 } })).toMatchObject({
      ok: false,
    });
  });

  it("places a picture into a window layer, covering its slot, in one undoable transaction", async () => {
    const engine = makeEngine();
    const map = tools(engine, [{ ref: ref("photo"), current: true }], { photo: RASTER });
    const outcome = await call(map, "place_chat_attachment", { attachmentId: "photo", parentId: "tv", operationId: "op-1", baseRevision: engine.revision });

    expect(outcome.ok).toBe(true);
    expect(outcome.ok && outcome.data).toMatchObject({ placedInto: { x: 120, y: 70, width: 160, height: 90 }, fit: "cover", clippedBySlot: true });

    const layerId = outcome.ok ? (outcome.data as { layerId: string }).layerId : "";
    expect(engine.artwork).toMatch(new RegExp(`<g data-nosvg-id="tv"[^>]*>.*<g data-nosvg-id="${layerId}" id="${layerId}" transform="matrix\\(0\\.5 0 0 0\\.5 20 20\\)"`, "s"));
    expect(engine.artwork).toContain(`data:image/png;base64,${PIXEL}`);
  });

  it("turns an attached SVG into editable layers at the box it is given", async () => {
    const engine = makeEngine();

    const svg: ChatAttachmentSourceRecord = {
      attachmentId: "logo",
      kind: "svg",
      mediaType: "image/svg+xml",
      width: 10,
      height: 10,
      data: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g id="mark"><circle cx="5" cy="5" r="5" fill="#f00"/></g></svg>`,
    };

    const map = tools(engine, [{ ref: ref("logo", { mediaType: "image/svg+xml" }), current: true }], { logo: svg });
    const outcome = await call(map, "place_chat_attachment", { attachmentId: "logo", x: 0, y: 0, width: 40, height: 40, operationId: "op-2", baseRevision: engine.revision });

    expect(outcome.ok).toBe(true);
    expect(engine.artwork).toContain(`<circle cx="5" cy="5" r="5" fill="#f00"/>`);
    expect(engine.artwork).toContain(`transform="matrix(4 0 0 4 0 0)"`);
  });

  it("refuses documents and attachments the chat does not have", async () => {
    const engine = makeEngine();
    const map = tools(engine, [{ ref: ref("brief", { documentText: "notes" }), current: true }], {});

    expect(await call(map, "place_chat_attachment", { attachmentId: "brief", operationId: "op-3", baseRevision: engine.revision })).toMatchObject({ ok: false });
    expect(await call(map, "place_chat_attachment", { attachmentId: "ghost", operationId: "op-4", baseRevision: engine.revision })).toMatchObject({ ok: false });
  });
});
