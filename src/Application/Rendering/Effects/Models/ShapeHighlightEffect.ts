import { EditPaint } from "@/Domain/Editing/Models/EditPaint";
import { LineWidth } from "@/Domain/Editing/Models/LineWidth";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

import { SHAPE_HIGHLIGHT_CONFIG } from "../Config/ShapeHighlightConfig";
import type { RenderEffect } from "../Interfaces/RenderEffect";
import type { RenderEffectResult } from "../Interfaces/RenderEffectResult";
import type { RenderEffectScene } from "../Interfaces/RenderEffectScene";

export class ShapeHighlightEffect implements RenderEffect
{
  readonly type = "highlight";
  readonly summary = "highlight: the shapes or layers given by id in magenta, the rest faded, to see which shape an id is.";

  readonly properties = {
    shapes: {
      type: "array",
      maxItems: SHAPE_HIGHLIGHT_CONFIG.maxShapes,
      items: { type: "string" },
      description: "highlight: shape ids (from get_layer) or layer ids, of any layers the render shows (layerId document for the whole frame); reports each one's box and line width.",
    },
  };

  validate(options: Readonly<Record<string, unknown>>): string | null
  {
    const { shapes } = options;

    if (!Array.isArray(shapes) || shapes.length === 0 || shapes.length > SHAPE_HIGHLIGHT_CONFIG.maxShapes || shapes.some((id) => typeof id !== "string" || id.length === 0)) {
      return `highlight shapes must be a list of 1 to ${SHAPE_HIGHLIGHT_CONFIG.maxShapes} shape or layer ids`;
    }

    return null;
  }

  apply(scene: RenderEffectScene, options: Readonly<Record<string, unknown>>): RenderEffectResult
  {
    const wanted = new Set(Array.isArray(options["shapes"]) ? options["shapes"].filter((id): id is string => typeof id === "string") : []);
    const found = new Map<string, { readonly root: SvgElement; readonly path: ChildPath }>();
    const tree = SvgTreeParser.parse(scene.svg);
    const root = ShapeHighlightEffect.visit(tree.root, { wanted, found, inLayer: false, lit: false, fill: undefined, svg: { root: tree.root, path: [] } });
    const missing = [...wanted].filter((id) => !found.has(id));

    return {
      scene: { ...scene, svg: SvgSerializer.serialize({ root, trailing: "" }) },
      report: {
        type: this.type,
        shapes: [...found].map(([id, place]) => ShapeHighlightEffect.describe(id, place)),
        ...(missing.length === 0 ? {} : { missing }),
        reading:
          `${SHAPE_HIGHLIGHT_CONFIG.color} (magenta) is what the ids name; everything else is faded. box is in frame coordinates; width is how wide the shape draws its line (stroke-width, or a filled line's average width).`,
      },
    };
  }

  private static visit(node: SvgElement, state: {
    readonly wanted: ReadonlySet<string>;
    readonly found: Map<string, { readonly root: SvgElement; readonly path: ChildPath }>;
    readonly inLayer: boolean;
    readonly lit: boolean;
    readonly fill: string | undefined;
    readonly svg: { readonly root: SvgElement; readonly path: ChildPath };
  }): SvgElement
  {
    const ids = [SvgNavigation.getAttribute(node, "id"), SvgNavigation.getAttribute(node, DATA_NOSVG_ID)].filter((id): id is string => id !== undefined && state.wanted.has(id));
    const lit = state.lit || ids.length > 0;
    const inLayer = state.inLayer || SvgNavigation.getAttribute(node, DATA_NOSVG_ID) !== undefined;
    const fill = EditPaint.read(node, "fill") ?? state.fill;

    const svg = node.name === "svg" ? { root: node, path: [] } : state.svg;

    ids.filter((id) => !state.found.has(id)).forEach((id) => state.found.set(id, svg));

    let next = node;

    if (inLayer && lit) {
      next = ShapeHighlightEffect.paintLit(node, fill);
    } else if (inLayer && node.children.every((child) => child.kind !== "element")) {
      next = EditPaint.write(node, "opacity", String(Number.parseFloat(EditPaint.read(node, "opacity") ?? "1") * SHAPE_HIGHLIGHT_CONFIG.fadedOpacity));
    }

    const children = next.children.map((child, index) =>
      child.kind === "element" ? ShapeHighlightEffect.visit(child, { ...state, inLayer, lit, fill, svg: { root: svg.root, path: [...svg.path, index] } }) : child
    );

    return { ...next, children };
  }

  private static describe(id: string, place: { readonly root: SvgElement; readonly path: ChildPath }): Readonly<Record<string, unknown>>
  {
    let box: { x: number; y: number; width: number; height: number } | null;

    try {
      box = BoundsMeasure.forPath({ root: place.root, trailing: "" }, place.path).bounds;
    } catch {
      box = null;
    }

    const width = LineWidth.of(place.root, place.path);

    return {
      id,
      ...(box === null ? {} : { box: { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) } }),
      ...(width === null ? {} : { width }),
    };
  }

  private static paintLit(node: SvgElement, fill: string | undefined): SvgElement
  {
    const color = SHAPE_HIGHLIGHT_CONFIG.color;
    const stroke = EditPaint.read(node, "stroke");
    const leaf = node.children.every((child) => child.kind !== "element");
    let next = node;

    if (fill !== "none" && (EditPaint.read(node, "fill") !== undefined || leaf)) {
      next = EditPaint.write(next, "fill", color);
    }

    if (stroke !== undefined && stroke !== "none") {
      next = EditPaint.write(next, "stroke", color);
    }

    return next;
  }
}
