import { describe, expect, it } from "vitest";

import { DOCUMENT_READ_BUDGETS } from "@/Application/Agents/Config/DocumentReadBudgets";
import { DocumentReadToolFactory } from "@/Application/Agents/Tools/DocumentReadToolFactory";
import type { NoSvgToolHandler } from "@/Application/Agents/Types/NoSvgToolHandler";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import type { RenderPngRequest } from "@/Application/Ports/Interfaces/RenderPngRequest";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

const PROLOG = `<?xml version="1.0" encoding="UTF-8"?>\n`;

function houseArtwork(extraWallPadding = ""): string
{
  return (
    `${PROLOG}<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120">`
    + `<defs>`
    + `<linearGradient id="door-paint"><stop offset="0" stop-color="#6b4a2b"/><stop offset="1" stop-color="#3b2414"/></linearGradient>`
    + `<linearGradient id="glass-paint"><stop offset="0" stop-color="#bfe6f5"/><stop offset="1" stop-color="#5b8aa6"/></linearGradient>`
    + `</defs>`
    + `<g data-nosvg-id="house" id="house">`
    + `<rect data-nosvg-id="wall" id="wall" x="0" y="0" width="200" height="120" fill="#e8dcc8"/>${extraWallPadding}`
    + `<g data-nosvg-id="door" id="door">`
    + `<rect data-nosvg-id="door-panel" id="door-panel" x="30" y="40" width="36" height="70" fill="url(#door-paint)"/>`
    + `<g data-nosvg-id="handle" id="handle"><circle id="handle-dot" cx="58" cy="75" r="3" fill="#2b2b2b"/></g>`
    + `</g>`
    + `<g data-nosvg-id="windows" id="windows">`
    + `<g data-nosvg-id="frames" id="frames"><rect id="frame-1" x="100" y="20" width="34" height="30" fill="#5a4632"/></g>`
    + `<g data-nosvg-id="glass" id="glass"><rect id="glass-1" x="104" y="24" width="26" height="22" fill="url(#glass-paint)"/></g>`
    + `</g>`
    + `</g>`
    + `</svg>`
  );
}

function houseManifest(): NoSvgManifest
{
  return {
    format: { id: "nosvg/document", version: 1 },
    document: {
      uuid: "123e4567-e89b-12d3-a456-426614174000",
      name: "House",
      createdAt: "2026-09-06T00:00:00Z",
      updatedAt: "2026-09-06T00:00:00Z",
    },
    canvas: {
      viewBox: { minX: 0, minY: 0, width: 200, height: 120 },
      width: 200,
      height: 120,
      preserveAspectRatio: "xMidYMid meet",
      units: "px",
    },
    layers: {
      house: { name: "House", description: "The whole house", tags: ["structure"] },
      wall: { name: "Wall", tags: ["structure"] },
      door: {
        name: "Door",
        description: "The front door",
        tags: ["door", "entrance"],
        params: [
          {
            id: "door-color",
            name: "color",
            kind: "color",
            default: "#6b4a2b",
            bindings: [{ kind: "attribute", element: "door-panel", attribute: "fill" }],
          },
        ],
      },
      "door-panel": { name: "Door panel" },
      handle: { name: "Handle", description: "Door handle", tags: ["door", "handle"] },
      windows: { name: "Windows", tags: ["window"] },
      frames: { name: "Frames", tags: ["window", "frame"] },
      glass: { name: "Glass", tags: ["window", "glass"] },
    },
  };
}

function makeEngine(artwork = houseArtwork()): TransactionEngine
{
  return new TransactionEngine({ manifest: houseManifest(), artwork, preview: null, references: {} }, {});
}

function makeBlankEngine(): TransactionEngine
{
  const manifest = houseManifest();

  return new TransactionEngine({
    manifest: { ...manifest, layers: {} },
    artwork: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"></svg>',
    preview: null,
    references: {},
  });
}

interface FakeRenderState
{
  requests: RenderPngRequest[];
}

function makeFakeRenderer(state: FakeRenderState): RendererAccessPort
{
  return {
    renderPng: (request: RenderPngRequest) => {
      state.requests.push(request);
      const width = request.width ?? 64;
      const height = request.height ?? 48;
      const bytes = new Uint8Array([137, 80, 78, 71, width % 256, height % 256, 13, 10]);

      return Promise.resolve({ bytes, width, height, warnings: [] });
    },
  };
}

const CONTEXT = { contextKey: "document:d1/chat:c1", isCurrent: () => true };

async function runHandler(handler: NoSvgToolHandler | undefined, input: Record<string, unknown>): Promise<{ ok: boolean; value: unknown }>
{
  if (handler === undefined) {
    throw new Error("handler is missing");
  }

  const outcome = await handler(input, CONTEXT);

  return { ok: outcome.ok, value: outcome };
}

function okData(outcome: unknown): Record<string, unknown>
{
  expect(outcome).toMatchObject({ ok: true });
  const data = (outcome as { data: unknown }).data as Record<string, unknown>;
  expect(data).toBeDefined();

  return data;
}

function localReferenceIds(svg: string): string[]
{
  return [
    ...[...svg.matchAll(/url\(\s*#([^\s)]+)\s*\)/g)].map((match) => match[1]!),
    ...[...svg.matchAll(/(?:href|xlink:href)="#([^"]+)"/g)].map((match) => match[1]!),
  ];
}

function outputIds(svg: string): Set<string>
{
  return new Set([...svg.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]!));
}

describe("document read tools", () => {
  it("exposes the synthesized Base layer through summary, tree and targeted reads", async () => {
    const engine = makeBlankEngine();
    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const summary = okData((await runHandler(handlers.get_document_summary, {})).value);
    expect(summary["layerCount"]).toBe(1);
    expect(summary["rootIds"]).toEqual([BASE_LAYER_ID]);

    const tree = okData((await runHandler(handlers.get_layer_tree, {})).value);
    expect((tree["nodes"] as { id: string }[]).map((node) => node.id)).toEqual([BASE_LAYER_ID]);

    const layer = okData((await runHandler(handlers.get_layer, { layerId: BASE_LAYER_ID, metadataOnly: true })).value);
    expect((layer["metadata"] as { id: string; name: string }).id).toBe(BASE_LAYER_ID);
    expect((layer["metadata"] as { id: string; name: string }).name).toBe("House");
  });

  it("isolates Door: no unrelated Windows/Wall artwork", async () => {
    const engine = makeEngine();
    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const { value } = await runHandler(handlers.get_layer, { layerId: "door" });
    const data = okData(value);
    expect(data["revision"]).toBe(engine.revision);
    const svg = data["svg"] as string;
    expect(svg).toContain('data-nosvg-id="door"');
    expect(svg).toContain('id="door-panel"');
    expect(svg).toContain('id="handle"');
    expect(svg).not.toContain('data-nosvg-id="windows"');
    expect(svg).not.toContain('id="glass-1"');
    expect(svg).not.toContain('id="frame-1"');
    expect(svg).not.toContain('data-nosvg-id="wall"');
    expect(svg).not.toContain('data-nosvg-id="windows"');
  });

  it("keeps primitive SVG source out of the layer tree", async () => {
    const engine = makeEngine();
    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const { value } = await runHandler(handlers.get_layer_tree, {});
    const data = okData(value);
    const serialized = JSON.stringify(data);
    expect(serialized).not.toContain("<rect");
    expect(serialized).not.toContain("<circle");
    expect(serialized).not.toContain("<path");
    expect(serialized).not.toContain("<linearGradient");
    expect(serialized).not.toContain("data-nosvg-id=");
    const nodes = data["nodes"] as { id: string }[];
    expect(nodes.map((node) => node.id)).toEqual(expect.arrayContaining(["house", "door", "handle", "windows", "frames", "glass"]));
  });

  it("returns the editable Door fragment plus the definitions it references", async () => {
    const engine = makeEngine();
    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const { value } = await runHandler(handlers.get_layer, { layerId: "door" });
    const data = okData(value);
    const svg = `${data["svg"] as string}${data["references"] as string}`;
    expect(data["svg"]).toMatch(/^<g data-nosvg-id="door"/);
    expect(svg).toContain('id="door-paint"');
    const ids = outputIds(svg);

    for (const reference of localReferenceIds(svg)) {
      expect(ids.has(reference)).toBe(true);
    }
  });

  it("finds 'door' without dumping the tree and stays deterministic", async () => {
    const engine = makeEngine();
    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const first = okData((await runHandler(handlers.find_layers, { query: "door" })).value);
    const second = okData((await runHandler(handlers.find_layers, { query: "door" })).value);
    expect(first["results"]).toEqual(second["results"]);
    const ids = (first["results"] as { id: string }[]).map((entry) => entry.id);
    expect(ids).toContain("door");
    expect(ids).toContain("handle");
    expect(JSON.stringify(first)).not.toContain("<rect");
  });

  it("lists the shapes of a layer over budget instead of truncated-invalid SVG", async () => {
    const hugePath = `M0 0 ${"L10 10 ".repeat(8000)}`;

    const artwork = `${PROLOG}<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">`
      + `<g data-nosvg-id="big" id="big"><path data-nosvg-id="big-path" id="big-path" d="${hugePath}" fill="#123"/></g>`
      + `</svg>`;

    const manifest = houseManifest();

    const bigEngine = new TransactionEngine({
      manifest: {
        ...manifest,
        document: { ...manifest.document, name: "Big" },
        canvas: { ...manifest.canvas, viewBox: { minX: 0, minY: 0, width: 100, height: 100 } },
        layers: { big: { name: "Big" }, "big-path": { name: "Big path" } },
      },
      artwork,
      preview: null,
      references: {},
    }, {});

    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: bigEngine.revision,
          manifest: bigEngine.manifest,
          artwork: bigEngine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const map = okData((await runHandler(handlers.get_layer, { layerId: "big" })).value);
    expect(map["svgOmitted"]).toBe(true);
    expect(map["shapes"]).toEqual([expect.objectContaining({ id: "big-path", tag: "path" })]);
    expect(JSON.stringify(map)).not.toContain(hugePath.slice(0, 64));

    const shape = await runHandler(handlers.get_layer, { layerId: "big", shapeId: "big-path" });
    expect(shape.value).toMatchObject({ ok: true });
    expect((shape.value as { summary: string }).summary).toMatch(/over the .*budget; it is one shape/);

    const svgValue = await runHandler(handlers.get_layer_svg, { layerId: "big" });
    expect(svgValue.value).toMatchObject({ ok: false });
    expect((svgValue.value as { error: string }).error).toMatch(/budget/i);

    const metadata = okData((await runHandler(handlers.get_layer, { layerId: "big", metadataOnly: true })).value);
    expect(metadata["layerId"]).toBe("big");
    expect(metadata["metadata"]).toBeDefined();
    expect(JSON.stringify(metadata)).not.toContain(hugePath.slice(0, 64));
  });

  it("holds whole-document reads to a stricter budget than targeted layer reads", async () => {
    const padding = `<rect x="0" y="0" width="10" height="10" fill="#010203"/>\n`.repeat(900);
    const engine = makeEngine(houseArtwork(padding));
    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const targeted = await runHandler(handlers.get_layer, { layerId: "door" });
    expect(targeted.ok).toBe(true);
    const whole = await runHandler(handlers.get_layer, { layerId: "document" });
    expect(whole.value).toMatchObject({ ok: false });
    expect((whole.value as { error: string }).error).toMatch(/whole-document budget/i);
    expect(DOCUMENT_READ_BUDGETS.wholeDocumentMaxBytes).toBeLessThan(DOCUMENT_READ_BUDGETS.layerMaxBytes);
  });

  it("always renders PNG and reads the code through get_layer_svg", async () => {
    const engine = makeEngine();
    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const rendered = await runHandler(handlers.render_layer, { layerId: "door" });
    expect(rendered.value).toMatchObject({ ok: true });
    expect(renderState.requests).toHaveLength(1);
    expect(renderState.requests[0]?.fonts?.loadSystemFonts).toBe(true);
    expect(renderState.requests[0]?.svg).toContain('fill="url(#nosvg-render-backdrop)"/><svg ');

    const svg = okData((await runHandler(handlers.get_layer_svg, { layerId: "door" })).value);
    expect(typeof svg["svg"]).toBe("string");
    expect(JSON.stringify(svg)).not.toContain("dataBase64");
  });

  it("forwards the run abort signal to PNG rendering", async () => {
    const engine = makeEngine();
    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const controller = new AbortController();
    const handler = handlers.render_layer;

    if (handler === undefined) {
      throw new Error("render handler is missing");
    }

    await handler({ layerId: "door" }, { ...CONTEXT, signal: controller.signal });

    expect(renderState.requests[0]?.signal).toBe(controller.signal);
  });

  it("renders the whole document for MCP in paint order", async () => {
    const engine = makeEngine();
    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const { value } = await runHandler(handlers.render_layer, { layerId: "document" });
    expect(value).toMatchObject({ ok: true });
    expect(renderState.requests).toHaveLength(1);
    const svg = renderState.requests[0]!.svg;
    expect(svg.indexOf('data-nosvg-id="door"')).toBeLessThan(svg.indexOf('data-nosvg-id="windows"'));
  });

  it("renders bounded PNGs without leaking local paths", async () => {
    const engine = makeEngine();
    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const { value } = await runHandler(handlers.render_layer, { layerId: "door" });
    const data = okData(value);

    const image = data["image"] as {
      mediaType: string;
      dataBase64: string;
      width: number;
      height: number;
    };

    expect(image.mediaType).toBe("image/png");
    expect(image.dataBase64.length).toBeGreaterThan(0);
    expect(image.width).toBeLessThanOrEqual(DOCUMENT_READ_BUDGETS.renderMaxDimension);
    expect(image.height).toBeLessThanOrEqual(DOCUMENT_READ_BUDGETS.renderMaxDimension);
    expect(image.width * image.height).toBeLessThanOrEqual(DOCUMENT_READ_BUDGETS.renderMaxPixels);
    const serialized = JSON.stringify(data);
    expect(serialized).not.toMatch(/\/tmp\//);
    expect(serialized).not.toMatch(/\/home\//);
    expect(serialized).not.toContain(".png");
    expect(data).not.toHaveProperty("path");
    expect(data).not.toHaveProperty("cacheKey");
    expect(renderState.requests).toHaveLength(1);

    const oversized = okData((await runHandler(handlers.render_layer, { layerId: "door", width: 768, height: 768 })).value);
    const bigImage = oversized["image"] as { width: number; height: number };
    expect(bigImage.width * bigImage.height).toBeLessThanOrEqual(DOCUMENT_READ_BUDGETS.renderMaxPixels);
  });

  it("preserves layer aspect and delivers the fitted raster size", async () => {
    const engine = makeEngine();
    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const { value } = await runHandler(handlers.render_layer, { layerId: "door", width: 200, height: 200 });
    const data = okData(value);
    expect(data["requestedDimensions"]).toEqual({ width: 103, height: 200 });
    const image = data["image"] as { width: number; height: number };
    expect(image.width).toBe(103);
    expect(image.height).toBe(200);
    expect(renderState.requests[0]?.width).toBe(103);
    expect(renderState.requests[0]?.height).toBe(200);
    expect(data).not.toHaveProperty("clamped");
  });

  it("reports hidden layers instead of a misleading blank image", async () => {
    const engine = makeEngine();

    engine.submit({
      source: "human",
      baseRevision: engine.revision,
      operations: [{ type: "set_visibility", targetId: "door", visible: false }],
    });

    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const { value } = await runHandler(handlers.render_layer, { layerId: "door" });
    const data = okData(value);
    expect(data["status"]).toBe("hidden");
    expect(data["image"]).toBeNull();
    expect(renderState.requests).toHaveLength(0);
  });

  it("fails stale revisions and missing ids with re-read guidance", async () => {
    const engine = makeEngine();
    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const revisionBefore = engine.revision;

    const stale = await runHandler(handlers.get_layer, {
      layerId: "door",
      expectedRevision: revisionBefore + 99,
    });

    expect(stale.value).toMatchObject({ ok: false, conflict: true });
    expect((stale.value as { error: string }).error).toMatch(/stale revision/i);

    engine.submit({
      source: "human",
      baseRevision: engine.revision,
      operations: [{ type: "delete_subtree", targetId: "door" }],
    });

    expect(engine.revision).toBeGreaterThan(revisionBefore);

    const missing = await runHandler(handlers.get_layer, { layerId: "door" });
    expect(missing.value).toMatchObject({ ok: false });
    const message = (missing.value as { error: string }).error;
    expect(message).toMatch(/not found/);
    expect(message).toMatch(new RegExp(String(engine.revision)));
    expect(message).toMatch(/re-read/i);
  });

  it("never bumps the document revision or history", async () => {
    const engine = makeEngine();
    const renderState: FakeRenderState = { requests: [] };
    const diagnostics: { toolName: string }[] = [];

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
      onDiagnostics: (diagnostic) => diagnostics.push({ toolName: diagnostic.toolName }),
    });

    const revisionBefore = engine.revision;
    const historyBefore = engine.undoEntries().length;

    await runHandler(handlers.get_document_summary, {});
    await runHandler(handlers.get_layer_tree, {});
    await runHandler(handlers.find_layers, { query: "door" });
    await runHandler(handlers.get_layer, { layerId: "door" });
    await runHandler(handlers.get_layer_svg, { layerId: "door" });

    expect(engine.revision).toBe(revisionBefore);
    expect(engine.undoEntries()).toHaveLength(historyBefore);

    expect(diagnostics.map((entry) => entry.toolName)).toEqual(expect.arrayContaining([
      "get_document_summary",
      "get_layer_tree",
      "find_layers",
      "get_layer",
      "get_layer_svg",
    ]));
  });

  it("reduces result sizes meaningfully versus the full document source", async () => {
    const padding = `<rect x="0" y="0" width="10" height="10" fill="#0a0b0c"/>\n`.repeat(200);
    const engine = makeEngine(houseArtwork(padding));
    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const fullBytes = new TextEncoder().encode(engine.artwork).byteLength;

    const summary = okData((await runHandler(handlers.get_document_summary, {})).value);
    const tree = okData((await runHandler(handlers.get_layer_tree, {})).value);
    const door = okData((await runHandler(handlers.get_layer, { layerId: "door" })).value);
    const summaryBytes = new TextEncoder().encode(JSON.stringify(summary)).byteLength;
    const treeBytes = new TextEncoder().encode(JSON.stringify(tree)).byteLength;
    const doorBytes = door["sizeBytes"] as number;

    expect(doorBytes).toBeLessThan(fullBytes * 0.6);
    expect(summaryBytes).toBeLessThan(fullBytes);
    expect(treeBytes).toBeLessThan(fullBytes);
  });

  it("caches by revision and invalidates after a mutation", async () => {
    const engine = makeEngine();
    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: engine.revision,
          manifest: engine.manifest,
          artwork: engine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const first = okData((await runHandler(handlers.get_document_summary, {})).value);
    const second = okData((await runHandler(handlers.get_document_summary, {})).value);
    expect(first["revision"]).toBe(second["revision"]);

    engine.submit({
      source: "human",
      baseRevision: engine.revision,
      operations: [{ type: "rename_layer", layerId: "door", name: "Front door" }],
    });

    const third = okData((await runHandler(handlers.get_document_summary, {})).value);
    expect(third["revision"]).toBe(engine.revision);
    expect(third["revision"]).not.toBe(first["revision"]);
  });

  it("never serves an over-budget tree from cache on the second call", async () => {
    const count = 100;

    const groups = Array.from({ length: count }, (_, index) =>
      `<g data-nosvg-id="bulk-${index}" id="bulk-${index}">`
      + `<rect x="${index}" y="0" width="8" height="8" fill="#112233"/></g>`).join("");

    const artwork = `${PROLOG}<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 100">${groups}</svg>`;
    const layers: Record<string, NoSvgManifest["layers"][string]> = {};

    for (let index = 0; index < count; index += 1) {
      layers[`bulk-${index}`] = { name: `Bulk layer number ${index} with a long descriptive name` };
    }

    const base = houseManifest();

    const bulkEngine = new TransactionEngine({
      manifest: { ...base, layers },
      artwork,
      preview: null,
      references: {},
    }, {});

    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: bulkEngine.revision,
          manifest: bulkEngine.manifest,
          artwork: bulkEngine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const first = okData((await runHandler(handlers.get_layer_tree, {})).value);
    const second = okData((await runHandler(handlers.get_layer_tree, {})).value);
    expect(first["truncated"]).toBe(true);
    expect(second["truncated"]).toBe(true);
    expect(second["nodeCount"]).toBe(first["nodeCount"]);
    expect(second["nodes"]).toEqual(first["nodes"]);
    expect(new TextEncoder().encode(JSON.stringify(second)).byteLength).toBeLessThanOrEqual(DOCUMENT_READ_BUDGETS.wholeDocumentTreeMaxChars);
  });

  it("hard-caps find_layers at the result budget even when validation is bypassed", async () => {
    const count = 30;

    const groups = Array.from({ length: count }, (_, index) =>
      `<g data-nosvg-id="widget-${index}" id="widget-${index}">`
      + `<rect x="${index}" y="0" width="8" height="8" fill="#445566"/></g>`).join("");

    const artwork = `${PROLOG}<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 100">${groups}</svg>`;
    const layers: Record<string, NoSvgManifest["layers"][string]> = {};

    for (let index = 0; index < count; index += 1) {
      layers[`widget-${index}`] = { name: `Widget ${index}`, tags: ["widget"] };
    }

    const base = houseManifest();

    const widgetEngine = new TransactionEngine({
      manifest: { ...base, layers },
      artwork,
      preview: null,
      references: {},
    }, {});

    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: {
        snapshot: () => ({
          revision: widgetEngine.revision,
          manifest: widgetEngine.manifest,
          artwork: widgetEngine.artwork,
        }),
      },
      renderer: makeFakeRenderer(renderState),
    });

    const data = okData((await runHandler(handlers.find_layers, { query: "widget", limit: 50 })).value);
    expect(data["totalMatches"]).toBe(count);
    expect(data["resultCount"]).toBe(DOCUMENT_READ_BUDGETS.findMaxResults);
    expect(data["truncated"]).toBe(true);
  });

  it("renders embedded images with their real bytes but shows the model only tokens", async () => {
    const engine = makeEngine();
    const png = `data:image/png;base64,${"iVBORw0KGgo".repeat(40)}`;
    const artwork = engine.artwork.replace("</svg>", `<image href="${png}" x="0" y="0" width="10" height="10"/></svg>`);
    const renderState: FakeRenderState = { requests: [] };

    const handlers = DocumentReadToolFactory.create({
      source: { snapshot: () => ({ revision: engine.revision, manifest: engine.manifest, artwork }) },
      renderer: makeFakeRenderer(renderState),
    });

    await runHandler(handlers.render_layer, { layerId: "document" });
    expect(renderState.requests[0]?.svg).toContain(png);

    const layer = okData((await runHandler(handlers.get_layer, { layerId: "document" })).value);
    const standalone = okData((await runHandler(handlers.get_layer_svg, { layerId: "document" })).value);
    expect(String(layer["svg"])).toContain("nosvg:embedded/");
    expect(String(layer["svg"])).not.toContain("base64");
    expect(String(standalone["svg"])).not.toContain("base64");
  });
});
