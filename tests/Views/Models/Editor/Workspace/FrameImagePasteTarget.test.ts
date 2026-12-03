// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";

import { FrameImagePasteTarget } from "@/Views/Models/Editor/Workspace/FrameImagePasteTarget";

function paste(target: EventTarget, overrides: Partial<KeyboardEventInit> = {}): Parameters<typeof FrameImagePasteTarget.isPaste>[0]
{
  const event = new KeyboardEvent("keydown", { key: "v", code: "KeyV", ctrlKey: true, ...overrides });
  Object.defineProperty(event, "target", { value: target });

  return event;
}

function mount(html: string): HTMLElement
{
  document.body.innerHTML = html;

  return document.body;
}

describe("FrameImagePasteTarget", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("claims Ctrl+V on the canvas and in the layer tree, on any keyboard layout", () => {
    const root = mount('<div data-testid="pack-canvas" tabindex="0"><canvas></canvas></div><div data-testid="pack-layers-tree"><div role="treeitem" tabindex="0"></div></div>');

    expect(FrameImagePasteTarget.isPaste(paste(root.querySelector("canvas")!))).toBe(true);
    expect(FrameImagePasteTarget.isPaste(paste(root.querySelector("[role=treeitem]")!))).toBe(true);
    expect(FrameImagePasteTarget.isPaste(paste(root.querySelector("canvas")!, { key: "м" }))).toBe(true);
  });

  it("leaves the chat composer, reference editor and text fields their own paste", () => {
    const root = mount(
      '<div data-testid="pack-layers-tree"><input aria-label="Filter"></div><div contenteditable="true" id="composer"></div><div data-reference-field="image" role="button" tabindex="0"></div>',
    );

    expect(FrameImagePasteTarget.isPaste(paste(root.querySelector("input")!))).toBe(false);
    expect(FrameImagePasteTarget.isPaste(paste(root.querySelector("#composer")!))).toBe(false);
    expect(FrameImagePasteTarget.isPaste(paste(root.querySelector("[data-reference-field]")!))).toBe(false);
  });

  it("ignores other shortcuts", () => {
    const canvas = mount('<div data-testid="pack-canvas" tabindex="0"></div>').firstElementChild!;

    expect(FrameImagePasteTarget.isPaste(paste(canvas, { ctrlKey: false }))).toBe(false);
    expect(FrameImagePasteTarget.isPaste(paste(canvas, { shiftKey: true }))).toBe(false);
    expect(FrameImagePasteTarget.isPaste(paste(canvas, { key: "c", code: "KeyC" }))).toBe(false);
  });
});
