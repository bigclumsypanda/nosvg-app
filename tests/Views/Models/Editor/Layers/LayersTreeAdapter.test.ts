import { describe, expect, it } from "vitest";

import { LayerService } from "@/Domain/Layers/Models/LayerService";
import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import { LayersTreeAdapter } from "@/Views/Models/Editor/Layers/LayersTreeAdapter";
import { makeEngine } from "@test/TransactionFixtures";

describe("layers tree adapter", () => {
  it("projects semantic nodes without primitive rows and filters names/tags", () => {
    const tree = SemanticTreeProjector.project(makeEngine().treeState());
    const items = LayersTreeAdapter.project(tree);

    expect(items).toHaveLength(1);
    const base = items[0]!;
    expect(base.id).toBe("base");
    const wall = base.children?.[0];
    expect(wall?.id).toBe("wall");
    expect(wall?.children?.map((item) => item.name)).toEqual(["Windows", "Door", "Wall body"]);
    expect(LayersTreeAdapter.countFilterMatches(items, "structure")).toBe(1);
    expect(LayersTreeAdapter.countFilterMatches(items, "not present")).toBe(0);
    expect(LayersTreeAdapter.normalizeSelection(tree, ["wall", "door-panel"])).toEqual(["wall"]);
  });

  it("converts front-first display drop indices to document indices", () => {
    const tree = SemanticTreeProjector.project(makeEngine().treeState());
    expect(LayersTreeAdapter.displayDropIndexToDocumentIndex(tree, "wall", 0)).toBe(3);
    expect(LayersTreeAdapter.displayDropIndexToDocumentIndex(tree, "wall", 1)).toBe(2);
    expect(LayersTreeAdapter.displayDropIndexToDocumentIndex(tree, "wall", 3)).toBe(0);
    expect(LayersTreeAdapter.displayDropIndexToDocumentIndex(tree, "wall", 99)).toBe(0);
    expect(LayersTreeAdapter.displayDropIndexToDocumentIndex(tree, "wall", -5)).toBe(3);
    expect(LayersTreeAdapter.displayDropIndexToDocumentIndex(tree, null, 0)).toBe(1);
    expect(LayersTreeAdapter.displayDropIndexToDocumentIndex(tree, null, 1)).toBe(0);
  });

  it("brings a dropped row to the front when dropped on the top row", () => {
    const engine = makeEngine();
    const layers = new LayerService(engine);
    const documentIndex = LayersTreeAdapter.displayDropIndexToDocumentIndex(SemanticTreeProjector.project(engine.treeState()), "wall", 0);

    layers.reparentLayers(["wall-body"], "wall", documentIndex);

    expect(layers
      .project()
      .byId.get("wall")!
      .children.map((node) => node.id)).toEqual(["door", "windows", "wall-body"]);
  });

  it("rejects locked, cyclic, and parent-descendant drops without mutation", () => {
    const engine = makeEngine();
    const layers = SemanticTreeProjector.project(engine.treeState());

    const locked = SemanticTreeProjector.project({
      ...engine.treeState(),
      manifest: {
        ...engine.manifest,
        layers: { ...engine.manifest.layers, door: { name: "Door", locked: true } },
      },
    });

    expect(LayersTreeAdapter.canDrop(layers, ["wall"], "door").reason).toBe("cycle");
    expect(LayersTreeAdapter.canDrop(layers, ["door", "door-panel"], null).reason).toBe("parent-descendant-selection");
    expect(LayersTreeAdapter.canDrop(locked, ["door"], null).reason).toBe("locked-source");
    expect(engine.revision).toBe(1);
  });

  it("rejects moving a parent with a locked descendant", () => {
    const engine = makeEngine();

    const tree = SemanticTreeProjector.project({
      ...engine.treeState(),
      manifest: {
        ...engine.manifest,
        layers: { ...engine.manifest.layers, "door-panel": { name: "Door panel", locked: true } },
      },
    });

    expect(LayersTreeAdapter.canDrop(tree, ["door"], null).reason).toBe("locked-source");
    expect(LayersTreeAdapter.canDrop(tree, ["wall"], null).reason).toBe("locked-source");
    expect(LayersTreeAdapter.canDrop(tree, ["windows"], null).allowed).toBe(true);
  });

  it("resolves parents/ancestors/siblings through stable parentId links", () => {
    const tree = SemanticTreeProjector.project(makeEngine().treeState());
    expect(LayersTreeAdapter.findParent(tree, "door-panel")?.id).toBe("door");
    expect(LayersTreeAdapter.findParent(tree, "wall")?.id).toBe("base");
    expect(LayersTreeAdapter.findAncestors(tree, "door-panel")).toEqual(["base", "wall", "door"]);
    expect(LayersTreeAdapter.findAncestors(tree, "wall")).toEqual(["base"]);

    expect(LayersTreeAdapter.findSiblings(tree, "door").map((node) => node.id)).toEqual([
      "wall-body",
      "door",
      "windows",
    ]);

    expect(LayersTreeAdapter.findSiblings(tree, "wall").map((node) => node.id)).toEqual(["wall"]);
  });

  it("compares expanded sets without order sensitivity", () => {
    expect(LayersTreeAdapter.sameIds(["a", "b"], ["b", "a"])).toBe(true);
    expect(LayersTreeAdapter.sameIds(["a"], ["a", "b"])).toBe(false);
    expect(LayersTreeAdapter.sameIds([], [])).toBe(true);
  });
});
