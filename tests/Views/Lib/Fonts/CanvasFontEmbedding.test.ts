import { afterEach, describe, expect, it, vi } from "vitest";

import { BundledFontBytes } from "@/Application/Rendering/Fonts/BundledFontBytes";
import { CanvasFontEmbedding } from "@/Views/Lib/Fonts/CanvasFontEmbedding";

const MARKUP = '<svg xmlns="http://www.w3.org/2000/svg" data-note="a>b" viewBox="0 0 10 10"><text font-family="\'Marck Script\', cursive">Hi</text></svg>';

describe("CanvasFontEmbedding", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("leaves markup without bundled families untouched", () => {
    const markup = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>';

    expect(CanvasFontEmbedding.apply(markup)).toBe(markup);
  });

  it("inlines a named bundled face once it has loaded and asks for a repaint", async () => {
    const load = vi.spyOn(BundledFontBytes, "load").mockResolvedValue(new Uint8Array([1, 2, 3]));
    const repaint = vi.fn();
    const unsubscribe = CanvasFontEmbedding.subscribe(repaint);

    expect(CanvasFontEmbedding.apply(MARKUP)).toBe(MARKUP);

    await vi.waitFor(() => expect(repaint).toHaveBeenCalled());
    unsubscribe();

    const embedded = CanvasFontEmbedding.apply(MARKUP);

    expect(load).toHaveBeenCalledWith("/fonts/MarckScript-400.ttf");
    expect(embedded).toContain('viewBox="0 0 10 10"><style>@font-face{font-family:"Marck Script";src:url(data:font/ttf;base64,AQID)');
    expect(embedded.endsWith("<text font-family=\"'Marck Script', cursive\">Hi</text></svg>")).toBe(true);
  });
});
