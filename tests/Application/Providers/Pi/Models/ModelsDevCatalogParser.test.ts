import { describe, expect, it } from "vitest";

import { ModelsDevCatalogParser } from "@/Application/Providers/Pi/Models/ModelsDevCatalogParser";

const OPENCODE_GO = new Set(["opencode-go"]);

describe("ModelsDevCatalogParser", () => {
  it("keeps the requested providers and consumes only the supported fields", () => {
    const catalog = ModelsDevCatalogParser.parse(
      JSON.stringify({
        "opencode-go": {
          id: "opencode-go",
          models: {
            "mimo-v2.6-flash": {
              id: "mimo-v2.6-flash",
              name: "MiMo-V2.6-Flash",
              description: "ignored",
              reasoning: true,
              reasoning_options: [{ type: "toggle" }, { type: "effort", values: ["low", "high", "max"] }],
              modalities: { input: ["text", "image", "audio"], output: ["text"] },
              limit: { context: 1048576, output: 131072 },
              cost: { input: 0.14 },
            },
            "glm-5": {
              name: "GLM-5",
              reasoning: false,
              modalities: { input: ["text"] },
              limit: { context: 202752, output: 32768 },
            },
          },
        },
        "some-other-provider": { models: { "x": { name: "X" } } },
      }),
      OPENCODE_GO,
    );

    expect([...catalog.keys()]).toEqual(["opencode-go"]);

    expect(catalog.get("opencode-go")?.get("mimo-v2.6-flash")).toEqual({
      name: "MiMo-V2.6-Flash",
      reasoning: true,
      reasoningLevels: ["off", "low", "high", "max"],
      contextWindow: 1048576,
      maxOutputTokens: 131072,
      imageInput: true,
    });

    expect(catalog.get("opencode-go")?.get("glm-5")).toEqual({
      name: "GLM-5",
      reasoning: false,
      reasoningLevels: null,
      contextWindow: 202752,
      maxOutputTokens: 32768,
      imageInput: false,
    });
  });

  it("returns an empty catalog for malformed or non-object payloads", () => {
    expect(ModelsDevCatalogParser.parse("{ not json", OPENCODE_GO).size).toBe(0);
    expect(ModelsDevCatalogParser.parse("[]", OPENCODE_GO).size).toBe(0);
    expect(ModelsDevCatalogParser.parse("null", OPENCODE_GO).size).toBe(0);
    expect(ModelsDevCatalogParser.parse('"text"', OPENCODE_GO).size).toBe(0);
    expect(ModelsDevCatalogParser.parse("", OPENCODE_GO).size).toBe(0);
  });

  it("skips unknown shapes, missing models and non-numeric limits", () => {
    const catalog = ModelsDevCatalogParser.parse(
      JSON.stringify({
        "opencode-go": {
          models: {
            "good": { name: "Good", limit: { context: "1048576", output: 0 }, modalities: { input: ["text", 7, "image"] } },
            "bad-shape": "nope",
            "empty": {},
          },
        },
        "opencode": { models: { "hidden": { name: "Hidden" } } },
      }),
      OPENCODE_GO,
    );

    const models = catalog.get("opencode-go");
    expect(catalog.has("opencode")).toBe(false);
    expect([...models?.keys() ?? []]).toEqual(["good", "empty"]);

    expect(models?.get("good")).toEqual({
      name: "Good",
      reasoning: false,
      reasoningLevels: null,
      contextWindow: null,
      maxOutputTokens: null,
      imageInput: true,
    });

    expect(models?.get("empty")).toEqual({
      name: null,
      reasoning: false,
      reasoningLevels: null,
      contextWindow: null,
      maxOutputTokens: null,
      imageInput: false,
    });
  });

  it("drops blank names and ignores a provider listed without a models object", () => {
    const catalog = ModelsDevCatalogParser.parse(
      JSON.stringify({
        "opencode-go": { name: "OpenCode Go", models: { "m": { name: "   " } } },
      }),
      OPENCODE_GO,
    );

    expect(catalog.get("opencode-go")?.get("m")?.name).toBeNull();
    expect(ModelsDevCatalogParser.parse(JSON.stringify({ "opencode-go": { models: "nope" } }), OPENCODE_GO).size).toBe(0);
  });
});
