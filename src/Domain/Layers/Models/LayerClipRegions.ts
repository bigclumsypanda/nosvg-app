import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { SvgShapeGeometry } from "@/Domain/Geometry/Models/SvgShapeGeometry";
import { SvgTransformAttribute } from "@/Domain/Geometry/Models/SvgTransformAttribute";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { LayerClipRegion } from "../Interfaces/LayerClipRegion";
import { LayerClipSlots } from "./LayerClipSlots";

export class LayerClipRegions
{
  static ofLayer(layer: SvgElement, layerMatrix: Matrix2D): LayerClipRegion | null
  {
    const slotId = SvgNavigation.getAttribute(layer, DATA_NOSVG_ID) === undefined ? null : LayerClipSlots.slotIdOf(layer);
    const shapes = slotId === null ? [] : LayerClipSlots.shapesOf(layer, slotId);

    if (shapes.length === 0) {
      return null;
    }

    return {
      shapes: shapes.map((shape) => ({
        element: shape.element,
        matrix: AffineMatrix.multiply(layerMatrix, AffineMatrix.multiply(shape.placement, SvgTransformAttribute.elementTransform(shape.element))),
      })),
    };
  }

  static forPath(artwork: SvgTree, path: ChildPath): readonly LayerClipRegion[]
  {
    const regions: LayerClipRegion[] = [];

    for (let depth = 0; depth < path.length; depth += 1) {
      const ancestorPath = path.slice(0, depth);
      const ancestor = SvgNavigation.nodeAt(artwork, ancestorPath);
      const insideChildLayer = LayerClipRegions.passesThroughLayer(artwork, path, depth + 1);
      const region = ancestor.kind === "element" && insideChildLayer ? LayerClipRegions.ofLayer(ancestor, BoundsMeasure.localToRootMatrix(artwork, ancestorPath)) : null;

      if (region !== null) {
        regions.push(region);
      }
    }

    return regions;
  }

  static bounds(region: LayerClipRegion): Rect | null
  {
    return BoundsMeasure.union(region.shapes.map((shape) => {
      const local = SvgShapeGeometry.geometryBounds(shape.element);

      return local === null ? null : SvgShapeGeometry.transformRect(local, shape.matrix);
    }));
  }

  private static passesThroughLayer(artwork: SvgTree, path: ChildPath, fromDepth: number): boolean
  {
    for (let depth = fromDepth; depth <= path.length; depth += 1) {
      const node = SvgNavigation.nodeAt(artwork, path.slice(0, depth));

      if (node.kind === "element" && SvgNavigation.getAttribute(node, DATA_NOSVG_ID) !== undefined) {
        return true;
      }
    }

    return false;
  }
}
