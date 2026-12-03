import { describe, expect, it } from "vitest";

import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import { BindingApplication } from "@/Domain/Parameters/Models/BindingApplication";
import { ParameterBindingValidator } from "@/Domain/Parameters/Models/ParameterBindingValidator";
import { ParameterDefinitionValidator } from "@/Domain/Parameters/Models/ParameterDefinitionValidator";
import { ParameterValueCoercion } from "@/Domain/Parameters/Models/ParameterValueCoercion";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import { OperationError } from "@/Domain/Transactions/Operations/Models/OperationError";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { LayerOperations } from "@test/LayerOperations";

const ARTWORK = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <g data-nosvg-id="hand" id="hand">
    <path id="palm" d="M0 0" fill="#e8b08a" style="stroke-width:2;--editor-note:keep"/>
    <path id="finger" d="M0 0" fill="#e8b08a"/>
    <path id="nail" d="M0 0" fill="#ffffff"/>
    <text id="label">Old</text>
  </g>
  <path id="outside" d="M0 0" fill="#000000"/>
</svg>`;

function manifestWith(parameters: readonly ParameterDef[]): NoSvgManifest
{
  return {
    format: { id: "nosvg/document", version: 1 },
    document: {
      uuid: "123e4567-e89b-12d3-a456-426614174000",
      name: "Parameters",
      createdAt: "2026-09-04T00:00:00Z",
      updatedAt: "2026-09-04T00:00:00Z",
    },
    canvas: {
      viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
      width: 100,
      height: 100,
      preserveAspectRatio: "xMidYMid meet",
      units: "px",
    },
    layers: { hand: { name: "Hand", params: parameters } },
  };
}

function parameter(overrides: Partial<ParameterDef>): ParameterDef
{
  return {
    id: "skin-color",
    name: "Skin color",
    kind: "color",
    default: "#e8b08a",
    bindings: [{ kind: "attribute", element: "palm", attribute: "fill" }],
    ...overrides,
  };
}

function makeEngine(parameters: readonly ParameterDef[]): TransactionEngine
{
  return new TransactionEngine({
    manifest: manifestWith(parameters),
    artwork: ARTWORK,
    preview: null,
    references: {},
  });
}

describe("declarative parameter definitions", () => {
  it("enforces typed boundaries and explicit numeric coercion", () => {
    const color = parameter({});
    expect(ParameterValueCoercion.coerce(color, "#112233")).toBe("#112233");
    expect(() => ParameterValueCoercion.coerce(color, "red")).toThrow(/color/);

    const opacity = parameter({
      id: "opacity",
      name: "Opacity",
      kind: "opacity",
      default: 0.5,
      constraints: { min: 0, max: 1, step: 0.25 },
      bindings: [{ kind: "attribute", element: "palm", attribute: "opacity" }],
    });

    expect(ParameterValueCoercion.coerce(opacity, "0.75")).toBe(0.75);
    expect(() => ParameterValueCoercion.coerce(opacity, 1.01)).toThrow(/invalid/);
    expect(() => ParameterValueCoercion.coerce(opacity, 0.6)).toThrow(/step/);

    const number = parameter({
      id: "scale",
      name: "Scale",
      kind: "number",
      default: 1,
      constraints: { min: 0.5, max: 2 },
      bindings: [{ kind: "transform", element: "hand", rule: "scale-x" }],
    });

    expect(ParameterValueCoercion.coerce(number, 2)).toBe(2);
    expect(() => ParameterValueCoercion.coerce(number, 2.1)).toThrow(/above max/);

    const boolean = parameter({
      id: "visible",
      name: "Visible",
      kind: "boolean",
      default: true,
      bindings: [{ kind: "attribute", element: "hand", attribute: "display" }],
    });

    expect(ParameterValueCoercion.coerce(boolean, "false")).toBe(false);
    expect(() => ParameterValueCoercion.coerce(boolean, "yes")).toThrow(/boolean/);

    const enumParameter = parameter({
      id: "mode",
      name: "Mode",
      kind: "enum",
      default: "inline",
      constraints: { options: ["inline", "none"] },
      bindings: [{ kind: "attribute", element: "hand", attribute: "display" }],
    });

    expect(ParameterValueCoercion.coerce(enumParameter, "none")).toBe("none");
    expect(() => ParameterValueCoercion.coerce(enumParameter, "url(https://evil)")).toThrow(/invalid/);
    expect(() => ParameterValueCoercion.coerce(parameter({ kind: "enum", default: "inline" }), "inline")).toThrow(/options/);
  });

  it("applies allowlisted style and transform bindings", () => {
    const engine = makeEngine([]);

    LayerOperations.defineParameters(engine, "hand", [
      parameter({
        id: "scale",
        name: "Scale",
        kind: "number",
        default: 1,
        bindings: [{ kind: "transform", element: "hand", rule: "scale-x" }],
      }),
      parameter({
        id: "opacity",
        name: "Opacity",
        kind: "opacity",
        default: 0.5,
        bindings: [{ kind: "style", element: "palm", property: "opacity" }],
      }),
    ]);

    expect(engine.artwork).toContain('transform="scale(1 1)"');
    expect(engine.artwork).toContain('style="stroke-width:2;--editor-note:keep;opacity:0.5"');

    LayerOperations.setParameter(engine, "hand", "scale", 2);
    expect(engine.artwork).toContain('transform="scale(2 1)"');
  });

  it("rejects unsafe selectors, event attributes, and out-of-subtree targets", () => {
    const engine = makeEngine([
      parameter({
        bindings: [{ kind: "attribute", element: "palm", attribute: "fill" }],
      }),
    ]);

    expect(() =>
      LayerOperations.defineParameters(engine, "hand", [
        parameter({ bindings: [{ kind: "attribute", element: "#palm", attribute: "fill" }] }),
      ])
    ).toThrow(/selector|stable id/);

    expect(() =>
      LayerOperations.defineParameters(engine, "hand", [
        parameter({ bindings: [{ kind: "attribute", element: "palm", attribute: "onclick" }] }),
      ])
    ).toThrow(/allowlist/);

    expect(() =>
      LayerOperations.defineParameters(engine, "hand", [
        parameter({ bindings: [{ kind: "attribute", element: "outside", attribute: "fill" }] }),
      ])
    ).toThrow(/inside layer/);

    expect(engine.revision).toBe(1);
  });

  it("applies all bindings atomically and isolates sibling parameters", () => {
    const engine = makeEngine([
      parameter({
        bindings: [
          { kind: "attribute", element: "palm", attribute: "fill" },
          { kind: "attribute", element: "finger", attribute: "fill" },
        ],
      }),
      parameter({
        id: "nail-color",
        name: "Nail color",
        default: "#ffffff",
        bindings: [{ kind: "attribute", element: "nail", attribute: "fill" }],
      }),
    ]);

    LayerOperations.setParameter(engine, "hand", "skin-color", "#aa7733");
    expect(engine.artwork).toContain('id="palm" d="M0 0" fill="#aa7733"');
    expect(engine.artwork).toContain('id="finger" d="M0 0" fill="#aa7733"');
    expect(engine.artwork).toContain('id="nail" d="M0 0" fill="#ffffff"');
    expect(engine.undoEntries()).toHaveLength(1);

    LayerOperations.setParameter(engine, "hand", "nail-color", "#ff00ff");
    expect(engine.artwork).toContain('id="nail" d="M0 0" fill="#ff00ff"');
    expect(engine.artwork).toContain('id="palm" d="M0 0" fill="#aa7733"');

    engine.undo();
    expect(engine.artwork).toContain('id="nail" d="M0 0" fill="#ffffff"');
    expect(engine.artwork).toContain('id="palm" d="M0 0" fill="#aa7733"');
    engine.undo();
    expect(engine.artwork).toContain('id="palm" d="M0 0" fill="#e8b08a"');
    expect(engine.artwork).toContain('id="finger" d="M0 0" fill="#e8b08a"');
  });

  it("reports mixed current values across one parameter's bindings", () => {
    const color = parameter({
      bindings: [
        { kind: "attribute", element: "palm", attribute: "fill" },
        { kind: "attribute", element: "finger", attribute: "fill" },
      ],
    });

    const artwork = SvgTreeParser.parse(ARTWORK.replace('id="finger" d="M0 0" fill="#e8b08a"', 'id="finger" d="M0 0" fill="#000000"'));

    expect(BindingApplication.inspect(artwork, "hand", color)).toEqual({
      status: "mixed",
      values: ["#e8b08a", "#000000"],
    });
  });

  it("reports broken bindings after a stable layer replacement", () => {
    const engine = makeEngine([
      parameter({ bindings: [{ kind: "attribute", element: "nail", attribute: "fill" }] }),
    ]);

    LayerOperations.replaceArtwork(engine, "hand", '<g data-nosvg-id="hand" id="hand"><path id="palm" d="M0 0"/></g>');

    expect(engine.parameterDiagnostics()).toEqual([
      expect.objectContaining({
        layerId: "hand",
        parameterId: "skin-color",
        element: "nail",
        code: "broken_binding",
      }),
    ]);

    expect(ParameterBindingValidator.findBrokenBindings(engine.manifest, engine.treeState().artwork)).toHaveLength(1);
  });

  it("uses the same validator for AI-created definitions and supports text bindings", () => {
    const engine = makeEngine([]);

    const text = parameter({
      id: "caption",
      name: "Caption",
      kind: "text",
      default: "Hello",
      bindings: [{ kind: "text", element: "label" }],
    });

    expect(() =>
      LayerOperations.defineParameters(engine, "hand", [parameter({ bindings: [{ kind: "attribute", element: "outside", attribute: "fill" }] })], { source: "ai", idempotencyId: "invalid-param" })
    )
      .toThrow(OperationError);

    LayerOperations.defineParameters(engine, "hand", [text], {
      source: "ai",
      idempotencyId: "text-param",
    });

    LayerOperations.setParameter(engine, "hand", "caption", "Updated", {
      source: "ai",
      idempotencyId: "text-value",
    });

    expect(engine.artwork).toContain('<text id="label">Updated</text>');
    expect(engine.manifest.layers.hand?.params?.[0]?.name).toBe("Caption");
  });

  it("rejects style geometry and number-via-style to match the native allowlist", () => {
    const styleGeometry = parameter({
      id: "bad-style",
      name: "Bad style",
      kind: "number",
      default: 1,
      bindings: [{ kind: "style", element: "palm", property: "x" }],
    });

    expect(() => ParameterDefinitionValidator.validateDefinition(styleGeometry)).toThrow(/allowlist/);

    const numberViaStyle = parameter({
      id: "number-style",
      name: "Number style",
      kind: "number",
      default: 10,
      bindings: [{ kind: "style", element: "palm", property: "opacity" }],
    });

    const engine = makeEngine([]);
    expect(() => LayerOperations.defineParameters(engine, "hand", [numberViaStyle])).toThrow(/numeric SVG attribute or transform/);
  });

  it("preserves definitions, current values and visuals across save/reopen", () => {
    const engine = makeEngine([
      parameter({
        bindings: [
          { kind: "attribute", element: "palm", attribute: "fill" },
          { kind: "attribute", element: "finger", attribute: "fill" },
        ],
      }),
      parameter({
        id: "clamped-opacity",
        name: "Clamped opacity",
        kind: "opacity",
        default: 0.5,
        constraints: { min: 0, max: 1, clamp: true },
        bindings: [{ kind: "attribute", element: "palm", attribute: "opacity" }],
      }),
    ]);

    LayerOperations.setParameter(engine, "hand", "skin-color", "#aa7733");
    LayerOperations.setParameter(engine, "hand", "clamped-opacity", 1.5);

    const savedManifest = engine.manifest;
    const savedArtwork = engine.artwork;
    expect(savedManifest.layers.hand?.params?.[0]?.current).toBe("#aa7733");
    expect(savedManifest.layers.hand?.params?.[1]?.current).toBe(1);
    expect(savedArtwork).toContain('id="palm" d="M0 0" fill="#aa7733"');

    const reopenedTree = SvgTreeParser.parse(savedArtwork);
    expect(() => ParameterBindingValidator.validateDocumentBindings(savedManifest, reopenedTree)).not.toThrow();

    const reopened = new TransactionEngine({
      manifest: JSON.parse(JSON.stringify(savedManifest)) as NoSvgManifest,
      artwork: savedArtwork,
      preview: null,
      references: {},
    });

    expect(reopened.manifest.layers.hand?.params?.[0]?.current).toBe("#aa7733");
    expect(reopened.manifest.layers.hand?.params?.[1]?.current).toBe(1);
    expect(reopened.artwork).toContain('id="palm" d="M0 0" fill="#aa7733"');
    expect(reopened.artwork).toContain('id="finger" d="M0 0" fill="#aa7733"');
  });

  it("accepts the extended binding vocabulary and keeps enums on keyword attributes", () => {
    const tree = SvgTreeParser.parse(ARTWORK);

    const accepted = [
      parameter({ id: "outline", kind: "number", default: 2, bindings: [{ kind: "attribute", element: "palm", attribute: "stroke-width" }] }),
      parameter({ id: "glow", kind: "color", bindings: [{ kind: "attribute", element: "palm", attribute: "flood-color" }] }),
      parameter({ id: "stop-alpha", kind: "opacity", default: 1, bindings: [{ kind: "attribute", element: "palm", attribute: "stop-opacity" }] }),
      parameter({ id: "caps", kind: "enum", default: "round", constraints: { options: ["butt", "round"] }, bindings: [{ kind: "style", element: "palm", property: "stroke-linecap" }] }),
    ];

    expect(() => ParameterBindingValidator.validateBindings("hand", accepted, tree)).not.toThrow();

    const enumOnGeometry = parameter({ id: "x-choice", kind: "enum", default: "1", constraints: { options: ["1", "2"] }, bindings: [{ kind: "attribute", element: "palm", attribute: "x" }] });

    expect(() => ParameterBindingValidator.validateBindings("hand", [enumOnGeometry], tree)).toThrow(/enum parameters can only bind to keyword attributes/);
  });

  it("rewrites only the angle of a pivoted rotate", () => {
    const engine = new TransactionEngine({
      manifest: manifestWith([parameter({ id: "tilt", kind: "number", default: 10, bindings: [{ kind: "transform", element: "finger", rule: "rotate" }] })]),
      artwork: ARTWORK.replace('<path id="finger"', '<path id="finger" transform="translate(4 0) rotate(10 50 60)"'),
      preview: null,
      references: {},
    });

    engine.submit({ source: "human", baseRevision: engine.revision, operations: [{ type: "set_parameter", layerId: "hand", parameterId: "tilt", value: 45 }] });

    expect(engine.artwork).toContain('transform="translate(4 0) rotate(45 50 60)"');
  });
});
