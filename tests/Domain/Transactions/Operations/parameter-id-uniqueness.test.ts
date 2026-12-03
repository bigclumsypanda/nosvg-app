import { describe, expect, it } from "vitest";

import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";
import { ParameterIdScope } from "@/Domain/Parameters/Models/ParameterIdScope";
import type { DocumentState } from "@/Domain/Transactions/Operations/Interfaces/DocumentState";
import { OperationApplier } from "@/Domain/Transactions/Operations/Models/OperationApplier";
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

function glassParam(id: string): ParameterDef
{
  return {
    id,
    name: "Glass",
    kind: "color",
    default: "#A8D8EA",
    bindings: [{ kind: "attribute", element: "window-glass", attribute: "fill" }],
  };
}

function allParamIds(state: DocumentState): string[]
{
  return Object.values(state.manifest.layers).flatMap((layer) => (layer.params ?? []).map((param) => param.id));
}

describe("parameter id uniqueness across the manifest", () => {
  it("duplicate_layer remaps parameter ids so the copy never collides", () => {
    const next = OperationApplier.applyAll(engineState(), [{ type: "duplicate_layer", sourceId: "door", newId: "door-2" }]);
    const ids = allParamIds(next);

    expect(new Set(ids).size).toBe(ids.length);

    const cloneIds = (next.manifest.layers["door-2"]?.params ?? []).map((param) => param.id);

    expect(cloneIds).toHaveLength(2);
    expect(cloneIds).not.toContain("door-color");
    expect(cloneIds).not.toContain("door-opacity");
    expect((next.manifest.layers["door"]?.params ?? []).map((param) => param.id)).toEqual(["door-color", "door-opacity"]);

    for (const param of next.manifest.layers["door-2"]?.params ?? []) {
      for (const binding of param.bindings) {
        expect(binding.element).not.toBe("door-panel");
      }
    }

    expect(ParameterIdScope.findDuplicates(next.manifest)).toEqual([]);
  });

  it("set_parameter_definitions rejects an id owned by another layer", () => {
    expect(() =>
      OperationApplier.applyAll(engineState(), [
        { type: "set_parameter_definitions", layerId: "windows", parameters: [glassParam("door-color")] },
      ])
    ).toThrow(/already used on layer 'door'.*rename the new parameter/s);
  });

  it("set_parameter_definitions rejects a twice-declared id in one commit", () => {
    expect(() =>
      OperationApplier.applyAll(engineState(), [
        { type: "set_parameter_definitions", layerId: "windows", parameters: [glassParam("glass-a"), glassParam("glass-a")] },
      ])
    ).toThrow(/declared twice/);
  });

  it("set_parameter_definitions still replaces same-layer ids", () => {
    const next = OperationApplier.applyAll(engineState(), [
      {
        type: "set_parameter_definitions",
        layerId: "door",
        parameters: [{ ...glassParam("door-color"), bindings: [{ kind: "attribute", element: "door-panel", attribute: "fill" }] }],
      },
    ]);

    expect((next.manifest.layers["door"]?.params ?? []).map((param) => param.id)).toEqual(["door-color"]);
  });
});
