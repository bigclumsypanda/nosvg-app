import { describe, expect, it } from "vitest";

import type { ParameterExpansion } from "@/Application/Agents/Parameters/Interfaces/ParameterExpansion";
import { ParameterDeclarationExpander } from "@/Application/Agents/Parameters/Models/ParameterDeclarationExpander";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

const LAYER = `<g data-nosvg-id="house" id="house">
  <rect id="wall" x="100" y="200" width="300" height="200" fill="burlywood"/>
  <rect id="door" x="220" y="300" width="60" height="100" style="fill: #8b4513"/>
  <g id="sun"><circle id="sun-core" cx="600" cy="100" r="40" fill="#fc0"/></g>
  <rect id="window-left" x="130" y="240" width="40" height="40" fill="#A8D8EA" stroke="#333333"/>
  <rect id="window-right" x="330" y="240" width="40" height="40" fill="#A8D8EA" stroke="#333333"/>
  <line id="antenna" x1="10" y1="10" x2="20" y2="30" stroke="black" stroke-width="3" stroke-linecap="round"/>
  <text id="sign" x="10" y="20" font-size="18">Home</text>
  <path id="smoke" d="M0 0 L5 5" fill="url(#smoke-gradient)"/>
</g>`;

function root(): SvgElement
{
  const node = SvgTreeParser.parseFragment(LAYER);

  if (node.kind !== "element") {
    throw new Error("fixture must be an element");
  }

  return node;
}

function expand(entries: readonly unknown[], takenIds: ReadonlyMap<string, string> = new Map()): ParameterExpansion
{
  return ParameterDeclarationExpander.expand({ entries, layerId: "house", root: root(), rootAliases: ["house-art"], takenIds });
}

describe("ParameterDeclarationExpander", () => {
  it("binds a compact color to fill and normalizes a named color default", () => {
    const { parameters, problems } = expand([{ id: "wall-color", name: "Wall", kind: "color", element: "wall" }]);

    expect(problems).toEqual([]);

    expect(parameters).toEqual([{
      id: "wall-color",
      name: "Wall",
      kind: "color",
      default: "#DEB887",
      bindings: [{ kind: "attribute", element: "wall", attribute: "fill" }],
    }]);
  });

  it("binds to the inline style when the color lives there", () => {
    const { parameters } = expand([{ id: "door-color", name: "Door", kind: "color", element: "door" }]);

    expect(parameters[0]).toMatchObject({ default: "#8B4513", bindings: [{ kind: "style", element: "door", property: "fill" }] });
  });

  it("drives several shapes from one control", () => {
    const { parameters } = expand([{ id: "glass", name: "Glass", kind: "color", element: ["window-left", "window-right"] }]);

    expect(parameters[0]?.bindings).toEqual([
      { kind: "attribute", element: "window-left", attribute: "fill" },
      { kind: "attribute", element: "window-right", attribute: "fill" },
    ]);
  });

  it("derives a slider range for sizes and positions", () => {
    const { parameters } = expand([
      { id: "sun-size", name: "Sun size", kind: "number", element: "sun-core", attribute: "r" },
      { id: "door-x", name: "Door position", kind: "number", element: "door", attribute: "x" },
      { id: "outline", name: "Outline", kind: "number", element: "antenna", attribute: "thickness" },
    ]);

    expect(parameters.map((parameter) => [parameter.default, parameter.constraints])).toEqual([
      [40, { min: 0, max: 80 }],
      [220, { min: 0, max: 440 }],
      [3, { min: 0, max: 13 }],
    ]);

    expect(parameters[2]?.bindings).toEqual([{ kind: "attribute", element: "antenna", attribute: "stroke-width" }]);
  });

  it("keeps a requested range and widens it to include the current value", () => {
    const { parameters } = expand([{ id: "sun-size", name: "Sun", kind: "number", element: "sun-core", attribute: "r", min: 50, max: 90, step: 5 }]);

    expect(parameters[0]?.constraints).toEqual({ min: 40, max: 90, step: 5 });
  });

  it("rotates and scales around the element center", () => {
    const { parameters, edits } = expand([
      { id: "sun-turn", name: "Sun rotation", kind: "number", element: "sun", attribute: "rotate" },
      { id: "sun-scale", name: "Sun scale", kind: "number", element: "sun", attribute: "scale" },
    ]);

    expect(parameters[0]).toMatchObject({ default: 0, constraints: { min: -180, max: 180 }, bindings: [{ kind: "transform", element: "sun", rule: "rotate" }] });

    expect(parameters[1]?.bindings).toEqual([
      { kind: "transform", element: "sun", rule: "scale-x" },
      { kind: "transform", element: "sun", rule: "scale-y" },
    ]);

    expect(parameters[1]).toMatchObject({ default: 1, constraints: { min: 0, max: 3 } });

    expect(edits).toEqual([
      { element: "sun", attribute: "transform-origin", value: "600 100" },
      { element: "sun", attribute: "transform-origin", value: "600 100" },
    ]);
  });

  it("uses an explicit pivot for hinged parts", () => {
    const { edits } = expand([{ id: "door-swing", name: "Door", kind: "number", element: "door", attribute: "rotate", pivot: [220, 350] }]);

    expect(edits).toEqual([{ element: "door", attribute: "transform-origin", value: "220 350" }]);
  });

  it("refuses transforms on the layer root, which the editor moves itself", () => {
    const { parameters, problems } = expand([{ id: "turn", name: "Turn", kind: "number", element: "self", attribute: "rotate" }]);

    expect(parameters).toEqual([]);
    expect(problems[0]).toMatch(/cannot bind to the layer itself; wrap the shapes in an inner <g/);
  });

  it("supports enum, boolean and text controls", () => {
    const { parameters, problems } = expand([
      { id: "caps", name: "Caps", kind: "enum", element: "antenna", attribute: "stroke-linecap", options: ["butt", "round", "square"] },
      { id: "show-sun", name: "Sun", kind: "boolean", element: "sun", attribute: "visible" },
      { id: "sign-text", name: "Sign", kind: "text", element: "sign" },
    ]);

    expect(problems).toEqual([]);
    expect(parameters.map((parameter) => parameter.default)).toEqual(["round", true, "Home"]);
    expect(parameters[1]?.bindings).toEqual([{ kind: "attribute", element: "sun", attribute: "display" }]);
    expect(parameters[2]?.bindings).toEqual([{ kind: "text", element: "sign" }]);
  });

  it("drops only the bad declarations and explains each one", () => {
    const { parameters, problems } = expand([
      { id: "ok", name: "Wall", kind: "color", element: "wall" },
      { id: "ghost", name: "Ghost", kind: "color", element: "chimney" },
      { id: "smoke-color", name: "Smoke", kind: "color", element: "smoke" },
      { id: "wall-size", name: "Size", kind: "number", element: "wall" },
      { id: "taken", name: "Taken", kind: "color", element: "wall" },
      { id: "caps", name: "Caps", kind: "enum", element: "antenna", attribute: "stroke-linecap" },
      { id: "bad-kind", name: "Bad", kind: "gradient", element: "wall" },
    ], new Map([["taken", "roof"]]));

    expect(parameters.map((parameter) => parameter.id)).toEqual(["ok"]);

    expect(problems).toEqual([
      expect.stringMatching(/'ghost' was not added: element 'chimney' is not in this layer; use a shape id from the svg \(wall, door, sun, sun-core/),
      expect.stringMatching(/'smoke-color' was not added: 'smoke' has fill="url\(#smoke-gradient\)", which is not a plain color/),
      expect.stringMatching(/'wall-size' was not added: number parameters need an attribute: one of x, y, width/),
      expect.stringMatching(/'taken' was not added: id 'taken' is already used by layer 'roof'/),
      expect.stringMatching(/'caps' was not added: enum parameters need options/),
      expect.stringMatching(/'bad-kind' was not added: kind must be one of color, opacity, number, boolean, enum, text/),
    ]);
  });

  it("points a color on a stroke-only line at its stroke", () => {
    const { problems } = ParameterDeclarationExpander.expand({
      entries: [{ id: "outline-color", name: "Outline", kind: "color", element: "outline" }],
      layerId: "house",
      root: SvgTreeParser.parseFragment(`<g data-nosvg-id="house" id="house"><path id="outline" d="M0 0 L9 9" fill="none" stroke="#171110"/></g>`) as SvgElement,
      rootAliases: [],
      takenIds: new Map(),
    });

    expect(problems[0]).toMatch(/it is a line painted by its stroke \(#171110\): declare attribute "stroke"/u);
  });

  it("rejects an attribute that does not fit the kind", () => {
    const { problems } = expand([{ id: "wall-op", name: "Wall", kind: "opacity", element: "wall", attribute: "fill" }]);

    expect(problems[0]).toMatch(/attribute 'fill' does not fit opacity parameters; use one of opacity, fill-opacity/);
  });

  it("keeps the full bindings form as written", () => {
    const { parameters, problems } = expand([{
      id: "ink",
      name: "Ink",
      kind: "color",
      default: "red",
      bindings: [{ kind: "attribute", element: "antenna", attribute: "stroke" }, { kind: "attribute", element: "self", attribute: "fill" }],
    }]);

    expect(problems).toEqual([]);

    expect(parameters[0]).toMatchObject({
      default: "#FF0000",
      bindings: [{ kind: "attribute", element: "antenna", attribute: "stroke" }, { kind: "attribute", element: "house", attribute: "fill" }],
    });
  });
});

describe("ParameterDeclarationExpander duplicates", () => {
  it("drops a second control that writes the same attribute", () => {
    const { parameters, problems } = expand([
      { id: "glass", name: "Glass", kind: "color", element: ["window-left", "window-right"] },
      { id: "frame", name: "Frame", kind: "color", element: ["window-left", "window-right"] },
      { id: "frame-line", name: "Frame", kind: "color", element: ["window-left", "window-right"], attribute: "stroke" },
    ]);

    expect(parameters.map((parameter) => parameter.id)).toEqual(["glass", "frame-line"]);
    expect(problems).toEqual([expect.stringMatching(/'frame' was not added: it changes the same fill of 'window-left' as 'glass'; bind it to a different attribute/)]);
  });
});

describe("ParameterDeclarationExpander inherited values", () => {
  it("reads values a shape inherits from its group and accepts the outer group's own id", () => {
    const node = SvgTreeParser.parseFragment(
      '<g data-nosvg-id="ticks" id="ticks" stroke="#222831" stroke-width="6"><g id="dial"><line id="tick-1" x1="0" y1="0" x2="0" y2="10"/></g><text id="caption">12</text></g>',
    );

    if (node.kind !== "element") {
      throw new Error("fixture must be an element");
    }

    const { parameters, problems } = ParameterDeclarationExpander.expand({
      entries: [
        { id: "tick-color", name: "Ticks", kind: "color", element: "tick-1", attribute: "stroke" },
        { id: "tick-width", name: "Width", kind: "number", element: "tick-1", attribute: "stroke-width" },
        { id: "all-ticks", name: "All", kind: "color", element: "ticks-group", attribute: "stroke" },
        { id: "caption-size", name: "Caption", kind: "number", element: "caption" },
      ],
      layerId: "ticks",
      root: node,
      rootAliases: ["ticks-group"],
      takenIds: new Map(),
    });

    expect(problems).toEqual([]);
    expect(parameters.map((parameter) => [parameter.id, parameter.default])).toEqual([["tick-color", "#222831"], ["tick-width", 6], ["all-ticks", "#222831"], ["caption-size", 16]]);
    expect(parameters[2]?.bindings).toEqual([{ kind: "attribute", element: "ticks", attribute: "stroke" }]);
    expect(parameters[3]?.bindings).toEqual([{ kind: "attribute", element: "caption", attribute: "font-size" }]);
  });
});

describe("ParameterDeclarationExpander element-aware targets", () => {
  const node = SvgTreeParser.parseFragment(
    '<g data-nosvg-id="button" id="button"><defs><linearGradient id="paint"><stop id="top" offset="0" stop-color="#34C759"/></linearGradient><filter id="soft"><feDropShadow id="shadow" dy="8" stdDeviation="12" flood-color="#1A1A1A"/></filter></defs><line id="rule" x2="10" stroke="#333333"/></g>',
  );

  function expandButton(entries: readonly unknown[]): ParameterExpansion
  {
    if (node.kind !== "element") {
      throw new Error("fixture must be an element");
    }

    return ParameterDeclarationExpander.expand({ entries, layerId: "button", root: node, rootAliases: [], takenIds: new Map() });
  }

  it("picks the attribute a stop, a shadow or a line actually paints with", () => {
    const { parameters, problems } = expandButton([
      { id: "top-color", name: "Top", kind: "color", element: "top" },
      { id: "shadow-color", name: "Shadow", kind: "color", element: "shadow" },
      { id: "shadow-blur", name: "Blur", kind: "number", element: "shadow" },
      { id: "rule-color", name: "Rule", kind: "color", element: "rule" },
    ]);

    expect(problems).toEqual([]);

    expect(parameters.map((parameter) => [parameter.bindings[0]?.attribute, parameter.default])).toEqual([
      ["stop-color", "#34C759"],
      ["flood-color", "#1A1A1A"],
      ["stdDeviation", 12],
      ["stroke", "#333333"],
    ]);
  });

  it("rejects attributes that change nothing on the element", () => {
    const { problems } = expandButton([
      { id: "stop-fill", name: "Top", kind: "color", element: "top", attribute: "fill" },
      { id: "rule-stop", name: "Rule", kind: "color", element: "rule", attribute: "stop-color" },
    ]);

    expect(problems).toEqual([
      expect.stringMatching(/'stop-fill' was not added: fill does nothing on <stop> 'top'; use attribute stop-color or stop-opacity or offset/),
      expect.stringMatching(/'rule-stop' was not added: stop-color only works on <stop>, but 'rule' is <line>/),
    ]);
  });
});
