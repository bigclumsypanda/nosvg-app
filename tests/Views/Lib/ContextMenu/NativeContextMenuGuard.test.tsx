// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from "vitest";

import { NativeContextMenuGuard } from "@/Views/Lib/ContextMenu/NativeContextMenuGuard";

function rightClick(target: HTMLElement): boolean
{
  const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
  target.dispatchEvent(event);

  return event.defaultPrevented;
}

describe("NativeContextMenuGuard", () => {
  beforeAll(() => NativeContextMenuGuard.install());

  it("suppresses the browser menu over ordinary chrome", () => {
    const panel = document.createElement("div");
    document.body.append(panel);

    expect(rightClick(panel)).toBe(true);
  });

  it("leaves editable fields their cut/copy/paste menu", () => {
    const input = document.createElement("input");
    const textarea = document.createElement("textarea");
    document.body.append(input, textarea);

    expect(rightClick(input)).toBe(false);
    expect(rightClick(textarea)).toBe(false);
  });

  it("suppresses the menu over a disabled or read-only field", () => {
    const disabled = document.createElement("input");
    disabled.disabled = true;
    const readOnly = document.createElement("input");
    readOnly.readOnly = true;
    document.body.append(disabled, readOnly);

    expect(rightClick(disabled)).toBe(true);
    expect(rightClick(readOnly)).toBe(true);
  });

  it("installs one listener however often it is called", () => {
    NativeContextMenuGuard.install();
    NativeContextMenuGuard.install();
    const panel = document.createElement("div");
    document.body.append(panel);

    expect(rightClick(panel)).toBe(true);
  });
});
