import { describe, expect, it } from "vitest";

import type { McpImageSource } from "@/Application/Mcp/Interfaces/McpImageSource";
import { McpImageArguments } from "@/Application/Mcp/Models/McpImageArguments";
import type { McpImageOrigin } from "@/Application/Mcp/Types/McpImageOrigin";

function source(asked: McpImageOrigin[]): McpImageSource
{
  return {
    image: (origin) => {
      asked.push(origin);

      return Promise.resolve({ bytes: new Uint8Array([1, 2, 3]), mediaType: "image/png" });
    },
  };
}

const ELEVENLABS_LIKE = {
  type: "object",
  properties: {
    prompt: { type: "string" },
    images: {
      type: "array",
      items: { type: "object", properties: { type: { type: "string" }, content_base64: { type: "string" }, mime_type: { type: "string" } } },
    },
    image: { type: "string", description: "Input image as a URL or data URL." },
  },
};

describe("McpImageArguments", () => {
  it("puts each referenced picture where the reference stood, in the form the field or ?as= asks for, reading it once", async () => {
    const asked: McpImageOrigin[] = [];

    const sent = await McpImageArguments.expand(
      {
        prompt: "make it night",
        image: "nosvg-image:render/frame-1/sky",
        images: [{ type: "inline_base64", content_base64: "nosvg-image:file/f0123456789ab", mime_type: "nosvg-image:file/f0123456789ab?as=mime" }],
      },
      ELEVENLABS_LIKE,
      source(asked),
    );

    expect(sent).toEqual({
      prompt: "make it night",
      image: "data:image/png;base64,AQID",
      images: [{ type: "inline_base64", content_base64: "AQID", mime_type: "image/png" }],
    });

    expect(asked).toEqual([{ kind: "render", frameId: "frame-1", layerId: "sky" }, { kind: "file", fileId: "f0123456789ab" }]);
  });

  it("refuses a malformed reference, and any reference without an open project, before anything is sent", async () => {
    await expect(McpImageArguments.expand({ image: "nosvg-image:file/f1?as=png" }, ELEVENLABS_LIKE, source([]))).rejects.toThrow("as must be one of");
    await expect(McpImageArguments.expand({ image: "nosvg-image:layer/x" }, ELEVENLABS_LIKE, source([]))).rejects.toThrow("not a NoSVG picture reference");
    await expect(McpImageArguments.expand({ image: "nosvg-image:file/f1" }, ELEVENLABS_LIKE, null)).rejects.toThrow("only while their project is open");
  });

  it("leaves arguments without references as they are", async () => {
    const args = { prompt: "a fox" };

    expect(await McpImageArguments.expand(args, ELEVENLABS_LIKE, null)).toBe(args);
  });

  it("checks what is sent against the server's own schema once the pictures are in", async () => {
    const strict = { type: "object", properties: { image: { type: "string", anyOf: [{ pattern: "^data:image/" }, { pattern: "^https://" }] } } };

    expect(await McpImageArguments.expand({ image: "nosvg-image:file/f0123456789ab" }, strict, source([]))).toEqual({ image: "data:image/png;base64,AQID" });
    const refusal = await McpImageArguments.expand({ image: "nosvg-image:file/f0123456789ab?as=base64", other: "nosvg-image:file/f0123456789ab" }, strict, source([])).catch((error: unknown) => error);

    expect(refusal).toBeInstanceOf(Error);
    expect(String(refusal)).toContain("do not fit the tool's schema");
    expect(String(refusal)).toContain("image");
    expect(String(refusal)).not.toContain("AQID");
  });
});
