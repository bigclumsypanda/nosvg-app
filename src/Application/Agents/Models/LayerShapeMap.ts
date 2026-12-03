import { PathComponents } from "@/Domain/Editing/Models/PathComponents";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { LAYER_SHAPE_MAP_SKIPPED_ELEMENTS } from "../Config/LayerShapeMapConfig";
import type { LayerShapeEntry } from "../Interfaces/LayerShapeEntry";

export class LayerShapeMap
{
  static of(tree: SvgTree, path: readonly number[], limit: number): { readonly shapes: readonly LayerShapeEntry[]; readonly truncated: number }
  {
    const shapes: LayerShapeEntry[] = [];
    let truncated = 0;

    const visit = (node: SvgElement, at: readonly number[]): void => {
      for (const [index, child] of node.children.entries()) {
        if (child.kind !== "element" || LAYER_SHAPE_MAP_SKIPPED_ELEMENTS.has(child.name)) {
          continue;
        }

        const childPath = [...at, index];
        const id = SvgNavigation.getAttribute(child, "id");

        if (id !== undefined) {
          if (shapes.length < limit) {
            shapes.push(LayerShapeMap.entry(tree, child, childPath, id));
          } else {
            truncated += 1;
          }
        }

        visit(child, childPath);
      }
    };

    const layer = SvgNavigation.nodeAt(tree, path);

    if (SvgNavigation.isElement(layer)) {
      visit(layer, path);
    }

    return { shapes, truncated };
  }

  static parts(tree: SvgTree, path: readonly number[], node: SvgElement): readonly (readonly number[])[]
  {
    const toRoot = BoundsMeasure.localToRootMatrix(tree, path);

    return PathComponents.of(SvgNavigation.getAttribute(node, "d") ?? "").map((contours) => {
      const points = contours.flatMap((contour) => contour.nodes.map((pathNode) => pathNode.point));
      const xs = points.map((point) => toRoot.a * point.x + toRoot.c * point.y + toRoot.e);
      const ys = points.map((point) => toRoot.b * point.x + toRoot.d * point.y + toRoot.f);

      return LayerShapeMap.round([Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]);
    });
  }

  private static entry(tree: SvgTree, node: SvgElement, path: readonly number[], id: string): LayerShapeEntry
  {
    const bounds = BoundsMeasure.forPath(tree, path).bounds;
    const parts = node.name === "path" ? PathComponents.of(SvgNavigation.getAttribute(node, "d") ?? "").length : 0;

    return {
      id,
      tag: node.name,
      box: bounds === null ? null : LayerShapeMap.round([bounds.x, bounds.y, bounds.width, bounds.height]),
      bytes: SvgNavigation.approxNodeBytes(node),
      ...(parts > 1 ? { parts } : {}),
    };
  }

  private static round(values: readonly number[]): readonly number[]
  {
    return values.map((value) => Math.round(value));
  }
}
