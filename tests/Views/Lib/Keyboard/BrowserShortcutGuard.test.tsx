// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from "vitest";

import { BrowserShortcutGuard } from "@/Views/Lib/Keyboard/BrowserShortcutGuard";

function press(init: KeyboardEventInit): boolean
{
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  document.body.dispatchEvent(event);

  return event.defaultPrevented;
}

describe("BrowserShortcutGuard", () => {
  beforeAll(() => BrowserShortcutGuard.install());

  it("keeps the webview's find bar and print dialog away, whatever the keyboard layout", () => {
    expect(press({ code: "KeyF", key: "а", ctrlKey: true })).toBe(true);
    expect(press({ code: "KeyG", key: "g", metaKey: true })).toBe(true);
    expect(press({ code: "KeyP", key: "p", ctrlKey: true })).toBe(true);
    expect(press({ code: "F3", key: "F3" })).toBe(true);
  });

  it("leaves typing and the app's own shortcuts alone", () => {
    expect(press({ code: "KeyF", key: "f" })).toBe(false);
    expect(press({ code: "KeyZ", key: "z", ctrlKey: true })).toBe(false);
  });
});
