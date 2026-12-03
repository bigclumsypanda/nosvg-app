import { describe, expect, it } from "vitest";

import { PiToolArgumentNormalizer } from "@/Application/Agents/Pi/Models/PiToolArgumentNormalizer";

const SCHEMA = {
  type: "object",
  properties: {
    layerId: { type: "string" },
    parentId: { type: ["string", "null"] },
    parameters: { type: "array" },
    attributes: { type: "object" },
    svg: { type: "string" },
  },
  required: ["layerId"],
  additionalProperties: false,
};

describe("PiToolArgumentNormalizer", () => {
  it("drops runtime-owned bookkeeping fields the model was told not to send", () => {
    const normalized = PiToolArgumentNormalizer.normalize({ layerId: "door", baseRevision: 3, operationId: "op-x", expected_revision: 1 }, SCHEMA);

    expect(normalized).toEqual({ layerId: "door" });
  });

  it("maps snake_case and kebab-case names onto schema properties", () => {
    const normalized = PiToolArgumentNormalizer.normalize({ layer_id: "door", "parent-id": null }, SCHEMA);

    expect(normalized).toEqual({ layerId: "door", parentId: null });
  });

  it("keeps the exact key when both spellings are sent", () => {
    const normalized = PiToolArgumentNormalizer.normalize({ layerId: "exact", layer_id: "alias" }, SCHEMA);

    expect(normalized).toEqual({ layerId: "exact" });
  });

  it("drops keys the schema does not know", () => {
    const normalized = PiToolArgumentNormalizer.normalize({ layerId: "door", colour: "red" }, SCHEMA);

    expect(normalized).toEqual({ layerId: "door" });
  });

  it("parses JSON strings only where the schema expects an array or object", () => {
    const normalized = PiToolArgumentNormalizer.normalize({
      layerId: "door",
      parameters: '[{"id":"door-color"}]',
      attributes: '{"fill":"#FF0000"}',
      svg: "[not parsed]",
    }, SCHEMA);

    expect(normalized).toEqual({
      layerId: "door",
      parameters: [{ id: "door-color" }],
      attributes: { fill: "#FF0000" },
      svg: "[not parsed]",
    });
  });

  it("leaves malformed or mismatched JSON strings for schema validation to report", () => {
    const normalized = PiToolArgumentNormalizer.normalize({ layerId: "door", parameters: '{"id":1}', attributes: "{broken" }, SCHEMA);

    expect(normalized).toEqual({ layerId: "door", parameters: '{"id":1}', attributes: "{broken" });
  });

  it("passes non-object arguments through unchanged", () => {
    expect(PiToolArgumentNormalizer.normalize("oops", SCHEMA)).toBe("oops");
    expect(PiToolArgumentNormalizer.normalize(null, SCHEMA)).toBeNull();
  });
});
