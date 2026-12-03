import { describe, expect, it } from "vitest";

import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import { LayerLockedError } from "@/Domain/Layers/Models/LayerLockedError";
import { LayerService } from "@/Domain/Layers/Models/LayerService";
import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import { FIXTURE_ARTWORK, fixtureManifest } from "@test/TransactionFixtures";

function makeEngine(): TransactionEngine
{
  return new TransactionEngine({
    manifest: fixtureManifest(),
    artwork: FIXTURE_ARTWORK,
    preview: null,
    references: {},
  });
}

function makeService()
{
  const engine = makeEngine();
  const layers = new LayerService(engine);

  return { engine, layers };
}

function makeBlankService()
{
  const source = makeEngine();

  const engine = new TransactionEngine({
    manifest: { ...source.manifest, layers: {} },
    artwork: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"></svg>',
    preview: null,
    references: {},
  });

  return { engine, layers: new LayerService(engine) };
}

function ids(nodes: readonly { id: string }[]): string[]
{
  return nodes.map((node) => node.id);
}

function nodeOf(layers: LayerService, id: string): SemanticNode | null
{
  return layers.project().byId.get(id) ?? null;
}

describe("layer projection — deterministic semantic tree", () => {
  it("projects the initial fixture without primitive rows", () => {
    const { layers } = makeService();
    const tree = layers.project();
    expect(ids(tree.roots)).toEqual(["base"]);
    expect(ids(tree.byId.get("base")!.children)).toEqual(["wall"]);
    const wall = tree.byId.get("wall")!;
    expect(wall.parentId).toBe("base");
    expect(ids(wall.children)).toEqual(["wall-body", "door", "windows"]);
    expect(ids(wall.children[1]!.children)).toEqual(["door-panel"]);
    expect(ids(wall.children[2]!.children)).toEqual(["window-glass"]);
    expect(wall.summary.managedChildCount).toBe(3);
    expect(wall.summary.primitiveCount).toBe(0);
    expect(wall.summary.parameterCount).toBe(0);
    expect(wall.name).toBe("Wall");
  });

  it("projection is consistent after every structural operation", () => {
    const { engine, layers } = makeService();
    layers.renameLayer("door", "Front door");
    layers.setVisibility("windows", false);
    layers.groupLayers(["door", "windows"], { groupId: "wall-group", groupName: "Wall group" });

    const tree = layers.project();
    const wall = tree.byId.get("wall")!;
    const group = tree.byId.get("wall-group")!;
    expect(ids(group.children)).toEqual(["door", "windows"]);
    expect(ids(wall.children)).toEqual(["wall-body", "wall-group"]);
    expect(group.name).toBe("Wall group");
    expect(group.visible).toBe(true);
    expect(tree.byId.get("windows")!.visible).toBe(false);
    expect(tree.byId.get("door")!.name).toBe("Front door");

    const reopened = new TransactionEngine({
      manifest: engine.manifest,
      artwork: engine.artwork,
      preview: null,
      references: {},
    });

    const reopenedTree = SemanticTreeProjector.project(reopened.treeState());
    expect(ids(reopenedTree.roots)).toEqual(ids(tree.roots));

    expect(reopenedTree.byId.get("wall-group")!.children.map((n) => n.id)).toEqual([
      "door",
      "windows",
    ]);
  });

  it("an unmanaged primitive between managed nodes does not appear as a row", () => {
    const { engine, layers } = makeService();

    engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [
        {
          type: "add_subtree",
          parentId: "wall",
          index: null,
          subtreeXml: '<line x1="0" y1="0" x2="10" y2="10" stroke="#000"/>',
        },
      ],
    });

    const wall = nodeOf(layers, "wall")!;
    expect(wall.children.map((n) => n.id)).toEqual(["wall-body", "door", "windows"]);
    expect(wall.summary.primitiveCount).toBe(1);
  });

  it("projects managed descendants inside non-managed wrappers", () => {
    const engine = new TransactionEngine({
      manifest: fixtureManifest(),
      artwork: `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <g data-nosvg-id="wall" id="wall">
    <g id="primitive-wrapper">
      <rect width="1" height="1"/>
      <g data-nosvg-id="wrapped-layer" id="wrapped-layer"><rect width="1" height="1"/></g>
    </g>
  </g>
</svg>`,
      preview: null,
      references: {},
    });

    const tree = SemanticTreeProjector.project(engine.treeState());
    const wall = tree.byId.get("wall")!;
    const wrappedLayer = tree.byId.get("wrapped-layer")!;

    expect(ids(wall.children)).toEqual(["wrapped-layer"]);
    expect(wrappedLayer.parentId).toBe("wall");
    expect(wrappedLayer.metadataMissing).toBe(true);
  });
});

describe("layer service — AI submission semantics (P-6)", () => {
  it("threads source and idempotency through to the engine", () => {
    const { engine, layers } = makeService();

    const first = layers.renameLayer("door", "Front", {
      source: "ai",
      idempotencyId: "tool-1",
    });

    expect(first.source).toBe("ai");
    expect(first.deduplicated).toBe(false);

    const second = layers.renameLayer("door", "Front", {
      source: "ai",
      idempotencyId: "tool-1",
    });

    expect(second.deduplicated).toBe(true);
    expect(engine.revision).toBe(2);
  });
});

describe("layer operations — structure safety", () => {
  it("keeps Base semantic, editable and permanent while allowing rename", () => {
    const { engine, layers } = makeBlankService();

    expect(layers.project().roots.map((node) => node.id)).toEqual([BASE_LAYER_ID]);
    expect(nodeOf(layers, BASE_LAYER_ID)?.name).toBe("House");

    layers.renameLayer(BASE_LAYER_ID, "Artwork");
    expect(nodeOf(layers, BASE_LAYER_ID)?.name).toBe("Artwork");
    expect(() => layers.setLocked(BASE_LAYER_ID, true)).toThrow(/editable/);
    expect(() => layers.deleteLayers([BASE_LAYER_ID])).toThrow(/permanent/);
    expect(engine.revision).toBe(2);
    expect(nodeOf(layers, BASE_LAYER_ID)).not.toBeNull();
  });

  it("moves semantic rows atomically and preserves the requested order", () => {
    const { engine, layers } = makeService();

    layers.reparentLayers(["door", "windows"], null, 0);

    expect(layers.project().roots.map((node) => node.id)).toEqual(["door", "windows", "base"]);
    expect(engine.revision).toBe(2);
  });

  it("keeps document order when selection order differs from visual order", () => {
    const { layers } = makeService();

    layers.reparentLayers(["windows", "door"], null, 0);

    expect(layers.project().roots.map((node) => node.id)).toEqual(["door", "windows", "base"]);
  });

  it("moves several siblings to the requested slot without misordering them", () => {
    const { layers } = makeService();

    layers.reparentLayers(["windows", "door"], "wall", 0);

    expect(layers
      .project()
      .byId.get("wall")!
      .children.map((node) => node.id)).toEqual(["door", "windows", "wall-body"]);
  });

  it("rejects cycles and parent-descendant drag selections before commit", () => {
    const { engine, layers } = makeService();

    expect(() => layers.reparentLayers(["wall"], "door", 0)).toThrow(/itself|descendant/);
    expect(() => layers.reparentLayers(["door", "door-panel"], null, 0)).toThrow(/parent and descendant/);
    expect(engine.revision).toBe(1);
  });

  it("rejects operations on nonexistent layers", () => {
    const { engine, layers } = makeService();
    expect(() => layers.deleteLayers(["ghost"])).toThrow(/no deletable layers/);
    expect(() => layers.renameLayer("ghost", "X")).toThrow(/does not exist/);
    expect(engine.revision).toBe(1);
  });

  it("rejects duplicate ids on create", () => {
    const { engine, layers } = makeService();
    expect(() => layers.createLayer({ name: "Door again", id: "door" })).toThrow(/already exists/);
    expect(engine.revision).toBe(1);
  });

  it("rejects malformed ids on create", () => {
    const { engine, layers } = makeService();
    expect(() => layers.createLayer({ name: "Bad", id: "bad id!" })).toThrow(/valid managed id/);
    expect(engine.revision).toBe(1);
  });

  it("deleting past a locked descendant is blocked, and Base stays permanent even with the lock bypassed", () => {
    const { engine, layers } = makeService();
    layers.setLocked("door-panel", true);
    expect(() => layers.deleteLayers(["wall"])).toThrow(LayerLockedError);
    expect(engine.revision).toBe(2);
    expect(() => layers.deleteLayers([BASE_LAYER_ID], { bypassLock: true })).toThrow(/permanent/);
    expect(nodeOf(layers, BASE_LAYER_ID)).not.toBeNull();
    expect(engine.revision).toBe(2);
  });

  it("moving a parent with a locked descendant is blocked", () => {
    const { engine, layers } = makeService();
    layers.setLocked("door-panel", true);
    const revision = engine.revision;
    expect(() => layers.reparentLayers(["door"], null, 0)).toThrow(LayerLockedError);
    expect(() => layers.reparentLayers(["wall"], null, 0)).toThrow(LayerLockedError);
    expect(() => layers.reparentLayers(["door"], "wall", 0)).toThrow(LayerLockedError);
    expect(engine.revision).toBe(revision);
    layers.reparentLayers(["door"], null, 0, { bypassLock: true });
    expect(layers.project().roots.map((node) => node.id)[0]).toBe("door");
  });

  it("grouping past a locked descendant is blocked", () => {
    const { engine, layers } = makeService();
    layers.setLocked("door-panel", true);
    expect(() => layers.groupLayers(["door", "windows"], {})).toThrow(LayerLockedError);
    expect(engine.revision).toBe(2);
    layers.groupLayers(["door", "windows"], {}, { bypassLock: true });
    expect(layers.project().byId.has("group")).toBe(true);
  });

  it("duplicateLayers commits atomically in one Undo step", () => {
    const { engine, layers } = makeService();
    const before = engine.revision;
    layers.duplicateLayers(["door", "windows"]);
    expect(engine.revision).toBe(before + 1);
    expect(nodeOf(layers, "door-copy")).not.toBeNull();
    expect(nodeOf(layers, "windows-copy")).not.toBeNull();
    engine.undo();
    expect(nodeOf(layers, "door-copy")).toBeNull();
    expect(nodeOf(layers, "windows-copy")).toBeNull();
  });

  it("duplicateLayers normalizes parent+descendant selections", () => {
    const { layers } = makeService();
    layers.duplicateLayers(["wall", "door"]);
    expect(nodeOf(layers, "wall-copy")).not.toBeNull();
    expect(nodeOf(layers, "door-copy")).toBeNull();
  });
});

describe("layer identity — duplicate", () => {
  it("duplicates with unique managed ids and keeps the copy's internal refs on its own defs", () => {
    const { engine, layers } = makeService();

    engine.submit({
      source: "human",
      baseRevision: engine.revision,
      operations: [{
        type: "replace_subtree",
        targetId: "windows",
        subtreeXml: '<g data-nosvg-id="windows" id="windows"><defs><linearGradient id="wg"/></defs><rect data-nosvg-id="window-glass" id="window-glass" width="1" height="1" fill="url(#wg)"/></g>',
      }],
    });

    const dup = layers.duplicateLayers(["windows"]);
    expect(dup.affectedIds).toContain("windows-copy");

    const copy = nodeOf(layers, "windows-copy");
    expect(copy?.summary.name).toBe("Copy of Windows");
    expect(copy?.children[0]?.id).not.toBe("window-glass");
    expect(engine.artwork).toContain('id="wg-2"');
    expect(engine.artwork).toContain('fill="url(#wg-2)"');
    expect(engine.artwork).toContain('id="window-glass-2"');
  });

  it("duplication carries parameters with rebased bindings", () => {
    const { engine } = makeService();

    const manifest = {
      ...engine.manifest,
      layers: {
        ...engine.manifest.layers,
        door: {
          ...engine.manifest.layers["door"]!,
          params: [
            {
              id: "door-color",
              name: "color",
              kind: "color" as const,
              default: "#6b4a2b",
              bindings: [{ kind: "attribute" as const, element: "door-panel", attribute: "fill" }],
            },
          ],
        },
      },
    };

    const rebound = new TransactionEngine({
      manifest,
      artwork: FIXTURE_ARTWORK,
      preview: null,
      references: {},
    });

    const reboundLayers = new LayerService(rebound);
    reboundLayers.duplicateLayers(["door"]);
    const copy = nodeOf(reboundLayers, "door-copy")!;
    expect(copy).not.toBeNull();
    const params = rebound.manifest.layers["door-copy"]?.params ?? [];
    expect(params).toHaveLength(1);
    expect(params[0]!.default).toBe("#6b4a2b");
    expect(params[0]!.bindings?.[0]?.element).toBe("door-panel-2");
  });

  it("duplication remaps managed-only descendant ids", () => {
    const art =
      `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g data-nosvg-id="solo" id="solo"><rect data-nosvg-id="bare" width="2" height="2"/></g></svg>`;

    const engine = new TransactionEngine({
      manifest: fixtureManifest(),
      artwork: art,
      preview: null,
      references: {},
    });

    const layers = new LayerService(engine);
    layers.duplicateLayers(["solo"]);
    const copy = nodeOf(layers, "solo-copy")!;
    expect(copy).not.toBeNull();
    expect(copy.children.map((child) => child.id)).toEqual(["bare-2"]);
    expect(engine.manifest.layers["bare-2"]).toBeDefined();
  });

  it("visibility hidden and collapse project as hidden", () => {
    const art =
      `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g data-nosvg-id="a" id="a" visibility="hidden"><rect width="1" height="1"/></g><g data-nosvg-id="b" id="b" visibility="collapse"><rect width="1" height="1"/></g><g data-nosvg-id="c" id="c"><rect width="1" height="1"/></g></svg>`;

    const engine = new TransactionEngine({
      manifest: fixtureManifest(),
      artwork: art,
      preview: null,
      references: {},
    });

    const layers = new LayerService(engine);
    expect(nodeOf(layers, "a")!.visible).toBe(false);
    expect(nodeOf(layers, "b")!.visible).toBe(false);
    expect(nodeOf(layers, "c")!.visible).toBe(true);
  });

  it("duplication truncates overlong generated names to the rename limit", () => {
    const { engine, layers } = makeService();
    layers.renameLayer("door", "x".repeat(256));
    const dup = layers.duplicateLayers(["door"]);
    expect(dup.affectedIds).toContain("door-copy");
    const name = nodeOf(layers, "door-copy")!.name;
    expect(Array.from(name).length).toBeLessThanOrEqual(256);
    expect(engine.manifest.layers["door-copy"]).toBeDefined();
  });
});

describe("group/ungroup ordering", () => {
  it("grouping preserves the visual order of the selected roots", () => {
    const { layers } = makeService();
    layers.groupLayers(["door", "windows"], { groupId: "mid", groupName: "Mid" });
    const wall = nodeOf(layers, "wall")!;
    expect(ids(wall.children)).toEqual(["wall-body", "mid"]);
    expect(ids(nodeOf(layers, "mid")!.children)).toEqual(["door", "windows"]);
  });

  it("ungrouping moves managed children back to the old parent at a deterministic position", () => {
    const { layers } = makeService();
    layers.groupLayers(["door", "windows"], { groupId: "mid", groupName: "Mid" });
    layers.ungroupLayer("mid");
    const wall = nodeOf(layers, "wall")!;
    expect(ids(wall.children)).toEqual(["wall-body", "door", "windows"]);
    expect(nodeOf(layers, "mid")).toBeNull();
    expect(nodeOf(layers, "door")!.name).toBe("Door");
  });

  it("ungrouping keeps non-managed primitives with the group's content", () => {
    const { layers } = makeService();
    layers.groupLayers(["door"], { groupId: "g1", groupName: "G1" });
    layers.ungroupLayer("g1");
    const wall = nodeOf(layers, "wall")!;
    expect(ids(wall.children)).toContain("door");
  });
});

describe("multi-selection normalization", () => {
  it("a parent+descendant selection applies the structural op once", () => {
    const { layers } = makeService();
    layers.groupLayers(["door", "door-panel", "windows"], { groupId: "sel", groupName: "Sel" });
    const group = nodeOf(layers, "sel")!;
    expect(ids(group.children)).toEqual(["door", "windows"]);
    expect(ids(nodeOf(layers, "door")!.children)).toEqual(["door-panel"]);
  });

  it("delete with a parent+descendant selection deletes the ancestor only", () => {
    const { engine, layers } = makeService();
    const before = engine.revision;
    layers.deleteLayers(["door", "door-panel"]);
    expect(engine.revision).toBe(before + 1);
    expect(nodeOf(layers, "door")).toBeNull();
    expect(nodeOf(layers, "door-panel")).toBeNull();
    expect(engine.manifest.layers["door"]).toBeUndefined();
  });
});

describe("visibility and lock rules", () => {
  it("visibility lives in SVG state (preview == export)", () => {
    const { engine, layers } = makeService();
    layers.setVisibility("windows", false);
    expect(engine.artwork).toContain('display="none"');
    expect(nodeOf(layers, "windows")!.visible).toBe(false);
    expect(nodeOf(layers, "window-glass")!.visible).toBe(false);
    layers.setVisibility("windows", true);
    expect(nodeOf(layers, "window-glass")!.visible).toBe(true);
  });

  it("lock blocks destructive operations for humans and by default for AI", () => {
    const { engine, layers } = makeService();
    layers.setLocked("door", true);
    expect(() => layers.deleteLayers(["door"])).toThrow(LayerLockedError);
    expect(() => layers.duplicateLayers(["door"])).toThrow(LayerLockedError);
    expect(() => layers.reparentLayers(["door"], "windows", 0)).toThrow(LayerLockedError);
    expect(() => layers.deleteLayers(["door"], { source: "ai" })).toThrow(LayerLockedError);
    expect(engine.revision).toBe(2);
  });

  it("lock does not block metadata/view operations", () => {
    const { layers } = makeService();
    layers.setLocked("door", true);
    expect(() => layers.renameLayer("door", "Still editable")).not.toThrow();
    expect(() => layers.setVisibility("door", false)).not.toThrow();
    expect(nodeOf(layers, "door")?.name).toBe("Still editable");
  });

  it("an explicit lock override exists but is opt-in", () => {
    const { engine, layers } = makeService();
    layers.setLocked("door", true);
    layers.deleteLayers(["door"], { bypassLock: true });
    expect(engine.revision).toBe(3);
    expect(nodeOf(layers, "door")).toBeNull();
  });

  it("ungrouping a group with a locked child is blocked", () => {
    const { layers } = makeService();
    layers.groupLayers(["door", "windows"], { groupId: "g2", groupName: "G2" });
    layers.setLocked("door", true);
    expect(() => layers.ungroupLayer("g2")).toThrow(LayerLockedError);
  });
});

describe("orphan reconciliation", () => {
  it("a managed element without a manifest record projects with metadataMissing", () => {
    const engine = makeEngine();

    const manifest = {
      ...engine.manifest,
      layers: Object.fromEntries(Object.entries(engine.manifest.layers).filter(([id]) => id !== "door")),
    };

    const orphanEngine = new TransactionEngine({
      manifest,
      artwork: FIXTURE_ARTWORK,
      preview: null,
      references: {},
    });

    const layers = new LayerService(orphanEngine);
    const door = nodeOf(layers, "door")!;
    expect(door.metadataMissing).toBe(true);
    expect(door.name).toBe("door");
  });

  it("the first mutation adopts the orphan (record created, flag clears)", () => {
    const engine = makeEngine();

    const manifest = {
      ...engine.manifest,
      layers: Object.fromEntries(Object.entries(engine.manifest.layers).filter(([id]) => id !== "door")),
    };

    const orphanEngine = new TransactionEngine({
      manifest,
      artwork: FIXTURE_ARTWORK,
      preview: null,
      references: {},
    });

    const layers = new LayerService(orphanEngine);
    layers.renameLayer("door", "Adopted door");
    expect(orphanEngine.manifest.layers["door"]?.name).toBe("Adopted door");
    expect(nodeOf(layers, "door")!.metadataMissing).toBe(false);
  });
});
