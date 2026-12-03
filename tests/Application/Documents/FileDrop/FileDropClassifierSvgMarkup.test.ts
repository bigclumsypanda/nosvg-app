import { describe, expect, it } from "vitest";

import { FileDropClassifier } from "@/Application/Documents/FileDrop/FileDropClassifier";

describe("FileDropClassifier.isSvgMarkup", () => {
  it("recognizes SVG code as editors copy it to the clipboard", () => {
    expect(FileDropClassifier.isSvgMarkup('<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>')).toBe(true);
    expect(FileDropClassifier.isSvgMarkup('﻿<?xml version="1.0" encoding="UTF-8"?>\n<!-- Generator: Inkscape -->\n<!DOCTYPE svg>\n<svg>\n</svg>')).toBe(true);
    expect(FileDropClassifier.isSvgMarkup('  \n<SVG width="10"></SVG>')).toBe(true);
  });

  it("rejects ordinary text and look-alikes", () => {
    expect(FileDropClassifier.isSvgMarkup("hello <svg>")).toBe(false);
    expect(FileDropClassifier.isSvgMarkup("<svgx></svgx>")).toBe(false);
    expect(FileDropClassifier.isSvgMarkup('<?xml version="1.0"?><html></html>')).toBe(false);
    expect(FileDropClassifier.isSvgMarkup("")).toBe(false);
  });
});
