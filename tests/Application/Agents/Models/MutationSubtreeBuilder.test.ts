import { describe, expect, it } from "vitest";

import { MutationSubtreeBuilder } from "@/Application/Agents/Models/MutationSubtreeBuilder";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

function isElement(value: unknown): value is SvgElement
{
  return typeof value === "object" && value !== null && (value as { kind?: string }).kind === "element";
}

function attr(element: SvgElement, name: string): string | undefined
{
  return element.attrs.find(([key]) => key === name)?.[1];
}

describe("MutationSubtreeBuilder.forceFragmentRootId", () => {
  it("forces the trusted id on a plain fragment", () => {
    const root = MutationSubtreeBuilder.forceFragmentRootId('<g><circle id="c" cx="1" cy="2" r="3"/></g>', "layer-1", "create_layer");

    expect(root.name).toBe("g");
    expect(attr(root, "data-nosvg-id")).toBe("layer-1");
    expect(attr(root, "id")).toBe("layer-1");
  });

  it("unwraps a full svg document into a group", () => {
    const root = MutationSubtreeBuilder.forceFragmentRootId(
      '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect id="r" width="10" height="10"/></svg>',
      "layer-2",
      "create_layer",
    );

    expect(root.name).toBe("g");
    expect(attr(root, "id")).toBe("layer-2");
    expect(attr(root, "viewBox")).toBeUndefined();
    expect(attr(root, "xmlns")).toBeUndefined();
    expect(attr(root, "transform")).toBeUndefined();
    expect(root.children.some((child) => isElement(child) && child.name === "rect")).toBe(true);
  });

  it("keeps frame coordinates when a wrapper carries an unrelated viewBox", () => {
    const root = MutationSubtreeBuilder.forceFragmentRootId('<svg viewBox="326 216 181 77"><circle id="c" cx="400" cy="280" r="1"/></svg>', "layer-3", "create_layer");

    expect(attr(root, "transform")).toBeUndefined();
    expect(MutationSubtreeBuilder.fragmentRootIds('<svg id="hands-art"><circle id="c" r="1"/></svg>')).toEqual(["hands-art"]);
  });

  it("unwraps an echoed read result instead of nesting the layer in itself", () => {
    const root = MutationSubtreeBuilder.forceFragmentRootId(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">\n<g data-nosvg-id="hands" id="hands" transform="translate(5 0)"><line id="hand" x2="4"/></g>\n</svg>',
      "hands",
      "replace_layer",
    );

    expect(attr(root, "transform")).toBe("translate(5 0)");
    expect(root.children.filter(isElement).map((child) => child.name)).toEqual(["line"]);
  });

  it("rejects malformed fragments", () => {
    expect(() => MutationSubtreeBuilder.forceFragmentRootId("<g><rect", "layer-4", "create_layer")).toThrow(/create_layer: svg is not a well-formed SVG fragment/);
  });
});
