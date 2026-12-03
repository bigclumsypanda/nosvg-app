// @vitest-environment jsdom

import { describe, expect, it } from "vitest";

import { SVG_MUTATION_TOOL_NAMES } from "@/Application/Agents/Config/AgentToolNames";
import { DOCUMENT_MUTATION_BUDGETS } from "@/Application/Agents/Config/DocumentMutationBudgets";
import { DocumentMutationToolFactory } from "@/Application/Agents/Tools/DocumentMutationToolFactory";
import { NoSvgDocumentToolRegistry } from "@/Application/Agents/Tools/NoSvgDocumentToolRegistry";
import type { NoSvgToolHandler } from "@/Application/Agents/Types/NoSvgToolHandler";
import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import { SvgSanitizer } from "@/Application/Documents/Sanitize/SvgSanitizer";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import type { TransactionEvent } from "@/Domain/Transactions/Engine/Types/TransactionEvent";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { FixedAdvanceTextMeasurer } from "@test/Fakes/FixedAdvanceTextMeasurer";
import { FIXTURE_ARTWORK, fixtureManifest, makeEngine as makeBareEngine } from "@test/TransactionFixtures";

function makeEngine(): TransactionEngine
{
  const ingest = SvgIngestServiceFactory.create(new MockNativeBridge());

  return new TransactionEngine({ manifest: fixtureManifest(), artwork: FIXTURE_ARTWORK, preview: null, references: {} }, {
    sanitizeSubtree: (xml) => ingest.sanitizeFragment(xml),
    sanitizeDocument: (svg) => ingest.sanitizeDocument(svg),
  });
}

function makeBlankEngine(): TransactionEngine
{
  const ingest = SvgIngestServiceFactory.create(new MockNativeBridge());
  const manifest = fixtureManifest();

  return new TransactionEngine({
    manifest: { ...manifest, layers: {} },
    artwork: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"></svg>',
    preview: null,
    references: {},
  }, {
    sanitizeSubtree: (xml) => ingest.sanitizeFragment(xml),
    sanitizeDocument: (svg) => ingest.sanitizeDocument(svg),
  });
}

function makeHandlers(engine: TransactionEngine, overrides: Partial<Parameters<typeof DocumentMutationToolFactory.create>[0]> = {}): ReturnType<typeof DocumentMutationToolFactory.create>
{
  return DocumentMutationToolFactory.create({
    engine,
    sanitizePreview: (xml, fragment) => {
      const result = SvgSanitizer.sanitize(xml, fragment ? { fragment: true } : {});

      return { svg: result.svg, warnings: result.warnings };
    },
    ...overrides,
  });
}

const CONTEXT = { contextKey: "document:d1/chat:c1", isCurrent: () => true };

type OkOutcome = {
  readonly ok: true;
  readonly summary?: string;
  readonly previousRevision?: number;
  readonly revision?: number;
  readonly data?: unknown;
};

type FailOutcome = { readonly ok: false; readonly error: string; readonly conflict?: boolean };

async function run(
  handlers: ReturnType<typeof DocumentMutationToolFactory.create>,
  name: keyof ReturnType<typeof DocumentMutationToolFactory.create>,
  input: Record<string, unknown>,
): Promise<OkOutcome | FailOutcome>
{
  const handler: NoSvgToolHandler | undefined = handlers[name];

  if (handler === undefined) {
    throw new Error(`handler '${name}' is missing`);
  }

  return handler(input, CONTEXT);
}

function okOf(outcome: OkOutcome | FailOutcome): OkOutcome
{
  expect(outcome.ok).toBe(true);

  return outcome as OkOutcome;
}

function failOf(outcome: OkOutcome | FailOutcome): FailOutcome
{
  expect(outcome.ok).toBe(false);

  return outcome as FailOutcome;
}

function dataOf(outcome: OkOutcome): Record<string, unknown>
{
  expect(outcome.data).toBeDefined();

  return outcome.data as Record<string, unknown>;
}

describe("mutation tool contracts", () => {
  it("registers all nine mutation tools; runtime-owned revision fields stay out of the schema", () => {
    const definitions = NoSvgDocumentToolRegistry.createDocumentTools();

    for (const name of SVG_MUTATION_TOOL_NAMES) {
      const definition = definitions.find((entry) => entry.name === name);
      expect(definition).toBeDefined();
      expect(definition!.kind).toBe("mutation");
      expect(definition!.description.length).toBeGreaterThan(20);
      const properties = definition!.inputSchema["properties"] as Record<string, unknown>;
      expect(properties).not.toHaveProperty("operationId");
      expect(properties).not.toHaveProperty("baseRevision");
      expect(definition!.inputSchema["required"]).not.toContain("baseRevision");
      const missing = definition!.validate({});
      expect(missing.ok).toBe(false);

      if (!missing.ok) {
        expect(missing.reason).toMatch(/operationId|baseRevision/);
      }

      const staleShape = definition!.validate({ operationId: "op-1", baseRevision: -1 });
      expect(staleShape.ok).toBe(false);
    }
  });

  it("exposes all nine mutation handlers", () => {
    const handlers = makeHandlers(makeEngine());

    for (const name of SVG_MUTATION_TOOL_NAMES) {
      expect(handlers[name as keyof typeof handlers]).toBeDefined();
    }
  });
});

describe("mutation happy paths", () => {
  it("create_layer mints a fresh trusted identity under the requested parent", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "create_layer", {
        operationId: "op-create-1",
        baseRevision: 1,
        name: "Sun",
        parentId: "wall",
      }),
    );

    expect(outcome.revision).toBe(2);
    expect(outcome.previousRevision).toBe(1);
    const data = dataOf(outcome);
    expect(data["changeType"]).toBe("create");
    expect(data["operationId"]).toBe("op-create-1");
    const affected = data["affectedIds"] as readonly string[];
    const createdId = affected.find((id) => id !== "wall")!;
    expect(createdId).toBeDefined();
    expect(engine.artwork).toContain(`data-nosvg-id="${createdId}"`);
    expect(engine.manifest.layers[createdId]?.name).toBe("Sun");
    expect(JSON.stringify(data).length).toBeLessThanOrEqual(DOCUMENT_MUTATION_BUDGETS.resultMaxChars);
  });

  it("create_layer wraps and justifies a text box the model wrote as paragraphs", async () => {
    const engine = makeEngine();

    okOf(
      await run(makeHandlers(engine, { textMeasurer: new FixedAdvanceTextMeasurer() }), "create_layer", {
        operationId: "op-text-box",
        baseRevision: 1,
        name: "Story",
        svg: `<text id="story" x="0" y="10" font-size="10" data-nosvg-text-width="60" data-nosvg-text-align="justify">aa bb cc dd ee\nNext</text>`,
      }),
    );

    expect(engine.artwork).toContain('data-nosvg-text-width="60"');
    expect(engine.artwork).toContain('<tspan x="0" y="10" word-spacing="1.67">aa bb cc dd</tspan>');
    expect(engine.artwork).toContain('<tspan x="0" y="22.5" data-nosvg-wrapped="true">ee</tspan>');
    expect(engine.artwork).toContain('<tspan x="0" y="35">Next</tspan>');
  });

  it("create_layer attaches to the Base root when the parent is missing or blank", async () => {
    for (const parentId of ["does-not-exist", "null", "undefined", ""] as const) {
      const engine = makeEngine();

      const outcome = okOf(
        await run(makeHandlers(engine), "create_layer", {
          operationId: `op-base-${parentId === "" ? "empty" : parentId}`,
          baseRevision: 1,
          name: "Orphan",
          parentId,
        }),
      );

      expect(outcome.revision).toBe(2);
      const affected = dataOf(outcome)["affectedIds"] as readonly string[];
      expect(affected).toContain(BASE_LAYER_ID);
      const createdId = affected.find((id) => id !== BASE_LAYER_ID);
      expect(createdId).toBeDefined();
      expect(engine.artwork).toContain(`data-nosvg-id="${createdId}"`);
    }
  });

  it("replace_layer redesigns one part while preserving its stable identity", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "replace_layer", {
        operationId: "op-replace-1",
        baseRevision: 1,
        layerId: "door",
        svg: `<g><rect x="1" y="1" width="8" height="8" fill="#ff0000"/></g>`,
      }),
    );

    expect(outcome.revision).toBe(2);
    const data = dataOf(outcome);
    expect(data["affectedIds"]).toEqual(["door"]);
    expect(engine.artwork).toContain('data-nosvg-id="door"');
    expect(engine.manifest.layers["door"]?.name).toBe("Door");

    expect(engine.manifest.layers["door"]?.params?.map((param) => param.id)).toEqual([
      "door-color",
      "door-opacity",
    ]);

    expect(engine.artwork).toContain('data-nosvg-id="windows"');
    expect(engine.artwork).toContain('fill="#ff0000"');
  });

  it("patch_layer rewrites only the edited text and keeps the layer's identity and parameters", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "patch_layer", {
        operationId: "op-patch-1",
        baseRevision: 1,
        layerId: "door",
        edits: [
          { oldText: 'height="60"', newText: 'height="50"' },
          { oldText: 'fill="#6b4a2b"/>', newText: 'fill="#6b4a2b"/><circle id="door-knob" cx="55" cy="70" r="2"/>' },
        ],
      }),
    );

    expect(outcome.revision).toBe(2);
    expect(engine.artwork).toContain('height="50"');
    expect(engine.artwork).toContain('id="door-knob"');
    expect(engine.artwork).toContain('data-nosvg-id="door-panel"');
    expect(engine.manifest.layers["door"]?.params?.map((param) => param.id)).toEqual(["door-color", "door-opacity"]);

    engine.undo();
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);
  });

  it.each([
    ["missing", 'fill="#000000"', /was not found/],
    ["ambiguous", "door", /more than one place/],
  ])("patch_layer rejects %s oldText without committing", async (_case, oldText, message) => {
    const engine = makeEngine();

    const outcome = failOf(
      await run(makeHandlers(engine), "patch_layer", {
        operationId: `op-patch-${oldText}`,
        baseRevision: 1,
        layerId: "door",
        edits: [{ oldText, newText: "x" }],
      }),
    );

    expect(outcome.error).toMatch(message);
    expect(engine.revision).toBe(1);
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);
  });

  it("patch_layer and edit_layer_shapes land the items that apply as one Undo step and report the rest under notApplied", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    const patched = okOf(
      await run(handlers, "patch_layer", {
        operationId: "op-patch-partial",
        baseRevision: 1,
        layerId: "door",
        edits: [{ oldText: 'height="60"', newText: 'height="50"' }, { oldText: 'fill="#000000"', newText: "x" }],
      }),
    );

    expect(engine.artwork).toContain('height="50"');
    expect(patched.summary).toContain("1 not applied");

    expect((patched.data as { notApplied: { index: number; reason: string }[] }).notApplied).toEqual([{
      index: 1,
      reason: "patch_layer: edits[1].oldText was not found in the layer; copy it exactly from the svg get_layer returned",
    }]);

    const edited = okOf(
      await run(handlers, "edit_layer_shapes", {
        operationId: "op-shapes-partial",
        baseRevision: 2,
        layerId: "door",
        changes: [{ action: "remove", id: "no-such-shape" }, { action: "insert", into: "door", svg: '<circle id="door-knob" cx="55" cy="70" r="2"/>' }],
      }),
    );

    expect(engine.artwork).toContain('id="door-knob"');
    expect((edited.data as { notApplied: { index: number; reason: string }[] }).notApplied.map((skipped) => skipped.index)).toEqual([0]);

    engine.undo();
    engine.undo();
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);
  });

  it("edit_layer_shapes replaces, inserts and removes single shapes and keeps their identity", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    okOf(
      await run(handlers, "edit_layer_shapes", {
        operationId: "op-shapes-1",
        baseRevision: 1,
        layerId: "door",
        changes: [
          { action: "replace", id: "door-panel", svg: '<rect x="40" y="40" width="20" height="50" fill="#6b4a2b"/>' },
          { action: "insert", svg: '<circle id="door-knob" cx="55" cy="70" r="2"/>', before: "door-panel" },
        ],
      }),
    );

    expect(engine.artwork).toContain('data-nosvg-id="door-panel" id="door-panel" x="40" y="40" width="20" height="50"');
    expect(engine.manifest.layers["door-panel"]?.name).toBe("Door panel");
    expect(engine.manifest.layers["door"]?.params?.map((param) => param.id)).toEqual(["door-color", "door-opacity"]);
    expect(engine.artwork.indexOf('id="door-knob"')).toBeLessThan(engine.artwork.indexOf('id="door-panel"'));
    expect(engine.artwork).toContain('id="window-glass" x="10"');

    okOf(await run(handlers, "edit_layer_shapes", { operationId: "op-shapes-2", baseRevision: 2, layerId: "door", changes: [{ action: "remove", id: "door-knob" }] }));

    expect(engine.artwork).not.toContain("door-knob");
  });

  it("edit_layer_shapes takes the controls of a removed shape with it, in the same Undo step", async () => {
    const engine = makeEngine();

    const outcome = okOf(await run(makeHandlers(engine), "edit_layer_shapes", { operationId: "op-shapes-3", baseRevision: 1, layerId: "door", changes: [{ action: "remove", id: "door-panel" }] }));
    const warnings = dataOf(outcome)["warnings"] as readonly { code: string; message: string }[];

    expect(engine.manifest.layers["door"]?.params ?? []).toEqual([]);
    expect(warnings.find((warning) => warning.code === "parameters_removed")?.message).toContain("'color', 'opacity'");

    engine.undo();

    expect(engine.manifest.layers["door"]?.params?.map((param) => param.id)).toEqual(["door-color", "door-opacity"]);
  });

  it("edit_layer_shapes splits a compound path into its shapes and its controls keep working", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    okOf(
      await run(handlers, "edit_layer_shapes", {
        operationId: "op-split-1",
        baseRevision: 1,
        layerId: "door",
        changes: [{ action: "replace", id: "door-panel", svg: '<path d="M40 40H60V100H40Z M70 40H80V50H70Z" fill="#6b4a2b"/>' }],
      }),
    );

    okOf(await run(handlers, "edit_layer_shapes", { operationId: "op-split-2", baseRevision: 2, layerId: "door", changes: [{ action: "split", id: "door-panel" }] }));

    expect(engine.artwork).toMatch(/<g data-nosvg-id="door-panel" id="door-panel" fill="#6b4a2b"><path id="door-panel-1" d="[^"]+"\/><path id="door-panel-2" d="[^"]+"\/><\/g>/);
    expect(engine.manifest.layers["door"]?.params?.map((param) => param.id)).toEqual(["door-color", "door-opacity"]);

    okOf(await run(handlers, "set_layer_parameter", { operationId: "op-split-3", baseRevision: 3, layerId: "door", parameter: "door-color", value: "#123456" }));

    expect(engine.artwork).toContain('id="door-panel" fill="#123456"');

    const single = failOf(await run(handlers, "edit_layer_shapes", { operationId: "op-split-4", baseRevision: 4, layerId: "door", changes: [{ action: "split", id: "door-panel-1" }] }));

    expect(single.error).toMatch(/one connected shape/);
  });

  it("edit_layer_shapes thins a line in place, and a shape drawn in a control's color follows the control", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);
    const ring = '<path d="M40 40H60V100H40Z M45 45V95H55V45Z" fill="#6b4a2b"/>';

    okOf(await run(handlers, "edit_layer_shapes", { operationId: "op-thick-1", baseRevision: 1, layerId: "door", changes: [{ action: "replace", id: "door-panel", svg: ring }] }));
    const thinned = okOf(await run(handlers, "edit_layer_shapes", { operationId: "op-thick-2", baseRevision: 2, layerId: "door", changes: [{ action: "thickness", id: "door-panel", by: -2 }] }));

    expect(JSON.stringify(dataOf(thinned)["warnings"])).toMatch(/door-panel about 5 → (2\.9|3|3\.1) wide/);

    expect(engine.artwork).toMatch(/id="door-panel" d="M59 41 [^"]*Z M44[.\d]* [^"]*" fill="#6b4a2b"/);

    const outcome = okOf(
      await run(handlers, "edit_layer_shapes", {
        operationId: "op-thick-3",
        baseRevision: 3,
        layerId: "door",
        changes: [{ action: "insert", svg: '<path id="door-trim" d="M40 38H60" fill="none" stroke="#6B4A2B" stroke-width="2"/>' }, { action: "thickness", id: "door-trim", by: 1 }],
      }),
    );

    const warnings = dataOf(outcome)["warnings"] as readonly { code: string; message: string }[];

    expect(warnings.find((warning) => warning.code === "colors_bound")?.message).toContain("door-trim stroke → door-color");
    expect(engine.artwork).toContain('stroke-width="3"');

    okOf(await run(handlers, "set_layer_parameter", { operationId: "op-thick-4", baseRevision: 4, layerId: "door", parameter: "door-color", value: "#123456" }));

    expect(engine.artwork).toMatch(/id="door-trim"[^>]*stroke="#123456"/);

    expect(failOf(await run(handlers, "edit_layer_shapes", { operationId: "op-thick-5", baseRevision: 5, layerId: "door", changes: [{ action: "thickness", id: "door-panel", by: -8 }] })).error)
      .toMatch(/nothing would be left/);

    const frame = '<path id="door-frame" d="M10 10H30V30H10Z M12 15V25H25V15Z" fill="#000"/>';

    const opened = okOf(
      await run(handlers, "edit_layer_shapes", {
        operationId: "op-thick-6",
        baseRevision: 5,
        layerId: "door",
        changes: [{ action: "insert", svg: frame }, { action: "thickness", id: "door-frame", by: -3 }],
      }),
    );

    expect(JSON.stringify(dataOf(opened)["notApplied"])).toMatch(/break into pieces/);
    expect(engine.artwork).toContain('d="M10 10H30V30H10Z M12 15V25H25V15Z"');
  });

  it("add_layer_parameters repairs a layer whose control lost its shape instead of refusing every change", async () => {
    const engine = makeEngine();

    const xml = engine.artwork.match(/<g[^>]*data-nosvg-id="door"[\s\S]*?<\/g>/)![0];
    engine.submit({ source: "human", baseRevision: 1, operations: [{ type: "replace_subtree", targetId: "door", subtreeXml: xml.replace(/<rect[^>]*door-panel[^>]*\/>/, "") }] });

    expect(engine.artwork).not.toContain("door-panel");

    const outcome = okOf(await run(makeHandlers(engine), "add_layer_parameters", { operationId: "op-heal-1", baseRevision: 2, layerId: "door", remove: ["door-color"] }));
    const warnings = dataOf(outcome)["warnings"] as readonly { code: string; message: string }[];

    expect(engine.manifest.layers["door"]?.params ?? []).toEqual([]);
    expect(warnings.map((warning) => warning.code)).toContain("parameters_removed");
  });

  it.each([
    ["a missing shape", "door-hinge", /no shape with id 'door-hinge'/],
    ["the layer itself", "door", /is the layer itself/],
  ])("edit_layer_shapes rejects %s without committing", async (_case, id, message) => {
    const engine = makeEngine();

    const outcome = failOf(
      await run(makeHandlers(engine), "edit_layer_shapes", {
        operationId: `op-shapes-${id}`,
        baseRevision: 1,
        layerId: "door",
        changes: [{ action: "remove", id }],
      }),
    );

    expect(outcome.error).toMatch(message);
    expect(engine.revision).toBe(1);
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);
  });

  it("update_layer_attributes changes allowlisted presentation attributes atomically", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "update_layer_attributes", {
        operationId: "op-attrs-1",
        baseRevision: 1,
        layerId: "wall-body",
        attributes: { fill: "#ff0000", opacity: "0.5" },
      }),
    );

    expect(outcome.revision).toBe(2);
    expect(engine.artwork).toContain('fill="#ff0000"');
    expect(engine.artwork).toContain('opacity="0.5"');
  });

  it("update_layer_attributes warns when a transform carries the layer past the frame", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    const inside = okOf(await run(handlers, "update_layer_attributes", { operationId: "op-frame-1", baseRevision: 1, layerId: "door", transform: "translate(5 0)" }));
    const outside = okOf(await run(handlers, "update_layer_attributes", { operationId: "op-frame-2", baseRevision: 2, layerId: "door", transform: "translate(500 0)" }));
    const codes = (outcome: OkOutcome): string[] => ((dataOf(outcome)["warnings"] as { code: string }[] | undefined) ?? []).map((warning) => warning.code);

    expect(codes(inside)).not.toContain("outside-frame");
    expect(codes(outside)).toContain("outside-frame");

    okOf(await run(handlers, "update_layer_attributes", { operationId: "op-frame-3", baseRevision: 3, layerId: "door", transform: "none" }));

    expect(engine.artwork).toMatch(/<g data-nosvg-id="door" id="door">/);

    const scaled = okOf(await run(handlers, "update_layer_attributes", { operationId: "op-frame-4", baseRevision: 4, layerId: "door", transform: "scale(1.25)" }));

    expect(codes(inside)).not.toContain("lines-scaled");
    expect(JSON.stringify(dataOf(scaled)["warnings"])).toMatch(/1.25× its size.*thickness by about -0.2 ×/);
  });

  it("update_layer_attributes warns when inner shapes override an inherited fill", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "update_layer_attributes", {
        operationId: "op-attrs-group",
        baseRevision: 1,
        layerId: "door",
        attributes: { fill: "#ff0000", opacity: "0.5" },
      }),
    );

    const warnings = dataOf(outcome)["warnings"] as readonly { code: string; message: string }[];

    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.code).toBe("attribute-overridden");
    expect(warnings[0]?.message).toContain("door-panel");
  });

  it("set_layer_parameter applies a declared parameter through its bindings", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "set_layer_parameter", {
        operationId: "op-param-1",
        baseRevision: 1,
        layerId: "door",
        parameter: "door-color",
        value: "#123456",
      }),
    );

    expect(outcome.revision).toBe(2);
    expect(engine.artwork).toContain('fill="#123456"');
    expect(dataOf(outcome)["changeType"]).toBe("parameter");
  });

  it("set_layer_structure renames, hides and reparents", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    const renamed = okOf(
      await run(handlers, "set_layer_structure", {
        operationId: "op-struct-1",
        baseRevision: 1,
        layerId: "door",
        name: "Front door",
        visible: false,
      }),
    );

    expect(renamed.revision).toBe(2);
    expect(engine.manifest.layers["door"]?.name).toBe("Front door");
    expect(engine.artwork).toContain('display="none"');

    const moved = okOf(
      await run(handlers, "set_layer_structure", {
        operationId: "op-struct-2",
        baseRevision: 2,
        layerId: "window-glass",
        parentId: "door",
        position: 0,
      }),
    );

    expect(moved.revision).toBe(3);
    expect(engine.artwork).toContain('data-nosvg-id="window-glass"');
  });

  it("delete_layer removes one semantic root in one transaction", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "delete_layer", {
        operationId: "op-delete-1",
        baseRevision: 1,
        layerId: "windows",
      }),
    );

    expect(outcome.revision).toBe(2);
    expect(engine.artwork).not.toContain('data-nosvg-id="windows"');
    expect(engine.artwork).toContain('data-nosvg-id="door"');
    expect(engine.manifest.layers["windows"]).toBeUndefined();
  });

  it("delete_layer cannot remove the final Base layer", async () => {
    const engine = makeBlankEngine();

    const outcome = failOf(
      await run(makeHandlers(engine), "delete_layer", {
        operationId: "op-delete-base",
        baseRevision: 1,
        layerId: BASE_LAYER_ID,
      }),
    );

    expect(outcome.error).toMatch(/Base.*permanent|root layer/);
    expect(engine.revision).toBe(1);
    expect(engine.artwork).toContain(`data-nosvg-id="${BASE_LAYER_ID}"`);
    expect(engine.manifest.layers[BASE_LAYER_ID]?.name).toBe("House");
  });

  it("group_layers and ungroup_layer round-trip", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    const grouped = okOf(
      await run(handlers, "group_layers", {
        operationId: "op-group-1",
        baseRevision: 1,
        layerIds: ["door", "windows"],
        name: "Entrance",
      }),
    );

    expect(grouped.revision).toBe(2);
    const groupId = (dataOf(grouped)["affectedIds"] as readonly string[]).find((id) => id !== "door" && id !== "windows")!;
    expect(groupId).toBeDefined();
    expect(engine.artwork).toContain(`data-nosvg-id="${groupId}"`);

    const ungrouped = okOf(
      await run(handlers, "ungroup_layer", {
        operationId: "op-ungroup-1",
        baseRevision: 2,
        layerId: groupId,
      }),
    );

    expect(ungrouped.revision).toBe(3);
    expect(engine.artwork).not.toContain(`data-nosvg-id="${groupId}"`);
    expect(engine.artwork).toContain('data-nosvg-id="door"');
    expect(engine.artwork).toContain('data-nosvg-id="windows"');
  });

  it("set_document_settings changes only bounded title/canvas settings", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "set_document_settings", {
        operationId: "op-doc-1",
        baseRevision: 1,
        title: "Cottage",
        width: 200,
        height: 120,
        viewBox: "0 0 200 120",
      }),
    );

    expect(outcome.revision).toBe(2);
    expect(engine.manifest.document.name).toBe("Cottage");
    expect(engine.manifest.canvas.width).toBe(200);
    expect(engine.manifest.canvas.viewBox).toEqual({ minX: 0, minY: 0, width: 200, height: 120 });
  });
});

describe("duplicate_layer", () => {
  it("copies a layer with its child names and parameters in one transaction", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "duplicate_layer", {
        operationId: "op-dup-1",
        baseRevision: 1,
        layerId: "door",
        name: "Back door",
      }),
    );

    expect(outcome.revision).toBe(2);
    const copyId = Object.keys(engine.manifest.layers).find((id) => engine.manifest.layers[id]?.name === "Back door");
    expect(copyId).toBeDefined();
    expect(engine.artwork).toContain(`data-nosvg-id="${copyId as string}"`);
    expect(engine.manifest.layers["door"]?.name).toBe("Door");
    expect(engine.manifest.layers["door"]?.params?.map((parameter) => parameter.id)).toEqual(["door-color", "door-opacity"]);
    const copyIds = engine.manifest.layers[copyId as string]?.params?.map((parameter) => parameter.id) ?? [];

    expect(copyIds).toHaveLength(2);
    expect(copyIds).not.toContain("door-color");
    expect(copyIds).not.toContain("door-opacity");

    const everyId = Object.values(engine.manifest.layers).flatMap((layer) => (layer.params ?? []).map((parameter) => parameter.id));

    expect(new Set(everyId).size).toBe(everyId.length);
    const bindings = engine.manifest.layers[copyId as string]?.params?.[0]?.bindings ?? [];
    expect(bindings.every((binding) => binding.element !== "door-panel")).toBe(true);
  });

  it("drops the copy under the requested parent", async () => {
    const engine = makeEngine();

    okOf(
      await run(makeHandlers(engine), "duplicate_layer", {
        operationId: "op-dup-2",
        baseRevision: 1,
        layerId: "windows",
        parentId: BASE_LAYER_ID,
        name: "Skylight",
      }),
    );

    const copyId = Object.keys(engine.manifest.layers).find((id) => engine.manifest.layers[id]?.name === "Skylight");
    const base = engine.artwork.slice(engine.artwork.indexOf('data-nosvg-id="base"'));
    expect(base.indexOf(`data-nosvg-id="${copyId as string}"`)).toBeGreaterThan(-1);
    expect(engine.artwork.indexOf(`data-nosvg-id="${copyId as string}"`)).toBeGreaterThan(engine.artwork.indexOf('data-nosvg-id="wall"'));
  });

  it("points at set_layer_structure instead of pretending to move inside one frame", async () => {
    const engine = makeEngine();

    const outcome = failOf(
      await run(makeHandlers(engine), "duplicate_layer", {
        operationId: "op-dup-3",
        baseRevision: 1,
        layerId: "door",
        move: true,
      }),
    );

    expect(outcome.error).toMatch(/set_layer_structure/);
    expect(engine.revision).toBe(1);
  });
});

describe("align_layers", () => {
  it("aligns one layer against another without touching the anchor", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "align_layers", {
        operationId: "op-align-1",
        baseRevision: 1,
        layerIds: ["windows"],
        align: "horizontal-center",
        relativeTo: "door",
      }),
    );

    expect(outcome.revision).toBe(2);
    expect(engine.artwork).toMatch(/data-nosvg-id="windows"[^>]*transform="matrix\(1 0 0 1 35 0\)"/);
    expect(engine.artwork).toContain('<rect data-nosvg-id="door-panel" id="door-panel" x="40"');
  });

  it("reports success without a transaction when nothing has to move", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "align_layers", {
        operationId: "op-align-2",
        baseRevision: 1,
        layerIds: ["door"],
        align: "left",
        relativeTo: "door",
      }),
    );

    expect(outcome.revision).toBe(1);
    expect(engine.revision).toBe(1);
  });

  it("rejects a call that asks for neither alignment nor distribution", () => {
    const definition = NoSvgDocumentToolRegistry.createDocumentTools().find((tool) => tool.name === "align_layers");
    const result = definition?.validate({ operationId: "op", baseRevision: 1, layerIds: ["door"] });
    expect(result?.ok).toBe(false);
  });
});

describe("define_gradient and define_filter", () => {
  it("writes a gradient into a shared defs container and reports how to use it", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "define_gradient", {
        operationId: "op-grad-1",
        baseRevision: 1,
        id: "sky",
        kind: "linear",
        stops: [{ offset: 0, color: "#87ceeb" }, { offset: 1, color: "white" }],
      }),
    );

    expect(outcome.revision).toBe(2);
    expect(engine.artwork).toContain('<defs id="nosvg-defs">');
    expect(engine.artwork).toContain('<linearGradient id="sky"');
    expect(engine.artwork).toContain('stop-color="#87CEEB"');
    expect(JSON.stringify(outcome.data)).toContain("url(#sky)");
    expect(engine.artwork).not.toContain('<defs id="nosvg-defs" data-nosvg-id');
  });

  it("redefines an existing definition in place instead of adding a second one", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    await run(handlers, "define_gradient", {
      operationId: "op-grad-2",
      baseRevision: 1,
      id: "sky",
      kind: "linear",
      stops: [{ offset: 0, color: "#000000" }, { offset: 1, color: "#ffffff" }],
    });

    okOf(
      await run(handlers, "define_gradient", {
        operationId: "op-grad-3",
        baseRevision: 2,
        id: "sky",
        kind: "radial",
        stops: [{ offset: 0, color: "#ff0000" }, { offset: 1, color: "#00ff00" }],
      }),
    );

    expect(engine.artwork.match(/id="sky"/g)).toHaveLength(1);
    expect(engine.artwork).toContain('<radialGradient id="sky"');
    expect(engine.artwork).not.toContain("<linearGradient");
  });

  it("never takes over an id a layer already owns", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    const outcome = okOf(
      await run(handlers, "define_gradient", {
        operationId: "op-grad-clash",
        baseRevision: 1,
        id: "door",
        kind: "linear",
        stops: [{ offset: 0, color: "#000000" }, { offset: 1, color: "#ffffff" }],
      }),
    );

    expect(engine.artwork).toContain('data-nosvg-id="door"');
    expect(engine.artwork).toContain('<linearGradient id="door-2"');
    expect(engine.artwork.match(/\sid="door"/g)).toHaveLength(1);
    expect(JSON.stringify(outcome.data)).toContain("door-2");
  });

  it("mints a layer id that no definition already owns", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    await run(handlers, "define_gradient", {
      operationId: "op-grad-first",
      baseRevision: 1,
      id: "roof",
      kind: "linear",
      stops: [{ offset: 0, color: "#000000" }, { offset: 1, color: "#ffffff" }],
    });

    okOf(
      await run(handlers, "create_layer", {
        operationId: "op-layer-roof",
        baseRevision: 2,
        name: "Roof",
        svg: '<g><rect width="10" height="10"/></g>',
      }),
    );

    expect(engine.artwork).toContain('<linearGradient id="roof"');
    expect(engine.artwork).toContain('data-nosvg-id="roof-2"');
    expect(engine.artwork.match(/\sid="roof"/g)).toHaveLength(1);
  });

  it("writes a drop shadow filter that a layer can reference", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    okOf(
      await run(handlers, "define_filter", {
        operationId: "op-filter-1",
        baseRevision: 1,
        id: "soft",
        kind: "shadow",
        blur: 3,
        dy: 4,
        opacity: 0.3,
      }),
    );

    expect(engine.artwork).toContain('<filter id="soft"');
    expect(engine.artwork).toContain("<feDropShadow");

    okOf(
      await run(handlers, "update_layer_attributes", {
        operationId: "op-filter-2",
        baseRevision: 2,
        layerId: "door",
        attributes: { filter: "url(#soft)" },
      }),
    );

    expect(engine.artwork).toContain('filter="url(#soft)"');
  });

  it("refuses a filter reference that could resolve outside the document", async () => {
    const engine = makeEngine();

    const outcome = failOf(
      await run(makeHandlers(engine), "update_layer_attributes", {
        operationId: "op-filter-3",
        baseRevision: 1,
        layerId: "door",
        attributes: { filter: "url(https://example.com/evil.svg#f)" },
      }),
    );

    expect(outcome.error).toMatch(/local url/);
    expect(engine.revision).toBe(1);
  });
});

describe("transactions, revision and Undo/Redo", () => {
  it("each mutation is exactly one revision and survives Undo/Redo", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    await run(handlers, "replace_layer", {
      operationId: "op-undo-1",
      baseRevision: 1,
      layerId: "door",
      svg: `<g><rect x="2" y="2" width="6" height="6" fill="#00ff00"/></g>`,
    });

    expect(engine.revision).toBe(2);
    expect(engine.artwork).toContain('fill="#00ff00"');

    engine.undo();
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);

    engine.redo();
    expect(engine.revision).toBe(4);
    expect(engine.artwork).toContain('fill="#00ff00"');
  });

  it("stale baseRevision on every mutation category changes nothing", async () => {
    const staleInputs: Record<string, Record<string, unknown>> = {
      create_layer: { name: "Stale", parentId: "wall" },
      replace_layer: { layerId: "door", svg: '<g><rect width="1" height="1"/></g>' },
      patch_layer: { layerId: "door", edits: [{ oldText: 'fill="#6b4a2b"', newText: 'fill="#111111"' }] },
      edit_layer_shapes: { layerId: "door", changes: [{ action: "remove", id: "door-panel" }] },
      update_layer_attributes: { layerId: "wall-body", attributes: { fill: "#111111" } },
      set_layer_parameter: { layerId: "door", parameter: "door-color", value: "#111111" },
      add_layer_parameters: { layerId: "wall", parameters: [{ id: "wall-color", name: "Wall", kind: "color", element: "wall-body" }] },
      set_layer_structure: { layerId: "door", name: "Stale" },
      delete_layer: { layerId: "windows" },
      duplicate_layer: { layerId: "door" },
      align_layers: { layerIds: ["door", "windows"], align: "left" },
      group_layers: { layerIds: ["door", "windows"], name: "Stale" },
      ungroup_layer: { layerId: "wall" },
      define_gradient: { kind: "linear", stops: [{ offset: 0, color: "#000000" }, { offset: 1, color: "#ffffff" }] },
      define_filter: { kind: "blur", blur: 3 },
      set_document_settings: { title: "Stale" },
    };

    for (const name of SVG_MUTATION_TOOL_NAMES) {
      const engine = makeEngine();

      await run(makeHandlers(engine), "set_document_settings", {
        operationId: `op-setup-${name}`,
        baseRevision: 1,
        title: "Setup",
      });

      const before = engine.artwork;
      expect(engine.revision).toBe(2);

      const outcome = failOf(
        await run(makeHandlers(engine), name, {
          operationId: `op-stale-${name}`,
          baseRevision: 1,
          ...staleInputs[name]!,
        }),
      );

      expect(outcome.conflict).toBe(true);
      expect(outcome.error).toMatch(/revision_conflict/);
      expect(engine.revision).toBe(2);
      expect(engine.artwork).toBe(before);
    }
  });
});

describe("idempotency", () => {
  it("same ID with the same payload replays without double-applying", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    const first = okOf(
      await run(handlers, "create_layer", {
        operationId: "op-idem-1",
        baseRevision: 1,
        name: "Sun",
        parentId: "wall",
      }),
    );

    expect(first.revision).toBe(2);
    const layersAfterFirst = Object.keys(engine.manifest.layers).length;

    const second = okOf(
      await run(handlers, "create_layer", {
        operationId: "op-idem-1",
        baseRevision: 1,
        name: "Sun",
        parentId: "wall",
      }),
    );

    expect(second.revision).toBe(2);
    expect((second.data as Record<string, unknown>)["deduplicated"]).toBe(true);
    expect(Object.keys(engine.manifest.layers).length).toBe(layersAfterFirst);
    expect(engine.revision).toBe(2);
  });

  it("same ID with a different payload is a protocol error", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    await run(handlers, "create_layer", {
      operationId: "op-idem-2",
      baseRevision: 1,
      name: "Sun",
      parentId: "wall",
    });

    const outcome = failOf(
      await run(handlers, "create_layer", {
        operationId: "op-idem-2",
        baseRevision: 1,
        name: "Moon",
        parentId: "wall",
      }),
    );

    expect(outcome.error).toMatch(/operation-id conflict/);
    expect(engine.revision).toBe(2);
  });

  it("omitted parentId and explicit null parentId are distinct idempotency payloads", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    const first = okOf(
      await run(handlers, "set_layer_structure", {
        operationId: "op-idem-parent",
        baseRevision: 1,
        layerId: "door",
        name: "Front door",
      }),
    );

    expect(first.revision).toBe(2);
    const before = engine.artwork;

    const outcome = failOf(
      await run(handlers, "set_layer_structure", {
        operationId: "op-idem-parent",
        baseRevision: 1,
        layerId: "door",
        name: "Front door",
        parentId: null,
      }),
    );

    expect(outcome.error).toMatch(/operation-id conflict/);
    expect(engine.revision).toBe(2);
    expect(engine.artwork).toBe(before);
  });

  it("records every execution with its operation ID and revision", async () => {
    const engine = makeEngine();
    const recorded: { operationId: string; revision: number; deduplicated: boolean }[] = [];

    const handlers = makeHandlers(engine, {
      onMutationRecorded: (record) => {
        recorded.push(record);
      },
    });

    await run(handlers, "delete_layer", {
      operationId: "op-record-1",
      baseRevision: 1,
      layerId: "windows",
    });

    await run(handlers, "delete_layer", {
      operationId: "op-record-1",
      baseRevision: 1,
      layerId: "windows",
    });

    expect(recorded).toEqual([
      expect.objectContaining({ operationId: "op-record-1", revision: 2, deduplicated: false }),
      expect.objectContaining({ operationId: "op-record-1", revision: 2, deduplicated: true }),
    ]);
  });
});

describe("safety and validation", () => {
  it("malicious SVG never commits (script-only replacement is rejected)", async () => {
    const engine = makeEngine();

    const outcome = failOf(
      await run(makeHandlers(engine), "replace_layer", {
        operationId: "op-evil-1",
        baseRevision: 1,
        layerId: "door",
        svg: `<script>hack()</script>`,
      }),
    );

    expect(outcome.error).toMatch(/rejected|unsafe/i);
    expect(engine.revision).toBe(1);
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);
  });

  it("hostile markup inside a valid replacement is sanitized with warnings", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "replace_layer", {
        operationId: "op-evil-2",
        baseRevision: 1,
        layerId: "door",
        svg: `<g><rect x="1" y="1" width="4" height="4" fill="#ffffff" onclick="evil()"/><script>hack()</script></g>`,
      }),
    );

    expect(outcome.revision).toBe(2);
    expect(engine.artwork).not.toContain("script");
    expect(engine.artwork).not.toContain("onclick");
    const warnings = dataOf(outcome)["warnings"] as readonly unknown[];
    expect(warnings.length).toBeGreaterThan(0);
  });

  it("event-handler attributes on create never reach the document", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "create_layer", {
        operationId: "op-evil-3",
        baseRevision: 1,
        name: "Trap",
        parentId: "wall",
        svg: `<g><rect width="3" height="3" fill="#ffffff" onclick="evil()"/></g>`,
      }),
    );

    expect(outcome.revision).toBe(2);
    expect(engine.artwork).not.toContain("onclick");
  });

  it("duplicate child IDs in model SVG are reconciled, never duplicated", async () => {
    const engine = makeBareEngine();
    const handlers = DocumentMutationToolFactory.create({ engine });

    const outcome = okOf(
      await run(handlers, "create_layer", {
        operationId: "op-dup-1",
        baseRevision: 1,
        name: "Annex",
        parentId: "wall",
        svg: `<g><rect data-nosvg-id="door-panel" id="door-panel" width="2" height="2"/></g>`,
      }),
    );

    expect(outcome.revision).toBe(2);
    const matches = engine.artwork.match(/data-nosvg-id="door-panel"/g) ?? [];
    expect(matches.length).toBe(1);
  });

  it("locked layers block destructive AI mutations with a clear error", async () => {
    const engine = makeEngine();

    engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [{ type: "set_locked", layerId: "door", locked: true }],
    });

    expect(engine.revision).toBe(2);
    const handlers = makeHandlers(engine);

    for (
      const [tool, extra] of [
        ["replace_layer", { layerId: "door", svg: '<g><rect width="1" height="1"/></g>' }],
        ["delete_layer", { layerId: "door" }],
        ["update_layer_attributes", { layerId: "door", attributes: { fill: "#000000" } }],
        ["set_layer_parameter", { layerId: "door", parameter: "door-color", value: "#000000" }],
      ] as const
    ) {
      const outcome = failOf(
        await run(handlers, tool, {
          operationId: `op-lock-${tool}`,
          baseRevision: 2,
          ...extra,
        }),
      );

      expect(outcome.error).toMatch(/locked/);
    }

    expect(engine.revision).toBe(2);
  });

  it("reparenting into the layer's own descendant is rejected atomically", async () => {
    const engine = makeEngine();

    const outcome = failOf(
      await run(makeHandlers(engine), "set_layer_structure", {
        operationId: "op-cycle-1",
        baseRevision: 1,
        layerId: "wall",
        parentId: "door",
        position: 0,
      }),
    );

    expect(outcome.error).toMatch(/descendant/);
    expect(engine.revision).toBe(1);
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);
  });

  it("missing layer and invalid parameter fail recoverably", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    const missingLayer = failOf(
      await run(handlers, "delete_layer", {
        operationId: "op-err-2",
        baseRevision: 1,
        layerId: "does-not-exist",
      }),
    );

    expect(missingLayer.error).toMatch(/does not exist/);

    const unknownParameter = failOf(
      await run(handlers, "set_layer_parameter", {
        operationId: "op-err-3",
        baseRevision: 1,
        layerId: "door",
        parameter: "no-such-param",
        value: "#000000",
      }),
    );

    expect(unknownParameter.error).toMatch(/no parameter 'no-such-param' in this frame; declared ids: door-color, door-opacity/);

    const outOfRange = failOf(
      await run(handlers, "set_layer_parameter", {
        operationId: "op-err-4",
        baseRevision: 1,
        layerId: "door",
        parameter: "door-opacity",
        value: 5,
      }),
    );

    expect(outOfRange.error.length).toBeGreaterThan(0);

    const badAttribute = failOf(
      await run(handlers, "update_layer_attributes", {
        operationId: "op-err-5",
        baseRevision: 1,
        layerId: "door",
        attributes: { "path-data": "M0 0" },
      }),
    );

    expect(badAttribute.error).toMatch(/allowlisted/);

    const badViewBox = failOf(
      await run(handlers, "set_document_settings", {
        operationId: "op-err-6",
        baseRevision: 1,
        viewBox: "0 0 -5 10",
      }),
    );

    expect(badViewBox.error).toMatch(/viewBox|positive/i);
    expect(engine.revision).toBe(1);
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);
  });

  it("ungrouping a non-group layer is rejected", async () => {
    const engine = makeEngine();

    const outcome = failOf(
      await run(makeHandlers(engine), "ungroup_layer", {
        operationId: "op-err-7",
        baseRevision: 1,
        layerId: "door-panel",
      }),
    );

    expect(outcome.error).toMatch(/not a group/);
    expect(engine.revision).toBe(1);
  });
});

describe("domain parity and compactness", () => {
  it("AI mutations emit the same domain events human operations use", async () => {
    const engine = makeEngine();
    const events: TransactionEvent[] = [];

    const unsubscribe = engine.subscribe((event) => {
      events.push(event);
    });

    try {
      await run(makeHandlers(engine), "delete_layer", {
        operationId: "op-event-1",
        baseRevision: 1,
        layerId: "windows",
      });
    } finally {
      unsubscribe();
    }

    const committed = events.filter((event) => event.type === "committed");
    expect(committed.length).toBe(1);
    expect(committed[0]).toMatchObject({ source: "ai", revision: 2 });
    expect((committed[0] as { affectedIds: readonly string[] }).affectedIds).toContain("windows");
  });

  it("large replacements return compact results without echoing artwork", async () => {
    const engine = makeEngine();
    const rects = Array.from({ length: 2000 }, (_, index) => `<rect x="${index % 100}" y="${Math.floor(index / 100)}" width="1" height="1" fill="#abcdef"/>`).join("");

    const outcome = okOf(
      await run(makeHandlers(engine), "replace_layer", {
        operationId: "op-large-1",
        baseRevision: 1,
        layerId: "door",
        svg: `<g>${rects}</g>`,
      }),
    );

    expect(outcome.revision).toBe(2);
    const data = dataOf(outcome);
    expect(data).not.toHaveProperty("svg");
    expect(JSON.stringify(data).length).toBeLessThanOrEqual(DOCUMENT_MUTATION_BUDGETS.resultMaxChars);
    expect(engine.artwork).toContain('fill="#abcdef"');
  });
});

describe("compact parameter declarations", () => {
  it("expands a color shorthand against the created artwork", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "create_layer", {
        operationId: "op-short-1",
        baseRevision: 1,
        name: "Sun",
        svg: `<g><circle id="sun-core" cx="10" cy="10" r="5" fill="#FFD23F"/></g>`,
        parameters: [{ id: "sun-color", name: "Color", kind: "color", element: "sun-core" }],
      }),
    );

    const createdId = (dataOf(outcome)["affectedIds"] as readonly string[]).find((id) => id !== BASE_LAYER_ID)!;
    const params = engine.manifest.layers[createdId]?.params ?? [];

    expect(params).toHaveLength(1);

    expect(params[0]).toMatchObject({
      id: "sun-color",
      kind: "color",
      default: "#FFD23F",
      bindings: [{ kind: "attribute", element: "sun-core", attribute: "fill" }],
    });
  });

  it("binds a self-targeted color to the layer root and derives its fill", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "create_layer", {
        operationId: "op-short-2",
        baseRevision: 1,
        name: "Badge",
        svg: `<g fill="#112233"><circle id="badge-dot" cx="10" cy="10" r="5"/></g>`,
        parameters: [{ id: "badge-color", name: "Color", kind: "color", element: "self" }],
      }),
    );

    const createdId = (dataOf(outcome)["affectedIds"] as readonly string[]).find((id) => id !== BASE_LAYER_ID)!;
    const params = engine.manifest.layers[createdId]?.params ?? [];

    expect(params[0]).toMatchObject({
      id: "badge-color",
      default: "#112233",
      bindings: [{ kind: "attribute", element: createdId, attribute: "fill" }],
    });
  });
});

describe("parameter declarations", () => {
  it("still creates the layer when one declaration is invalid and reports why", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "create_layer", {
        operationId: "op-param-soft",
        baseRevision: 1,
        name: "Sun",
        svg: `<g><circle id="sun-core" cx="10" cy="10" r="5" fill="gold"/></g>`,
        parameters: [
          { id: "sun-color", name: "Color", kind: "color", element: "sun-core" },
          { id: "door-color", name: "Clash", kind: "color", element: "sun-core" },
        ],
      }),
    );

    const createdId = (dataOf(outcome)["affectedIds"] as readonly string[]).find((id) => id !== BASE_LAYER_ID && id !== "door")!;

    expect(engine.manifest.layers[createdId]?.params?.map((parameter) => parameter.id)).toEqual(["sun-color"]);
    expect(engine.manifest.layers[createdId]?.params?.[0]?.default).toBe("#FFD700");
    const warnings = dataOf(outcome)["warnings"] as readonly { readonly code: string; readonly message: string }[];

    expect(warnings.map((warning) => warning.code)).toEqual(["parameter_not_added"]);
    expect(warnings[0]?.message).toMatch(/'door-color' was not added: id 'door-color' is already used by layer 'door'/);
    expect(outcome.summary).toMatch(/\(1 warning\)$/);
  });

  it("reminds the model when a drawn layer has no controls", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "create_layer", {
        operationId: "op-param-none",
        baseRevision: 1,
        name: "Moon",
        svg: `<g><circle id="moon-core" cx="10" cy="10" r="5" fill="#EEEEEE"/></g>`,
        parameters: [],
      }),
    );

    const warnings = dataOf(outcome)["warnings"] as readonly { readonly code: string; readonly message: string }[];

    expect(warnings.map((warning) => warning.code)).toEqual(["no_parameters"]);
    expect(warnings[0]?.message).toMatch(/layer 'moon' has no parameters.*add_layer_parameters/);
  });

  it("writes the rotation pivot so a rotate parameter turns the shape in place", async () => {
    const engine = makeEngine();
    const handlers = makeHandlers(engine);

    const created = okOf(
      await run(handlers, "create_layer", {
        operationId: "op-param-pivot",
        baseRevision: 1,
        name: "Arrow",
        svg: `<g><g id="arrow-body"><rect x="10" y="20" width="30" height="10" fill="#000000"/></g></g>`,
        parameters: [{ id: "arrow-turn", name: "Turn", kind: "number", element: "arrow-body", attribute: "rotate" }],
      }),
    );

    expect(engine.artwork).toContain('id="arrow-body" transform-origin="25 25"');

    okOf(await run(handlers, "set_layer_parameter", { operationId: "op-param-turn", baseRevision: created.revision!, layerId: "base", parameter: "arrow-turn", value: 90 }));

    expect(engine.artwork).toContain('transform="rotate(90)"');
  });

  it("adds controls to an existing layer, addressed by one of its shapes", async () => {
    const engine = makeEngine();

    const outcome = okOf(
      await run(makeHandlers(engine), "add_layer_parameters", {
        operationId: "op-param-add",
        baseRevision: 1,
        layerId: "window-glass",
        parameters: [
          { id: "glass-color", name: "Glass", kind: "color" },
          { id: "door-color", name: "Door", kind: "color", element: "door-panel" },
        ],
        remove: ["door-opacity"],
      }),
    );

    expect(outcome.revision).toBe(2);
    expect(engine.manifest.layers["window-glass"]?.params?.map((parameter) => parameter.id)).toEqual(["glass-color"]);
    const warnings = dataOf(outcome)["warnings"] as readonly { readonly code: string; readonly message: string }[];

    expect(warnings.map((warning) => warning.code)).toEqual(["parameter_not_added"]);
    expect(warnings[0]?.message).toMatch(/'door-color' was not added: .*already used by layer 'door'/);
  });

  it("replaces and removes controls on the layer itself", async () => {
    const engine = makeEngine();

    okOf(
      await run(makeHandlers(engine), "add_layer_parameters", {
        operationId: "op-param-replace",
        baseRevision: 1,
        layerId: "door",
        parameters: [{ id: "door-color", name: "Door paint", kind: "color", element: "door-panel" }],
        remove: ["door-opacity"],
      }),
    );

    expect(engine.manifest.layers["door"]?.params).toEqual([
      expect.objectContaining({ id: "door-color", name: "Door paint", default: "#6B4A2B" }),
    ]);
  });

  it("fails without changes when nothing valid was declared", async () => {
    const engine = makeEngine();

    const outcome = failOf(
      await run(makeHandlers(engine), "add_layer_parameters", {
        operationId: "op-param-empty",
        baseRevision: 1,
        layerId: "door",
        parameters: [{ id: "door-size", name: "Size", kind: "number", element: "door-panel" }],
      }),
    );

    expect(outcome.error).toMatch(/nothing to change\. parameter 'door-size' was not added: number parameters need an attribute/);
    expect(engine.revision).toBe(1);
  });

  it("says which parameters to remove a layer does not have", async () => {
    const engine = makeEngine();

    const outcome = failOf(
      await run(makeHandlers(engine), "add_layer_parameters", {
        operationId: "op-param-missing",
        baseRevision: 1,
        layerId: "door",
        remove: ["shard-color-3"],
      }),
    );

    expect(outcome.error).toMatch(/nothing to change\. layer 'door' has no parameter shard-color-3; its parameters: /);
  });
});
