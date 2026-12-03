import { describe, expect, it } from "vitest";

import { ShortcutActionResolver } from "@/Views/Translations/Models/ShortcutActionResolver";

describe("appShortcutAction", () => {
  it("maps platform modifiers without intercepting a composer", () => {
    expect(ShortcutActionResolver.resolve({ altKey: false, ctrlKey: false, key: "s", metaKey: true, shiftKey: false, target: null }, "MacIntel")).toBe("save");
    expect(ShortcutActionResolver.resolve({ altKey: false, ctrlKey: true, key: "z", metaKey: false, shiftKey: true, target: null }, "Linux x86_64")).toBe("redo");
  });

  it("leaves input undo/redo and browser shortcuts to the focused control", () => {
    const input = { tagName: "INPUT" } as unknown as EventTarget;
    expect(ShortcutActionResolver.resolve({ altKey: false, ctrlKey: true, key: "z", metaKey: false, shiftKey: false, target: input }, "Linux x86_64")).toBeNull();
    expect(ShortcutActionResolver.resolve({ altKey: true, ctrlKey: true, key: "s", metaKey: false, shiftKey: false, target: null }, "Linux x86_64")).toBeNull();
  });

  it("leaves ARIA textbox and contenteditable surfaces alone", () => {
    const textbox = {
      getAttribute: (name: string) => (name === "role" ? "textbox" : null),
    } as unknown as EventTarget;

    const contentEditable = {
      getAttribute: (name: string) => (name === "contenteditable" ? "true" : null),
    } as unknown as EventTarget;

    expect(ShortcutActionResolver.resolve({
      altKey: false,
      ctrlKey: true,
      key: "s",
      metaKey: false,
      shiftKey: false,
      target: textbox,
    }, "Linux x86_64")).toBeNull();

    expect(ShortcutActionResolver.resolve({
      altKey: false,
      ctrlKey: true,
      key: "z",
      metaKey: false,
      shiftKey: false,
      target: contentEditable,
    }, "Linux x86_64")).toBeNull();
  });
});
