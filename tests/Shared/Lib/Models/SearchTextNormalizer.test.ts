import { describe, expect, it } from "vitest";

import { SearchTextNormalizer } from "@/Shared/Lib/Models/SearchTextNormalizer";

describe("Home search normalization", () => {
  it("normalizes Unicode compatibility forms, whitespace and case without changing display data", () => {
    expect(SearchTextNormalizer.normalize("  Ｐроект\tИконки  ")).toBe("pроект иконки");
    expect(SearchTextNormalizer.searchableText("Дом.NOSVG", "  Большой  дом ")).toBe("дом.nosvg большой дом");
  });

  it("uses Unicode default case folding instead of a locale-specific mapping", () => {
    expect(SearchTextNormalizer.normalize("IKON")).toBe("ikon");
    expect(SearchTextNormalizer.normalize("ДОМ")).toBe("дом");
  });
});
