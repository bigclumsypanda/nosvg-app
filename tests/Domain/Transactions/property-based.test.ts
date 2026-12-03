import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";
import { LayerService } from "@/Domain/Layers/Models/LayerService";
import { ReparentValidator } from "@/Domain/Layers/Models/ReparentValidator";
import { StaleRevisionError } from "@/Domain/Transactions/Engine/Models/StaleRevisionError";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { PROPERTY_TEST_OPTIONS } from "@test/property-testing";
import { makeEngine } from "@test/TransactionFixtures";

const LAYER_IDS = ["wall", "wall-body", "door", "door-panel", "windows", "window-glass"] as const;

const colorArbitrary = fc
  .tuple(fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 }))
  .map(([red, green, blue]) => `#${hexByte(red)}${hexByte(green)}${hexByte(blue)}`);

const supportedOperationArbitrary: fc.Arbitrary<DocumentOperation> = fc.oneof(
  colorArbitrary.map((value) => ({
    type: "set_property" as const,
    targetId: "door-panel",
    attribute: "fill",
    value,
  })),
  fc.integer({ min: 0, max: 100 }).map((value) => ({
    type: "set_property" as const,
    targetId: "door-panel",
    attribute: "opacity",
    value: `${value / 100}`,
  })),
  fc.integer({ min: -100, max: 100 }).map((value) => ({
    type: "set_transform" as const,
    targetId: "door",
    transform: `translate(${value}, ${value})`,
  })),
  fc.integer({ min: 0, max: 1000 }).map((value) => ({
    type: "rename_layer" as const,
    layerId: "door",
    name: `Door ${value}`,
  })),
  fc.array(fc.integer({ min: 0, max: 100 }), { maxLength: 4 }).map((values) => ({
    type: "set_layer_metadata" as const,
    layerId: "door",
    description: `Generated description ${values.join("-")}`,
    tags: values.map((value) => `tag-${value}`),
  })),
  fc.boolean().map((visible) => ({
    type: "set_visibility" as const,
    targetId: "windows",
    visible,
  })),
  fc.boolean().map((locked) => ({
    type: "set_locked" as const,
    layerId: "door",
    locked,
  })),
  fc.integer({ min: 1, max: 1000 }).map((width) => ({
    type: "set_canvas" as const,
    canvas: { width },
  })),
  fc.integer({ min: 1, max: 8 }).map((scale) => ({
    type: "set_export" as const,
    export: { scale, background: { transparent: true } },
  })),
  colorArbitrary.map((color) => ({
    type: "set_export" as const,
    export: { background: { transparent: false, color } },
  })),
  fc.integer({ min: 0, max: 20 }).map((value) => ({
    type: "set_parameter" as const,
    layerId: "door",
    parameterId: "door-opacity",
    value: value / 20,
  })),
  colorArbitrary.map((value) => ({
    type: "set_parameter" as const,
    layerId: "door",
    parameterId: "door-color",
    value,
  })),
  fc.integer({ min: 0, max: 1000 }).map((value) => ({
    type: "set_document_name" as const,
    name: `Generated document ${value}`,
  })),
);

const structuralOperationArbitrary: fc.Arbitrary<DocumentOperation> = fc.oneof(
  fc
    .tuple(fc.constantFrom("door", "windows", "wall", null), fc.integer({ min: 0, max: 1000 }))
    .map(([parentId, nonce]) => ({
      type: "add_subtree" as const,
      parentId,
      index: null,
      subtreeXml: `<g data-nosvg-id="gen-added-${nonce}" id="gen-added-${nonce}"><rect width="1" height="1"/></g>`,
    })),
  fc.constantFrom("door-panel", "window-glass").map((targetId) => ({
    type: "delete_subtree" as const,
    targetId,
  })),
  fc
    .tuple(fc.constantFrom("door", "windows", "wall-body"), fc.integer({ min: 0, max: 1000 }))
    .map(([sourceId, nonce]) => ({
      type: "duplicate_layer" as const,
      sourceId,
      newId: `gen-dup-${nonce}`,
      index: null,
    })),
  fc
    .tuple(fc.constantFrom("wall-body", "door", "windows"), fc.integer({ min: 0, max: 2 }))
    .map(([targetId, index]) => ({
      type: "reorder" as const,
      targetId,
      parentId: "wall",
      index,
    })),
  fc
    .tuple(fc.constantFrom("door-panel", "window-glass"), fc.constantFrom("door", "windows", "wall", null))
    .map(([targetId, newParentId]) => ({
      type: "reparent" as const,
      targetId,
      newParentId,
      index: null,
    })),
  fc.integer({ min: 0, max: 1000 }).map((nonce) => ({
    type: "group" as const,
    childIds: ["door", "windows"] as readonly string[],
    groupId: `gen-group-${nonce}`,
    groupName: `Generated group ${nonce}`,
  })),
  fc.constantFrom("door", "windows").map((groupId) => ({
    type: "ungroup" as const,
    groupId,
  })),
  colorArbitrary.map((color) => ({
    type: "replace_subtree" as const,
    targetId: "door-panel",
    subtreeXml: `<rect data-nosvg-id="door-panel" id="door-panel" x="1" y="1" width="5" height="5" fill="${color}"/>`,
  })),
  fc.integer({ min: 0, max: 20 }).map((value) => ({
    type: "set_parameter_definitions" as const,
    layerId: "door",
    parameters: [
      {
        id: "door-opacity",
        name: "opacity",
        kind: "opacity" as const,
        default: value / 20,
        constraints: { min: 0, max: 1, step: 0.05 },
        bindings: [{ kind: "attribute" as const, element: "door-panel", attribute: "opacity" }],
      },
    ],
  })),
  fc.constant({
    type: "remove_parameter_definition" as const,
    layerId: "door",
    parameterId: "door-opacity",
  }),
);

const generatedArtworkArbitrary = fc
  .uniqueArray(fc.integer({ min: 0, max: 999 }), { minLength: 1, maxLength: 4 })
  .chain((numbers) =>
    fc
      .tuple(
        fc.array(fc.constantFrom("plain", "nested", "wrapped"), {
          minLength: numbers.length,
          maxLength: numbers.length,
        }),
        fc.array(fc.constantFrom("safe", "&", "<", ">", "text"), {
          minLength: 0,
          maxLength: 3,
        }),
        fc.boolean(),
      )
      .map(([kinds, textParts, useDefs]) => {
        const text = SvgSerializer.escapeText(textParts.join(" "));
        const defs = useDefs ? `<defs><linearGradient id="paint-gen"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient></defs>` : "";
        const layerIds: string[] = [];

        const children = numbers
          .map((number, index) => {
            const id = `layer-${number}`;
            const kind = kinds[index]!;
            const label = `<text id="${id}-label">${text}</text>`;
            const shapeFill = useDefs && index === 0 ? ` fill="url(#paint-gen)"` : "";
            const shape = `<rect id="${id}-shape" x="${index}" y="${index}" width="1" height="1"${shapeFill}/>`;
            layerIds.push(id);

            if (kind === "nested") {
              const inner = `layer-${number}-inner`;
              layerIds.push(inner);

              return `<g data-nosvg-id="${id}" id="${id}">${shape}<g data-nosvg-id="${inner}" id="${inner}"><rect id="${inner}-shape" x="${index}" y="0" width="1" height="1"/>${label}</g></g>`;
            }

            if (kind === "wrapped") {
              const inner = `layer-${number}-inner`;
              layerIds.push(inner);

              return `<g data-nosvg-id="${id}" id="${id}"><g id="${id}-wrapper"><rect id="${id}-inner-shape" width="1" height="1"/><g data-nosvg-id="${inner}" id="${inner}"><rect id="${inner}-shape" width="1" height="1"/></g></g>${label}</g>`;
            }

            return `<g data-nosvg-id="${id}" id="${id}">${shape}${label}</g>`;
          })
          .join("");

        return {
          xml: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${defs}${children}</svg>`,
          layerIds,
        };
      })
  );

function hexByte(value: number): string
{
  return value.toString(16).padStart(2, "0");
}

function snapshot(engine: TransactionEngine): { artwork: string; manifest: unknown }
{
  return { artwork: engine.artwork, manifest: engine.manifest };
}

function assertCycleFree(tree: SemanticTree): void
{
  for (const node of tree.byId.values()) {
    const visited = new Set<string>();
    let current: SemanticNode | undefined = node;

    while (current !== undefined) {
      expect(visited.has(current.id), `cycle detected at ${current.id}`).toBe(false);
      visited.add(current.id);

      if (current.parentId === null) {
        current = undefined;
        continue;
      }

      const parent = tree.byId.get(current.parentId);
      expect(parent, `missing semantic parent ${current.parentId}`).toBeDefined();
      current = parent;
    }
  }
}

describe("generated SVG documents", () => {
  it("remain parseable and canonical after parse/serialize cycles", () => {
    fc.assert(
      fc.property(generatedArtworkArbitrary, ({ xml, layerIds }) => {
        const parsed = SvgTreeParser.parse(xml);
        const canonical = SvgSerializer.serialize(parsed);
        const reparsed = SvgTreeParser.parse(canonical);

        expect(SvgSerializer.serialize(reparsed)).toBe(canonical);
        expect(layerIds.every((id) => canonical.includes(`data-nosvg-id="${id}"`))).toBe(true);
      }),
      PROPERTY_TEST_OPTIONS,
    );
  });
});

describe("generated transaction sequences", () => {
  it("restore the exact document through undo and redo", () => {
    fc.assert(
      fc.property(fc.array(supportedOperationArbitrary, { minLength: 1, maxLength: 8 }), (operations) => {
        const engine = makeEngine();
        const before = snapshot(engine);

        engine.submit({ source: "ai", baseRevision: engine.revision, operations });
        const after = snapshot(engine);

        engine.undo();
        expect(snapshot(engine)).toEqual(before);

        engine.redo();
        expect(snapshot(engine)).toEqual(after);
      }),
      PROPERTY_TEST_OPTIONS,
    );
  });

  it("never commits a transaction authored against a stale revision", () => {
    const staleRevisionArbitrary = fc
      .integer({ min: 0, max: 4 })
      .filter((revision) => revision !== 1);

    fc.assert(
      fc.property(supportedOperationArbitrary, staleRevisionArbitrary, (operation, baseRevision) => {
        const engine = makeEngine();
        const before = snapshot(engine);

        expect(() => engine.submit({ source: "ai", baseRevision, operations: [operation] })).toThrow(StaleRevisionError);
        expect(engine.revision).toBe(1);
        expect(snapshot(engine)).toEqual(before);
      }),
      PROPERTY_TEST_OPTIONS,
    );
  });
});

describe("generated structural operations", () => {
  it("restore the exact document through undo and redo, or reject without mutating", () => {
    fc.assert(
      fc.property(structuralOperationArbitrary, (operation) => {
        const engine = makeEngine();
        const before = snapshot(engine);
        const revision = engine.revision;

        let committed = false;

        try {
          engine.submit({ source: "ai", baseRevision: engine.revision, operations: [operation] });
          committed = true;
        } catch {
        }

        if (!committed) {
          expect(engine.revision).toBe(revision);
          expect(snapshot(engine)).toEqual(before);

          return;
        }

        const after = snapshot(engine);

        engine.undo();
        expect(snapshot(engine)).toEqual(before);

        engine.redo();
        expect(snapshot(engine)).toEqual(after);
      }),
      PROPERTY_TEST_OPTIONS,
    );
  });
});

describe("generated semantic reparenting", () => {
  it("preserves every layer and never introduces a cycle", () => {
    const parentArbitrary = fc.oneof(fc.constant(null), fc.constantFrom(...LAYER_IDS));

    fc.assert(
      fc.property(fc.constantFrom(...LAYER_IDS), parentArbitrary, (targetId, parentId) => {
        const engine = makeEngine();
        const service = new LayerService(engine);
        const beforeArtwork = engine.artwork;
        const before = service.project();
        const validation = ReparentValidator.validate(before, [targetId], parentId);
        const target = before.byId.get(targetId);
        const engineRejectsRoot = target?.path.length === 0;

        if (!validation.allowed || engineRejectsRoot) {
          expect(() => service.reparentLayers([targetId], parentId)).toThrow();
          expect(engine.artwork).toBe(beforeArtwork);

          return;
        }

        service.reparentLayers([targetId], parentId);
        const after = service.project();
        expect([...after.byId.keys()].sort()).toEqual([...before.byId.keys()].sort());
        expect(after.byId.get(targetId)?.parentId).toBe(parentId);
        assertCycleFree(after);
      }),
      PROPERTY_TEST_OPTIONS,
    );
  });
});
