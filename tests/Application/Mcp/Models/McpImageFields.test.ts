import { type Tool, validateToolArguments } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";

import { McpImageFields } from "@/Application/Mcp/Models/McpImageFields";

describe("McpImageFields", () => {
  it("names the fields that take a picture, with the form each wants (a generic file field is left to the agent)", () => {
    const hint = McpImageFields.describe({
      type: "object",
      properties: {
        prompt: { type: "string", description: "Describe the image to make" },
        image_size: { type: "string" },
        image_url: { type: "string" },
        data: { type: "string", description: "Complete file contents as base64." },
        references: {
          type: "array",
          items: { type: "object", properties: { content_base64: { type: "string" }, mime_type: { type: "string" }, asset_id: { type: "string" } } },
        },
        upload: { type: "string", "x-mcp-file": { accept: ["image/png"] } },
      },
    });

    expect(hint).toBe("NoSVG pictures (nosvg-image:…) go in: image_url; references[].content_base64 ?as=base64; references[].mime_type ?as=mime; upload.");
  });

  it("says nothing for a tool without picture fields", () => {
    expect(McpImageFields.describe({ type: "object", properties: { query: { type: "string", description: "Search the web for images" }, count: { type: "integer" } } })).toBeNull();
  });

  it("advertises picture fields without the constraints a reference cannot meet, so the model's call passes validation", () => {
    const strict = {
      type: "object",
      properties: {
        prompt: { type: "string", maxLength: 10 },
        image: { type: "string", anyOf: [{ pattern: "^data:image/" }, { pattern: "^https://" }], description: "Input image" },
        mime_type: { type: "string", enum: ["image/png", "image/jpeg"] },
      },
      required: ["image"],
    };

    const advertised = McpImageFields.acceptingReferences(strict);
    const tool = (parameters: Readonly<Record<string, unknown>>): Tool => ({ name: "edit", description: "", parameters: parameters });
    const call = { type: "toolCall" as const, id: "1", name: "edit", arguments: { image: "nosvg-image:file/f0123456789ab", mime_type: "nosvg-image:file/f0123456789ab?as=mime" } };

    expect(() => {
      validateToolArguments(tool(strict), call);
    }).toThrow();

    expect(() => {
      validateToolArguments(tool(advertised), call);
    }).not.toThrow();

    expect(advertised).toMatchObject({ properties: { prompt: { maxLength: 10 } } });
    expect((advertised["properties"] as Record<string, unknown>)["image"]).toEqual({ type: "string", description: "Input image" });
  });
});
