import { describe, expect, it } from "vitest";

import { ToolIoSanitizer } from "@/Application/Agents/Tools/ToolIoSanitizer";

describe("ToolIoSanitizer image previews", () => {
  it("keeps a bounded render_layer PNG for the visual chat transcript", () => {
    expect(ToolIoSanitizer.imagePreviewFromToolData("render_layer", {
      layerId: "hero",
      image: { mediaType: "image/png", dataBase64: "iVBORw0KGgo=", width: 320, height: 180 },
    })).toEqual({
      mediaType: "image/png",
      dataBase64: "iVBORw0KGgo=",
      width: 320,
      height: 180,
      layerId: "hero",
    });
  });

  it("rejects previews from other tools and malformed image payloads", () => {
    const data = {
      layerId: "hero",
      image: { mediaType: "image/png", dataBase64: "not a data url!", width: 320, height: 180 },
    };

    expect(ToolIoSanitizer.imagePreviewFromToolData("read_document", data)).toBeUndefined();
    expect(ToolIoSanitizer.imagePreviewFromToolData("render_layer", data)).toBeUndefined();
  });

  it("reports the fitted logical size in the preview", () => {
    expect(ToolIoSanitizer.imagePreviewFromToolData("render_layer", {
      layerId: "hero",
      requestedDimensions: { width: 512, height: 240 },
      image: { mediaType: "image/png", dataBase64: "iVBORw0KGgo=", width: 768, height: 480 },
    })).toMatchObject({ width: 512, height: 240, layerId: "hero" });
  });

  it("falls back to the image size without reported logical dimensions", () => {
    expect(ToolIoSanitizer.imagePreviewFromToolData("render_layer", {
      layerId: "hero",
      requestedDimensions: { width: 0, height: -5 },
      image: { mediaType: "image/png", dataBase64: "iVBORw0KGgo=", width: 320, height: 180 },
    })).toMatchObject({ width: 320, height: 180 });
  });
});

describe("ToolIoSanitizer picture previews", () => {
  const PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

  it("shows a magnified picture with where the magnifier looked, and a reference only when magnified", () => {
    const magnified = { name: "storefront.png", region: { x: 1430, y: 700, width: 140, height: 115 }, zoom: 7.31, image: { mediaType: "image/png", dataBase64: PIXEL } };

    expect(ToolIoSanitizer.imagePreviewFromToolData("read_project_file", magnified)).toMatchObject({ width: 1, height: 1, layerId: "storefront.png @ 1430, 700, 140×115 ×7.31" });
    expect(ToolIoSanitizer.imagePreviewFromToolData("get_reference", magnified)).toMatchObject({ layerId: expect.stringContaining("×7.31") as unknown });
    expect(ToolIoSanitizer.imagePreviewFromToolData("get_reference", { name: "Cat", image: { mediaType: "image/png", dataBase64: PIXEL } })).toBeUndefined();
  });
});

describe("ToolIoSanitizer compact payloads", () => {
  it("omits sensitive fields and their names from transcript output", () => {
    expect(ToolIoSanitizer.compactToolPayload({
      name: "Cat style",
      image: { mediaType: "image/png", dataBase64: "iVBORw0KGgo=" },
      authorization: "Bearer secret",
    })).toBe('{"name":"Cat style","image":{"mediaType":"image/png"}}');
  });
});
