import { describe, expect, it } from "vitest";

import { McpJsonSchemaValidator } from "@/Application/Mcp/Models/McpJsonSchemaValidator";

describe("McpJsonSchemaValidator", () => {
  it("accepts a plain object input schema", () => {
    const result = McpJsonSchemaValidator.check({
      type: "object",
      properties: { query: { type: "string" }, limit: { type: "integer" } },
      required: ["query"],
      additionalProperties: false,
    });

    expect(result.supported).toBe(true);
    expect(result.problems).toEqual([]);
  });

  it("rejects $ref and other constructs Pi cannot validate", () => {
    const result = McpJsonSchemaValidator.check({
      type: "object",
      properties: { node: { $ref: "#/$defs/node" }, extra: { patternProperties: {} } },
      $defs: { node: { type: "object" } },
    });

    expect(result.supported).toBe(false);
    expect(result.problems.map((problem) => problem.path)).toEqual(expect.arrayContaining(["$.$defs", "$.properties.node.$ref", "$.properties.extra.patternProperties"]));
  });

  it("rejects a non-object schema outright", () => {
    expect(McpJsonSchemaValidator.check("nope").supported).toBe(false);
    expect(McpJsonSchemaValidator.check([{ type: "object" }]).supported).toBe(false);
  });

  it("rejects schemas nested beyond the depth budget", () => {
    let deep: Record<string, unknown> = { type: "object" };

    for (let index = 0; index < 20; index += 1) {
      deep = { type: "object", properties: { [`level${index}`]: deep } };
    }

    expect(McpJsonSchemaValidator.check(deep).supported).toBe(false);
  });
});
