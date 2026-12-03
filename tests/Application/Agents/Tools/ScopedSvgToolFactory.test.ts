import { describe, expect, it } from "vitest";

import type { AgentRunScope } from "@/Application/Agents/Interfaces/AgentRunScope";
import { ScopedSvgToolFactory } from "@/Application/Agents/Tools/ScopedSvgToolFactory";
import type { NoSvgToolHandler } from "@/Application/Agents/Types/NoSvgToolHandler";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

function manifest(name: string): NoSvgManifest
{
  return {
    format: { id: "nosvg/document", version: 1 },
    document: { uuid: "frame-x", name, createdAt: "2026-09-06T00:00:00Z", updatedAt: "2026-09-06T00:00:00Z" },
    canvas: {
      viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
      width: 100,
      height: 100,
      preserveAspectRatio: "xMidYMid meet",
      units: "px",
    },
    layers: {},
  };
}

function engine(name: string, artwork = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"></svg>', layers: NoSvgManifest["layers"] = {}): TransactionEngine
{
  return new TransactionEngine({
    manifest: { ...manifest(name), layers },
    artwork,
    preview: null,
    references: {},
  }, {});
}

const SOURCE_ARTWORK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
  + '<defs id="nosvg-defs"><linearGradient id="sky"><stop offset="0" stop-color="#000000"/></linearGradient></defs>'
  + '<g data-nosvg-id="base" id="base"><g data-nosvg-id="owl" id="owl"><rect data-nosvg-id="owl-body" id="owl-body" width="10" height="10" fill="url(#sky)"/></g></g>'
  + "</svg>";

const RENDERER: RendererAccessPort = {
  renderPng: () => Promise.resolve({ bytes: new Uint8Array([1]), width: 8, height: 8, warnings: [] }),
};

const CONTEXT = { contextKey: "scope", isCurrent: () => true };

function packScope(mentioned: readonly string[] = []): AgentRunScope
{
  return { projectId: "project-1", packId: "pack-1", chatId: "chat-1", mentionedFrameIds: mentioned, projectRevision: 1 };
}

async function run(handler: NoSvgToolHandler | undefined, input: Record<string, unknown>)
{
  if (handler === undefined) {
    throw new Error("handler is missing");
  }

  return handler(input, CONTEXT);
}

describe("ScopedSvgToolFactory", () => {
  it("uses one pack-chat mention as the mutation target", async () => {
    const engines = new Map([["frame-b", engine("B")]]);

    const handlers = ScopedSvgToolFactory.create({
      scope: packScope(["frame-b"]),
      packFrameIds: () => new Set(["frame-a", "frame-b"]),
      engineFor: (id) => engines.get(id) ?? null,
      renderer: RENDERER,
    });

    const summary = await run(handlers["get_document_summary"], {});

    expect(summary.ok).toBe(true);
  });

  it("rejects pack-chat mutations without a target instead of editing blindly", async () => {
    const handlers = ScopedSvgToolFactory.create({
      scope: packScope(),
      packFrameIds: () => new Set(["frame-a"]),
      engineFor: () => null,
      renderer: RENDERER,
    });

    const outcome = await run(handlers["delete_layer"], { operationId: "op-1", baseRevision: 1, layerId: "x" });

    expect(outcome.ok).toBe(false);
  });

  it("rejects forged cross-pack frame ids even with same display names", async () => {
    const engines = new Map([["frame-a", engine("A")]]);

    const handlers = ScopedSvgToolFactory.create({
      scope: packScope(),
      packFrameIds: () => new Set(["frame-a"]),
      engineFor: (id) => engines.get(id) ?? null,
      renderer: RENDERER,
    });

    const outcome = await run(handlers["get_document_summary"], { frameId: "frame-other-pack" });

    expect(outcome).toEqual({ ok: false, error: "frame 'frame-other-pack' is not part of the active pack; valid frame ids: frame-a" });
  });

  it("copies a layer into another frame of the pack, carrying the defs it references", async () => {
    const source = engine("A", SOURCE_ARTWORK, { owl: { name: "Owl" }, "owl-body": { name: "Body" } });
    const target = engine("B", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g data-nosvg-id="base" id="base"></g></svg>');
    const engines = new Map([["frame-a", source], ["frame-b", target]]);

    const handlers = ScopedSvgToolFactory.create({
      scope: packScope(["frame-a"]),
      packFrameIds: () => new Set(["frame-a", "frame-b"]),
      engineFor: (id) => engines.get(id) ?? null,
      renderer: RENDERER,
    });

    const outcome = await run(handlers["duplicate_layer"], {
      operationId: "op-cross-1",
      baseRevision: 1,
      layerId: "owl",
      targetFrameId: "frame-b",
    });

    expect(outcome.ok).toBe(true);
    expect(target.artwork).toContain('data-nosvg-id="owl"');
    expect(target.artwork).toContain('<linearGradient id="sky"');
    expect(target.artwork).toContain('fill="url(#sky)"');
    expect(target.manifest.layers["owl"]?.name).toBe("Owl");
    expect(source.artwork).toContain('data-nosvg-id="owl"');
    expect(source.revision).toBe(1);
  });

  it("copies every layer of a frame straight into another frame, or into a new copy of the frame when none is named", async () => {
    const source = engine("A", SOURCE_ARTWORK, { base: { name: "Forest" }, owl: { name: "Owl" }, "owl-body": { name: "Body" } });

    const target = engine("B", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g data-nosvg-id="base" id="base"><g data-nosvg-id="owl" id="owl"/></g></svg>', {
      owl: { name: "Other owl" },
    });

    const engines = new Map([["frame-a", source], ["frame-b", target]]);
    const duplicated: string[] = [];

    const handlers = ScopedSvgToolFactory.create({
      scope: packScope(["frame-a"]),
      packFrameIds: () => new Set(["frame-a", "frame-b"]),
      engineFor: (id) => engines.get(id) ?? null,
      renderer: RENDERER,
      duplicateFrame: (frameId) => {
        duplicated.push(frameId);

        return { frameId: "frame-c", name: "A copy" };
      },
    });

    const copy = await run(handlers["duplicate_layer"], { operationId: "op-scene-1", baseRevision: 1, layerId: "base", targetFrameId: "frame-b" });
    const move = await run(handlers["duplicate_layer"], { operationId: "op-scene-2", baseRevision: 2, layerId: "base", targetFrameId: "frame-b", move: true });

    expect(copy.ok).toBe(true);
    expect(target.manifest.layers["forest"]).toBeUndefined();
    expect(target.artwork).toMatch(/<g data-nosvg-id="base" id="base"><g data-nosvg-id="owl" id="owl"\/>(<defs[^>]*>.*<\/defs>)?<g data-nosvg-id="owl-2"/u);
    expect(target.manifest.layers["owl"]?.name).toBe("Other owl");
    expect(target.manifest.layers["owl-2"]?.name).toBe("Owl");
    expect(target.artwork.match(/data-nosvg-id="base"/g)).toHaveLength(1);
    expect(move.ok).toBe(false);
    expect(source.artwork).toContain('data-nosvg-id="owl"');

    const framed = await run(handlers["duplicate_layer"], { operationId: "op-scene-3", baseRevision: 1, frameId: "frame-a", layerId: "base" });
    await run(handlers["duplicate_layer"], { operationId: "op-scene-3", baseRevision: 1, frameId: "frame-a", layerId: "base" });

    expect(framed).toMatchObject({ ok: true, data: { frameId: "frame-c", sourceFrameId: "frame-a" } });
    expect(duplicated).toEqual(["frame-a"]);
  });

  it("removes the original only after the move landed", async () => {
    const source = engine("A", SOURCE_ARTWORK, { owl: { name: "Owl" } });
    const target = engine("B", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g data-nosvg-id="base" id="base"></g></svg>');
    const engines = new Map([["frame-a", source], ["frame-b", target]]);

    const handlers = ScopedSvgToolFactory.create({
      scope: packScope(["frame-a"]),
      packFrameIds: () => new Set(["frame-a", "frame-b"]),
      engineFor: (id) => engines.get(id) ?? null,
      renderer: RENDERER,
    });

    const outcome = await run(handlers["duplicate_layer"], {
      operationId: "op-cross-2",
      baseRevision: 1,
      layerId: "owl",
      targetFrameId: "frame-b",
      move: true,
    });

    expect(outcome.ok).toBe(true);
    expect(target.artwork).toContain('data-nosvg-id="owl"');
    expect(source.artwork).not.toContain('data-nosvg-id="owl"');
  });

  it("refuses to copy into a frame outside the pack", async () => {
    const source = engine("A", SOURCE_ARTWORK, { owl: { name: "Owl" } });
    const engines = new Map([["frame-a", source]]);

    const handlers = ScopedSvgToolFactory.create({
      scope: packScope(["frame-a"]),
      packFrameIds: () => new Set(["frame-a"]),
      engineFor: (id) => engines.get(id) ?? null,
      renderer: RENDERER,
    });

    const outcome = await run(handlers["duplicate_layer"], {
      operationId: "op-cross-3",
      baseRevision: 1,
      layerId: "owl",
      targetFrameId: "frame-other-pack",
    });

    expect(outcome).toEqual({ ok: false, error: "frame 'frame-other-pack' is not part of the active pack" });
    expect(source.revision).toBe(1);
  });

  it("rejects stale frames that left the pack", async () => {
    const handlers = ScopedSvgToolFactory.create({
      scope: packScope(["frame-gone"]),
      packFrameIds: () => new Set(["frame-a"]),
      engineFor: () => null,
      renderer: RENDERER,
    });

    const outcome = await run(handlers["get_document_summary"], {});

    expect(outcome.ok).toBe(false);
  });
});
