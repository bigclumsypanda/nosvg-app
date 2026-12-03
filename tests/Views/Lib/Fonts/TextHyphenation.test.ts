import { describe, expect, it } from "vitest";

import { TextHyphenation } from "@/Views/Lib/Fonts/TextHyphenation";

describe("TextHyphenation", () => {
  it("splits Ukrainian, Russian and English words with their own patterns", () => {
    expect(TextHyphenation.syllables("позиціях").join("|")).toBe("по|зи|ці|ях");
    expect(TextHyphenation.syllables("объявление").length).toBeGreaterThan(1);
    expect(TextHyphenation.syllables("beautiful").join("|")).toBe("beau|ti|ful");
  });

  it("keeps words it has no patterns for whole", () => {
    expect(TextHyphenation.syllables("2026")).toEqual(["2026"]);
  });
});
