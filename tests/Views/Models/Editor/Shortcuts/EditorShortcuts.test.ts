import { describe, expect, it } from "vitest";

import { EditorShortcuts } from "@/Views/Models/Editor/Shortcuts/EditorShortcuts";
import type { EditorShortcutAction } from "@/Views/Models/Editor/Shortcuts/Types/EditorShortcutAction";
import { ShortcutFormatter } from "@/Views/Translations";

interface PressOptions
{
  readonly key: string;
  readonly code?: string;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly shiftKey?: boolean;
  readonly altKey?: boolean;
  readonly target?: EventTarget | null;
  readonly platform?: string;
  readonly modalOpen?: boolean;
}

function press(options: PressOptions): EditorShortcutAction | null
{
  const platform = options.platform ?? "Win32";

  return EditorShortcuts.match({
    key: options.key,
    ...(options.code === undefined ? {} : { code: options.code }),
    ctrlKey: options.ctrlKey ?? false,
    metaKey: options.metaKey ?? false,
    shiftKey: options.shiftKey ?? false,
    altKey: options.altKey ?? false,
    target: options.target ?? null,
  }, { platform, modalOpen: options.modalOpen });
}

function nav(options: PressOptions): "previous" | "next" | null
{
  const platform = options.platform ?? "Win32";

  return EditorShortcuts.matchNavigation({
    key: options.key,
    altKey: options.altKey ?? false,
    target: options.target ?? null,
  }, { platform, modalOpen: options.modalOpen });
}

describe("matchEditorShortcut", () => {
  it("uses Ctrl on Windows/Linux and Cmd on macOS", () => {
    expect(press({ key: "s", ctrlKey: true })).toBe("save");
    expect(press({ key: "s", ctrlKey: true, platform: "Win32" })).toBe("save");
    expect(press({ key: "s", ctrlKey: true, platform: "Linux x86_64" })).toBe("save");
    expect(press({ key: "s", metaKey: true, platform: "MacIntel" })).toBe("save");
    expect(press({ key: "s", metaKey: true })).toBeNull();
    expect(press({ key: "s", ctrlKey: true, platform: "MacIntel" })).toBeNull();
  });

  it("maps Save, Save As, Undo and Redo", () => {
    expect(press({ key: "s", ctrlKey: true })).toBe("save");
    expect(press({ key: "s", ctrlKey: true, shiftKey: true })).toBe("save-as");
    expect(press({ key: "z", ctrlKey: true })).toBe("undo");
    expect(press({ key: "z", ctrlKey: true, shiftKey: true })).toBe("redo");
    expect(press({ key: "y", ctrlKey: true })).toBe("redo");
    expect(press({ key: "y", metaKey: true, platform: "MacIntel" })).toBeNull();
  });

  it("maps zoom, fit, drawing duplicate and export, and leaves Ctrl+W to the system", () => {
    expect(press({ key: "=", ctrlKey: true })).toBe("zoom-in");
    expect(press({ key: "+", ctrlKey: true })).toBe("zoom-in");
    expect(press({ key: "-", ctrlKey: true })).toBe("zoom-out");
    expect(press({ key: "0", ctrlKey: true })).toBe("zoom-reset");
    expect(press({ key: "f", ctrlKey: true, shiftKey: true })).toBe("fit");
    expect(press({ key: "d", ctrlKey: true })).toBe("duplicate-drawing");
    expect(press({ key: "w", ctrlKey: true })).toBeNull();
    expect(press({ key: "e", ctrlKey: true, shiftKey: true })).toBe("export");
  });

  it("maps Ctrl+\\ to full view by the key's position, whatever the layout types there", () => {
    expect(press({ key: "\\", code: "Backslash", ctrlKey: true })).toBe("full-view");
    expect(press({ key: "ґ", code: "Backslash", ctrlKey: true })).toBe("full-view");
  });

  it("returns null for unmodified keys, Alt combinations and unknown keys", () => {
    expect(press({ key: "s" })).toBeNull();
    expect(press({ key: "s", altKey: true, ctrlKey: true })).toBeNull();
    expect(press({ key: "q", ctrlKey: true })).toBeNull();
    expect(press({ key: "ArrowLeft", ctrlKey: true })).toBeNull();
  });

  it("never fires inside text-editable targets", () => {
    const input = { tagName: "INPUT" } as unknown as EventTarget;
    const textarea = { tagName: "TEXTAREA" } as unknown as EventTarget;
    const contentEditable = { tagName: "DIV", isContentEditable: true } as unknown as EventTarget;

    const combobox = {
      tagName: "DIV",
      getAttribute: () => "combobox",
    } as unknown as EventTarget;

    for (const target of [input, textarea, contentEditable, combobox]) {
      expect(press({ key: "s", ctrlKey: true, target })).toBeNull();
      expect(press({ key: "z", ctrlKey: true, target })).toBeNull();
    }
  });

  it("suppresses every shortcut while a modal dialog is open", () => {
    for (const key of ["s", "z", "=", "0", "d", "e"]) {
      expect(press({
        key,
        ctrlKey: true,
        modalOpen: true,
        shiftKey: key === "e" ? true : false,
      })).toBeNull();
    }
  });
});

describe("matchEditorNavigationShortcut", () => {
  it("maps Alt+arrows to document navigation", () => {
    expect(nav({ key: "ArrowLeft", altKey: true })).toBe("previous");
    expect(nav({ key: "ArrowRight", altKey: true })).toBe("next");
  });

  it("ignores navigation without Alt, in editable targets or under a modal", () => {
    expect(nav({ key: "ArrowLeft" })).toBeNull();

    expect(nav({
      key: "ArrowLeft",
      altKey: true,
      target: { tagName: "INPUT" } as unknown as EventTarget,
    })).toBeNull();

    expect(nav({ key: "ArrowRight", altKey: true, modalOpen: true })).toBeNull();
  });
});

describe("ShortcutFormatter.chordLabel", () => {
  it("renders Cmd chords on macOS and Ctrl chords elsewhere", () => {
    expect(ShortcutFormatter.chordLabel("S", "MacIntel")).toBe("⌘S");
    expect(ShortcutFormatter.chordLabel("S", "Win32")).toBe("Ctrl+S");
    expect(ShortcutFormatter.chordLabel("Shift+S", "MacIntel")).toBe("⌘⇧S");
    expect(ShortcutFormatter.chordLabel("Shift+S", "Win32")).toBe("Ctrl+Shift+S");
    expect(ShortcutFormatter.chordLabel("D", "MacIntel")).toBe("⌘D");
    expect(ShortcutFormatter.chordLabel("W", "Linux x86_64")).toBe("Ctrl+W");
  });

  it("resolves letter shortcuts by physical key on a Cyrillic layout", () => {
    const linux = "Linux x86_64";

    expect(press({ key: "я", code: "KeyZ", ctrlKey: true, platform: linux })).toBe("undo");
    expect(press({ key: "Я", code: "KeyZ", ctrlKey: true, shiftKey: true, platform: linux })).toBe("redo");
    expect(press({ key: "ы", code: "KeyS", ctrlKey: true, platform: linux })).toBe("save");
    expect(press({ key: "в", code: "KeyD", ctrlKey: true, platform: linux })).toBe("duplicate-drawing");
  });
});
