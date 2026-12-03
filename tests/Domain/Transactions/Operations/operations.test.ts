import { describe, expect, it } from "vitest";

import { ALLOWED_ATTRIBUTES } from "@/Domain/Transactions/Operations/Config/AllowedAttributes";
import type { DocumentState } from "@/Domain/Transactions/Operations/Interfaces/DocumentState";
import { OperationApplier } from "@/Domain/Transactions/Operations/Models/OperationApplier";
import { ParameterOperations } from "@/Domain/Transactions/Operations/Models/ParameterOperations";
import { SubtreeIdReconciler } from "@/Domain/Transactions/Operations/Models/SubtreeIdReconciler";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { makeEngine } from "@test/TransactionFixtures";

function engineState(): DocumentState
{
  const engine = makeEngine();

  return {
    revision: engine.revision,
    manifest: engine.manifest,
    artwork: SvgTreeParser.parse(engine.artwork),
    preview: engine.preview,
    references: engine.references,
  };
}

describe("operations — validation", () => {
  it("enforces the allowlisted attribute set", () => {
    expect(ALLOWED_ATTRIBUTES.has("fill")).toBe(true);
    expect(ALLOWED_ATTRIBUTES.has("stroke-width")).toBe(true);
    expect(ALLOWED_ATTRIBUTES.has("d")).toBe(false);
    expect(ALLOWED_ATTRIBUTES.has("onclick")).toBe(false);
    expect(ALLOWED_ATTRIBUTES.has("href")).toBe(false);
  });

  it("rejects malformed operation payloads", () => {
    const cases: DocumentOperation[] = [
      { type: "group", childIds: [], groupId: "g", groupName: "x" },
      { type: "group", childIds: ["a", "a"], groupId: "g", groupName: "x" },
      { type: "group", childIds: ["a"], groupId: "bad id!", groupName: "x" },
      { type: "rename_layer", layerId: "door", name: "" },
      { type: "set_property", targetId: "door", attribute: "href", value: "https://evil" },
      { type: "set_transform", targetId: "door", transform: "   " },
      { type: "set_canvas", canvas: { width: 0 } },
      { type: "set_document_name", name: "" },
      { type: "add_subtree", parentId: "door", index: -1, subtreeXml: "<g>" },
    ];

    for (const op of cases) {
      expect(() => OperationApplier.applyAll(engineState(), [op]), JSON.stringify(op)).toThrow();
    }
  });
});

describe("operations — parameter values", () => {
  it("validates values against their declarative kind", () => {
    const base = { id: "p", name: "P", kind: "color" as const, default: "#000000" };
    expect(() => ParameterOperations.validateValue(base, "#ff0000")).not.toThrow();
    expect(() => ParameterOperations.validateValue(base, "red")).toThrow(/color/);

    const opacity = { id: "o", name: "O", kind: "opacity" as const, default: 1 };
    expect(() => ParameterOperations.validateValue(opacity, 0.5)).not.toThrow();
    expect(() => ParameterOperations.validateValue(opacity, 1.5)).toThrow();

    const choice = {
      id: "e",
      name: "E",
      kind: "enum" as const,
      default: "a",
      constraints: { options: ["a", "b"] },
    };

    expect(() => ParameterOperations.validateValue(choice, "b")).not.toThrow();
    expect(() => ParameterOperations.validateValue(choice, "c")).toThrow(/enum/);
  });
});

describe("operations — application semantics", () => {
  it("add_subtree inserts under a parent and registers a managed layer", () => {
    const engine = makeEngine();

    const result = engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [
        {
          type: "add_subtree",
          parentId: "door",
          index: null,
          subtreeXml: '<circle data-nosvg-id="door-knob" id="door-knob" cx="10" cy="10" r="3" fill="#d4af37"/>',
        },
      ],
    });

    expect(result.affectedIds).toContain("door-knob");
    expect(engine.artwork).toContain('data-nosvg-id="door-knob"');
    expect(engine.manifest.layers["door-knob"]).toBeDefined();
  });

  it("delete_subtree removes the manifest record too", () => {
    const engine = makeEngine();

    engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [{ type: "delete_subtree", targetId: "window-glass" }],
    });

    expect(engine.artwork).not.toContain('data-nosvg-id="window-glass"');
    expect(engine.manifest.layers["window-glass"]).toBeUndefined();
  });

  it("replace_subtree reconciles the manifest when the identity changes", () => {
    const engine = makeEngine();

    engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [
        {
          type: "replace_subtree",
          targetId: "window-glass",
          subtreeXml: '<g data-nosvg-id="glass-2" id="glass-2"><rect width="5" height="5" fill="#a8d8ea"/></g>',
        },
      ],
    });

    expect(engine.manifest.layers["window-glass"]).toBeUndefined();
    expect(engine.manifest.layers["glass-2"]).toBeDefined();
  });

  it("set_visibility toggles the display attribute", () => {
    const engine = makeEngine();

    engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [{ type: "set_visibility", targetId: "windows", visible: false }],
    });

    expect(engine.artwork).toContain('display="none"');
    engine.undo();
    expect(engine.artwork).not.toContain('display="none"');
  });

  it("set_export enforces Rust parity: opaque background requires a hex color", () => {
    const engine = makeEngine();

    expect(() =>
      engine.submit({
        source: "human",
        baseRevision: 1,
        operations: [{ type: "set_export", export: { background: { transparent: false } } }],
      })
    ).toThrow(/background color/);

    expect(engine.manifest.export).toBeUndefined();

    expect(() =>
      engine.submit({
        source: "human",
        baseRevision: 1,
        operations: [
          { type: "set_export", export: { background: { transparent: false, color: "red" } } },
        ],
      })
    ).toThrow(/background color/);

    engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [
        {
          type: "set_export",
          export: { scale: 2, background: { transparent: false, color: "#FFFFFF" } },
        },
      ],
    });

    expect(engine.manifest.export?.background).toEqual({
      transparent: false,
      color: "#FFFFFF",
    });

    engine.submit({
      source: "human",
      baseRevision: 2,
      operations: [{ type: "set_export", export: { scale: 4 } }],
    });

    expect(engine.manifest.export?.scale).toBe(4);

    expect(engine.manifest.export?.background).toEqual({
      transparent: false,
      color: "#FFFFFF",
    });

    engine.submit({
      source: "human",
      baseRevision: 3,
      operations: [{ type: "set_export", export: { background: { transparent: true } } }],
    });

    expect(engine.manifest.export?.background.transparent).toBe(true);
  });

  it("set_canvas merges into the manifest canvas", () => {
    const engine = makeEngine();

    engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [{ type: "set_canvas", canvas: { width: 320, height: 240 } }],
    });

    expect(engine.manifest.canvas.width).toBe(320);
    expect(engine.manifest.canvas.height).toBe(240);
    expect(engine.manifest.canvas.units).toBe("px");
  });

  it("system_replace swaps the whole document state", () => {
    const engine = makeEngine();
    const replacementArtwork = engine.artwork.replace('fill="#e8dcc8"', 'fill="#ffffff"');

    engine.submit({
      source: "system",
      baseRevision: 1,
      operations: [
        {
          type: "system_replace",
          manifest: {
            ...engine.manifest,
            document: { ...engine.manifest.document, name: "Imported" },
          },
          artwork: replacementArtwork,
          preview: null,
          references: { "photo.bin": new Uint8Array([1, 2, 3]) },
        },
      ],
    });

    expect(engine.manifest.document.name).toBe("Imported");
    expect(engine.artwork).toContain('fill="#ffffff"');
    expect(engine.references["photo.bin"]).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("system_replace normalizes a layerless replacement into Base", () => {
    const engine = makeEngine();
    const manifest = { ...engine.manifest, layers: {} };

    engine.submit({
      source: "system",
      baseRevision: 1,
      operations: [
        {
          type: "system_replace",
          manifest,
          artwork: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"></svg>',
          preview: null,
          references: {},
        },
      ],
    });

    expect(engine.manifest.layers).toEqual({ base: { name: "House" } });
    expect(engine.artwork).toContain('data-nosvg-id="base"');
  });

  it("nested operations on fresh layers compose", () => {
    const engine = makeEngine();

    engine.submit({
      source: "ai",
      baseRevision: 1,
      operations: [
        {
          type: "add_subtree",
          parentId: "wall",
          index: null,
          subtreeXml: '<g data-nosvg-id="roof" id="roof"><polygon data-nosvg-id="roof-top" id="roof-top" points="0,0 10,0 5,5"/></g>',
        },
        { type: "set_property", targetId: "roof-top", attribute: "fill", value: "#333333" },
        { type: "set_locked", layerId: "roof", locked: true },
        { type: "rename_layer", layerId: "roof", name: "Roof" },
      ],
    });

    expect(engine.manifest.layers["roof"]?.name).toBe("Roof");
    expect(engine.manifest.layers["roof"]?.locked).toBe(true);
    expect(engine.artwork).toContain('fill="#333333"');
    expect(engine.artwork).toContain('data-nosvg-id="roof"');
  });

  it("keeps the Base root layer name and the document name in sync", () => {
    const engine = makeEngine();

    engine.submit({
      source: "human",
      baseRevision: engine.revision,
      operations: [{ type: "set_document_name", name: "Home" }],
    });

    expect(engine.manifest.layers["base"]?.name).toBe("Home");
    expect(engine.manifest.document.name).toBe("Home");

    engine.submit({
      source: "human",
      baseRevision: engine.revision,
      operations: [{ type: "rename_layer", layerId: "base", name: "House" }],
    });

    expect(engine.manifest.layers["base"]?.name).toBe("House");
    expect(engine.manifest.document.name).toBe("House");
  });
});

describe("SubtreeIdReconciler", () => {
  const CLEAN_ARTWORK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
    + '<g data-nosvg-id="house-body" id="house-body"><rect id="wall" width="100" height="100" fill="#f5e6d3"/></g>'
    + '<g data-nosvg-id="roof" id="roof"><polygon id="roof-shape" points="0,0 100,0 50,50"/></g>'
    + '<g data-nosvg-id="base" id="base"/></svg>';

  const cleanTree = () => SvgTreeParser.parse(CLEAN_ARTWORK);

  function idOccurrences(xml: string): Record<string, number>
  {
    const counts: Record<string, number> = {};

    for (const match of xml.matchAll(/(?<![\w-])id="([^"]+)"/g)) {
      const key = match[1];

      if (key === undefined) {
        continue;
      }

      counts[key] = (counts[key] ?? 0) + 1;
    }

    return counts;
  }

  function forceRootManagedId(node: SvgElement, id: string): SvgElement
  {
    const attrs: [string, string][] = node.attrs.map(([name, value]) => name === "data-nosvg-id" || name === "id" ? [name, id] : [name, value]);

    if (!attrs.some(([name]) => name === "data-nosvg-id")) {
      attrs.push(["data-nosvg-id", id]);
    }

    if (!attrs.some(([name]) => name === "id")) {
      attrs.push(["id", id]);
    }

    return { ...node, attrs };
  }

  it("renames a descendant that reuses the layer root's minted id", () => {
    const fragment = '<g fill="#7A3F1E"><rect id="door" x="1" y="1" width="2" height="2" fill="#7A3F1E"/><circle id="door-knob" cx="2" cy="2" r="1" fill="#F0C419"/></g>';
    const root = forceRootManagedId(SvgTreeParser.parseFragment(fragment) as unknown as SvgElement, "door");
    const reconciled = SubtreeIdReconciler.reconcile(cleanTree(), root);
    const xml = SvgSerializer.toXml(reconciled);
    const counts = idOccurrences(xml);
    expect(Object.values(counts).some((n) => n > 1)).toBe(false);
    expect(xml).toContain('data-nosvg-id="door"');
    expect(counts["door"] ?? 0).toBe(1);
    expect(xml).toContain('id="door-2"');
  });

  it("renames two descendants that share an id", () => {
    const fragment = '<g id="door" data-nosvg-id="door"><rect id="panel" x="1" y="1" width="2" height="2" fill="#7A3F1E"/><rect id="panel" x="3" y="3" width="2" height="2" fill="#4A2512"/></g>';
    const root = SvgTreeParser.parseFragment(fragment) as unknown as SvgElement;
    const reconciled = SubtreeIdReconciler.reconcile(cleanTree(), root);
    const counts = idOccurrences(SvgSerializer.toXml(reconciled));
    expect(Object.values(counts).some((n) => n > 1)).toBe(false);
  });

  it("does not touch a subtree that has no id collisions", () => {
    const fragment = '<g id="roof" data-nosvg-id="roof"><polygon id="roof-top" points="0,0 10,0 5,5"/></g>';
    const root = SvgTreeParser.parseFragment(fragment) as unknown as SvgElement;
    const original = JSON.stringify(root);
    const reconciled = SubtreeIdReconciler.reconcile(cleanTree(), root);
    expect(JSON.stringify(reconciled)).toBe(original);
  });
});

describe("set_text", () => {
  function textState(markup: string): DocumentState
  {
    return { ...engineState(), artwork: SvgTreeParser.parse(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g data-nosvg-id="base" id="base">${markup}</g></svg>`) };
  }

  it("replaces a text element's content", () => {
    const next = OperationApplier.apply(textState('<text id="label" x="0" y="10">Old</text>'), { type: "set_text", targetId: "label", text: "New" });

    expect(SvgSerializer.serialize(next.artwork)).toContain(">New<");
  });

  it("collapses tspan children into the new content", () => {
    const next = OperationApplier.apply(textState('<text id="label" x="0" y="10">a<tspan>b</tspan></text>'), { type: "set_text", targetId: "label", text: "New" });
    const svg = SvgSerializer.serialize(next.artwork);

    expect(svg).toContain(">New<");
    expect(svg).not.toContain("tspan");
  });

  it("refuses a target that is not a text element", () => {
    expect(() => OperationApplier.apply(textState('<rect id="box" width="1" height="1"/>'), { type: "set_text", targetId: "box", text: "New" })).toThrow(/not a text element/);
  });

  it("refuses a missing target", () => {
    expect(() => OperationApplier.apply(textState('<text id="label" x="0" y="10">Old</text>'), { type: "set_text", targetId: "ghost", text: "New" })).toThrow(/not found/);
  });
});
