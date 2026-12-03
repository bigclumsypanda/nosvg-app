import { describe, expect, it } from "vitest";

import { BrowserFileDropReader } from "@/Application/Documents/FileDrop/BrowserFileDropReader";
import { FileDropClassifier } from "@/Application/Documents/FileDrop/FileDropClassifier";
import { FileDropNaming } from "@/Application/Documents/FileDrop/FileDropNaming";

describe("file drop classification", () => {
  it("routes known document extensions without reading their contents", () => {
    expect(FileDropClassifier.classify({ name: "asset.NOSVG", content: "not svg" })).toBe("nosvg");
    expect(FileDropClassifier.classify({ name: "drawing.svg" })).toBe("svg");
  });

  it("recognizes extensionless browser SVG content", () => {
    expect(FileDropClassifier.classify({ name: "download", content: "  <svg/>" })).toBe("svg");
    expect(FileDropClassifier.classify({ name: "download", mimeType: "image/svg+xml" })).toBe("svg");
  });

  it("only classifies supported reference images, leaving target policy to orchestration", () => {
    expect(FileDropClassifier.classify({ name: "reference.webp" })).toBe("reference-image");
    expect(FileDropClassifier.classify({ name: "archive.zip" })).toBe("unsupported");
  });

  it("classifies a file rejected by the browser size guard as unsupported", () => {
    expect(FileDropClassifier.classify({
      name: "large.svg",
      error: "SVG exceeds the size limit",
    })).toBe("unsupported");
  });

  it("does not read browser SVG content after the size guard rejects it", async () => {
    let readCount = 0;

    const file = {
      name: "large.svg",
      type: "image/svg+xml",
      size: 16 * 1024 * 1024 + 1,
      text: () => {
        readCount += 1;

        return Promise.resolve("<svg/>");
      },
    } as unknown as File;

    const [input] = await BrowserFileDropReader.read([file]);

    expect(input?.error).toContain("size limit");
    expect(readCount).toBe(0);
  });

  it("preserves deterministic order while removing duplicate drop entries", () => {
    const inputs = [
      { path: "/tmp/first.nosvg", name: "first.nosvg" },
      { path: "/tmp/first.nosvg", name: "first.nosvg" },
      { path: "/tmp/second.svg", name: "second.svg" },
    ] as const;

    expect(FileDropClassifier.classifyMany(FileDropClassifier.deduplicate(inputs)).map((item) => item.name)).toEqual([
      "first.nosvg",
      "second.svg",
    ]);
  });

  it("extracts basenames identically for posix and windows drop paths", () => {
    expect(FileDropNaming.baseNameOf("/tmp/house.nosvg")).toBe("house.nosvg");
    expect(FileDropNaming.baseNameOf("C:\\Users\\me\\house.nosvg")).toBe("house.nosvg");
  });
});
