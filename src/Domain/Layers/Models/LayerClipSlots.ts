import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { SvgTransformAttribute } from "@/Domain/Geometry/Models/SvgTransformAttribute";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { LAYER_CLIP_ATTRIBUTE, LAYER_CLIP_NON_RENDERING, LAYER_CLIP_SHAPES } from "../Config/LayerClipConfig";
import type { LayerClipChild } from "../Interfaces/LayerClipChild";
import type { LayerClipShape } from "../Interfaces/LayerClipShape";

export class LayerClipSlots
{
  static slotIdOf(layer: SvgElement): string | null
  {
    const value = SvgNavigation.getAttribute(layer, LAYER_CLIP_ATTRIBUTE)?.trim() ?? "";
    const id = value.startsWith("#") ? value.slice(1) : value;

    return id.length > 0 ? id : null;
  }

  static shapesOf(layer: SvgElement, slotId: string): readonly LayerClipShape[]
  {
    const found = LayerClipSlots.findOwn(layer, slotId, AffineMatrix.IDENTITY);

    if (found === null) {
      return [];
    }

    if (LAYER_CLIP_SHAPES.has(found.element.name)) {
      return [{ element: found.element, placement: found.placement }];
    }

    const inside = AffineMatrix.multiply(found.placement, SvgTransformAttribute.elementTransform(found.element));

    return LayerClipSlots.shapesIn(found.element, inside);
  }

  static candidatesOf(layer: SvgElement): readonly SvgElement[]
  {
    const candidates: SvgElement[] = [];

    const visit = (element: SvgElement): void => {
      for (const child of element.children) {
        if (child.kind !== "element" || SvgNavigation.getAttribute(child, DATA_NOSVG_ID) !== undefined) {
          continue;
        }

        if (LAYER_CLIP_SHAPES.has(child.name) || child.name === "g") {
          candidates.push(child);
        }

        visit(child);
      }
    };

    visit(layer);

    return candidates;
  }

  static childLayersOf(layer: SvgElement): readonly LayerClipChild[]
  {
    const children: LayerClipChild[] = [];

    const visit = (element: SvgElement, path: readonly number[], wrappers: Matrix2D): void => {
      for (const [index, child] of element.children.entries()) {
        if (child.kind !== "element" || LAYER_CLIP_NON_RENDERING.has(child.name)) {
          continue;
        }

        const managedId = SvgNavigation.getAttribute(child, DATA_NOSVG_ID);

        if (managedId !== undefined) {
          children.push({ id: managedId, path: [...path, index], wrappers });
          continue;
        }

        visit(child, [...path, index], AffineMatrix.multiply(wrappers, SvgTransformAttribute.elementTransform(child)));
      }
    };

    visit(layer, [], AffineMatrix.IDENTITY);

    return children;
  }

  private static findOwn(element: SvgElement, id: string, placement: Matrix2D): { readonly element: SvgElement; readonly placement: Matrix2D } | null
  {
    for (const child of element.children) {
      if (child.kind !== "element" || SvgNavigation.getAttribute(child, DATA_NOSVG_ID) !== undefined) {
        continue;
      }

      if (SvgNavigation.getAttribute(child, "id") === id) {
        return { element: child, placement };
      }

      const nested = LayerClipSlots.findOwn(child, id, AffineMatrix.multiply(placement, SvgTransformAttribute.elementTransform(child)));

      if (nested !== null) {
        return nested;
      }
    }

    return null;
  }

  private static shapesIn(group: SvgElement, placement: Matrix2D): readonly LayerClipShape[]
  {
    const shapes: LayerClipShape[] = [];

    for (const child of group.children) {
      if (child.kind !== "element" || SvgNavigation.getAttribute(child, DATA_NOSVG_ID) !== undefined) {
        continue;
      }

      if (LAYER_CLIP_SHAPES.has(child.name)) {
        shapes.push({ element: child, placement });
        continue;
      }

      shapes.push(...LayerClipSlots.shapesIn(child, AffineMatrix.multiply(placement, SvgTransformAttribute.elementTransform(child))));
    }

    return shapes;
  }
}
