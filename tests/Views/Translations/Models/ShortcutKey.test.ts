import { describe, expect, it } from "vitest";

import { ShortcutKey } from "@/Views/Translations/Models/ShortcutKey";

describe("ShortcutKey", () => {
  it("keeps a Latin key as typed, including layouts that move letters", () => {
    expect(ShortcutKey.of({ key: "Z", code: "KeyZ" })).toBe("z");
    expect(ShortcutKey.of({ key: "z", code: "KeyW" })).toBe("z");
  });

  it("falls back to the physical letter on a non-Latin layout", () => {
    expect(ShortcutKey.of({ key: "я", code: "KeyZ" })).toBe("z");
    expect(ShortcutKey.of({ key: "М", code: "KeyV" })).toBe("v");
  });

  it("leaves non-letter keys alone", () => {
    expect(ShortcutKey.of({ key: "=", code: "Equal" })).toBe("=");
    expect(ShortcutKey.of({ key: "Escape", code: "Escape" })).toBe("escape");
    expect(ShortcutKey.of({ key: "я" })).toBe("я");
  });
});
