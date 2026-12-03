import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { SvgShapeGeometry } from "@/Domain/Geometry/Models/SvgShapeGeometry";
import { SvgTransformAttribute } from "@/Domain/Geometry/Models/SvgTransformAttribute";
import type { LayerClipRegion } from "@/Domain/Layers/Interfaces/LayerClipRegion";
import { LayerClipRegions } from "@/Domain/Layers/Models/LayerClipRegions";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

import { CONTOUR_INITIAL_PAINT, NON_PAINTING_CONTAINERS } from "./Config/LayerOutlineConfig";
import { ContourPaintResolver } from "./ContourPaintResolver";
import { FrameLocalSpace } from "./FrameLocalSpace";
import type { ContourPaint } from "./Interfaces/ContourPaint";
import type { FrameSpace } from "./Interfaces/FrameSpace";
import type { LayerContourPart } from "./Interfaces/LayerContourPart";
import type { LayerContourScope } from "./Interfaces/LayerContourScope";
import { SvgPrimitivePath } from "./SvgPrimitivePath";

export class LayerOutlinePath
{
  static build(input: { readonly artwork: SvgTree; readonly space: FrameSpace; readonly layerId: string }): readonly LayerContourPart[] | null
  {
    if (typeof Path2D === "undefined") {
      return null;
    }

    const resolved = SvgNavigation.findByManagedId(input.artwork, input.layerId);

    if (resolved === undefined) {
      return null;
    }

    return LayerOutlinePath.buildAt({ artwork: input.artwork, space: input.space, path: resolved.path });
  }

  static buildAt(input: { readonly artwork: SvgTree; readonly space: FrameSpace; readonly path: ChildPath }): readonly LayerContourPart[] | null
  {
    if (typeof Path2D === "undefined") {
      return null;
    }

    const node = SvgNavigation.nodeAt(input.artwork, input.path);

    if (node.kind !== "element") {
      return null;
    }

    const parts: LayerContourPart[] = [];
    const frame = LayerOutlinePath.frameMatrix(input.space);
    const root = AffineMatrix.multiply(frame, BoundsMeasure.localToRootMatrix(input.artwork, input.path));
    const paint = ContourPaintResolver.inherit(LayerOutlinePath.ancestorPaint(input.artwork, input.path), node);
    const clips = LayerClipRegions.forPath(input.artwork, input.path).map((region) => LayerOutlinePath.regionPath(region, frame));
    const scope: LayerContourScope = { node, matrix: root, paint, clips, childWindow: LayerOutlinePath.windowOf(node, root) };

    LayerOutlinePath.addPrimitive(parts, scope);
    LayerOutlinePath.addChildren(parts, scope);

    return parts.length > 0 ? parts : null;
  }

  private static frameMatrix(space: FrameSpace): Matrix2D
  {
    const scale = FrameLocalSpace.scale(space);

    return {
      a: scale.x,
      b: 0,
      c: 0,
      d: scale.y,
      e: space.rect.x - space.viewBox.minX * scale.x,
      f: space.rect.y - space.viewBox.minY * scale.y,
    };
  }

  private static ancestorPaint(artwork: SvgTree, path: ChildPath): ContourPaint
  {
    let paint = ContourPaintResolver.inherit(CONTOUR_INITIAL_PAINT, artwork.root);

    for (let depth = 1; depth < path.length; depth += 1) {
      const ancestor = SvgNavigation.nodeAt(artwork, path.slice(0, depth));

      if (ancestor.kind === "element") {
        paint = ContourPaintResolver.inherit(paint, ancestor);
      }
    }

    return paint;
  }

  private static addChildren(parts: LayerContourPart[], parent: LayerContourScope): void
  {
    for (const child of parent.node.children) {
      if (child.kind !== "element" || NON_PAINTING_CONTAINERS.has(child.name) || !SvgShapeGeometry.isRendered(child)) {
        continue;
      }

      const matrix = AffineMatrix.multiply(parent.matrix, SvgTransformAttribute.elementTransform(child));
      const isLayer = SvgNavigation.getAttribute(child, DATA_NOSVG_ID) !== undefined;

      const scope: LayerContourScope = {
        node: child,
        matrix,
        paint: ContourPaintResolver.inherit(parent.paint, child),
        clips: isLayer && parent.childWindow !== null ? [...parent.clips, parent.childWindow] : parent.clips,
        childWindow: isLayer ? LayerOutlinePath.windowOf(child, matrix) : parent.childWindow,
      };

      LayerOutlinePath.addPrimitive(parts, scope);
      LayerOutlinePath.addChildren(parts, scope);
    }
  }

  private static addPrimitive(parts: LayerContourPart[], scope: LayerContourScope): void
  {
    const primitive = SvgPrimitivePath.of(scope.node);
    const filled = ContourPaintResolver.isFilled(scope.paint) || scope.node.name === "text" || scope.node.name === "image";
    const stroked = ContourPaintResolver.isStroked(scope.paint);

    if (primitive === null || (!filled && !stroked)) {
      return;
    }

    const path = new Path2D();
    path.addPath(primitive, scope.matrix);
    parts.push({ path, filled, strokeWidth: stroked ? scope.paint.strokeWidth * LayerOutlinePath.linearScale(scope.matrix) : 0, clips: scope.clips });
  }

  private static windowOf(layer: SvgElement, matrix: Matrix2D): Path2D | null
  {
    const region = LayerClipRegions.ofLayer(layer, matrix);

    return region === null ? null : LayerOutlinePath.regionPath(region, AffineMatrix.IDENTITY);
  }

  private static regionPath(region: LayerClipRegion, toWorld: Matrix2D): Path2D
  {
    const path = new Path2D();

    for (const shape of region.shapes) {
      const primitive = SvgPrimitivePath.of(shape.element);

      if (primitive !== null) {
        path.addPath(primitive, AffineMatrix.multiply(toWorld, shape.matrix));
      }
    }

    return path;
  }

  private static linearScale(matrix: Matrix2D): number
  {
    return Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c));
  }
}
