import { describe, expect, it } from "vitest";

import { SvgManagedIdAllocator } from "@/Application/Documents/Import/SvgManagedIdAllocator";
import { CyrillicTransliterator } from "@/Shared/Language/Models/CyrillicTransliterator";

describe("CyrillicTransliterator", () => {
  it("spells Cyrillic in Latin, keeping case and other characters", () => {
    expect(CyrillicTransliterator.transliterate("Колпак 2 и Hat")).toBe("Kolpak 2 i Hat");
  });

  it("gives imported Cyrillic layer names readable ids instead of a bare 'layer'", () => {
    expect(SvgManagedIdAllocator.allocateManagedId("Задний фонарь", new Set())).toBe("zadniy-fonar");
  });
});
