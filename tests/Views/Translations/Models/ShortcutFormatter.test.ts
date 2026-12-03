import { describe, expect, it } from "vitest";

import { ShortcutFormatter } from "@/Views/Translations/Models/ShortcutFormatter";

describe("shortcutPlatform", () => {
  it("detects macOS from navigator.platform values", () => {
    expect(ShortcutFormatter.platform("MacIntel")).toBe("mac");
    expect(ShortcutFormatter.platform("iPhone")).toBe("mac");
    expect(ShortcutFormatter.platform("iPad")).toBe("mac");
  });

  it("treats everything else as Ctrl platforms", () => {
    expect(ShortcutFormatter.platform("Win32")).toBe("other");
    expect(ShortcutFormatter.platform("Linux x86_64")).toBe("other");
  });
});

describe("shortcutLabel", () => {
  it("renders ⌘ on macOS and Ctrl elsewhere", () => {
    expect(ShortcutFormatter.label("S", "MacIntel")).toBe("⌘S");
    expect(ShortcutFormatter.label("S", "Linux x86_64")).toBe("Ctrl+S");
    expect(ShortcutFormatter.label("Z", "Win32")).toBe("Ctrl+Z");
  });
});
