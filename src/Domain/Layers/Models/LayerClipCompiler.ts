import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { SvgTransformAttribute } from "@/Domain/Geometry/Models/SvgTransformAttribute";
import { ElementIdCollector } from "@/Domain/Transactions/Operations/Models/ElementIdCollector";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";
import { LAYER_CLIP_ATTRIBUTE, LAYER_CLIP_PATH_ID_PREFIX, LAYER_CLIP_SHAPE_DROPPED_ATTRIBUTES } from "../Config/LayerClipConfig";
import type { LayerClipChild } from "../Interfaces/LayerClipChild";
import type { LayerClipOutput } from "../Interfaces/LayerClipOutput";
import type { LayerClipShape } from "../Interfaces/LayerClipShape";
import { LayerClipSlots } from "./LayerClipSlots";

export class LayerClipCompiler
{
  static applies(artwork: string): boolean
  {
    return artwork.includes(LAYER_CLIP_ATTRIBUTE);
  }

  static compile(tree: SvgTree): SvgTree
  {
    const clipPaths: SvgElement[] = [];
    const taken = new Set([...ElementIdCollector.collectAllElementIds(tree), ...ElementIdCollector.collectAllManagedIds(tree)]);
    const root = LayerClipCompiler.visit(tree.root, { clipPaths, taken });

    if (clipPaths.length === 0) {
      return tree;
    }

    const defs: SvgElement = { kind: "element", name: "defs", attrs: [], children: clipPaths };

    return { ...tree, root: { ...root, children: [...root.children, defs] } };
  }

  private static visit(element: SvgElement, output: LayerClipOutput): SvgElement
  {
    const children = element.children.map((child) => child.kind === "element" ? LayerClipCompiler.visit(child, output) : child);
    const visited: SvgElement = { ...element, children };
    const slotId = LayerClipSlots.slotIdOf(element);

    if (slotId === null || SvgNavigation.getAttribute(element, DATA_NOSVG_ID) === undefined) {
      return visited;
    }

    const shapes = LayerClipSlots.shapesOf(element, slotId);

    if (shapes.length === 0) {
      return visited;
    }

    let clipped = visited;

    for (const child of LayerClipSlots.childLayersOf(element)) {
      clipped = LayerClipCompiler.clipChild(clipped, child, { shapes, output });
    }

    return clipped;
  }

  private static clipChild(parent: SvgElement, child: LayerClipChild, context: { readonly shapes: readonly LayerClipShape[]; readonly output: LayerClipOutput }): SvgElement
  {
    return LayerClipCompiler.updateAt(parent, child.path, (node) => {
      const hasOwnClip = SvgNavigation.getAttribute(node, "clip-path") !== undefined;
      const space = hasOwnClip ? child.wrappers : AffineMatrix.multiply(child.wrappers, SvgTransformAttribute.elementTransform(node));
      const clipPath = LayerClipCompiler.clipPath(space, context.shapes, LayerClipCompiler.mintId(child.id, context.output.taken));

      if (clipPath === null) {
        return node;
      }

      context.output.clipPaths.push(clipPath.element);
      const reference = `url(#${clipPath.id})`;

      if (hasOwnClip) {
        return { kind: "element", name: "g", attrs: [["clip-path", reference]], children: [node] };
      }

      return { ...node, attrs: [...node.attrs, ["clip-path", reference]] };
    });
  }

  private static clipPath(space: Matrix2D, shapes: readonly LayerClipShape[], id: string): { readonly id: string; readonly element: SvgElement } | null
  {
    let inverse: Matrix2D;

    try {
      inverse = AffineMatrix.invert(space);
    } catch {
      return null;
    }

    const copies = shapes.map((shape) => LayerClipCompiler.shapeCopy(shape, inverse));

    return { id, element: { kind: "element", name: "clipPath", attrs: [["id", id], ["clipPathUnits", "userSpaceOnUse"]], children: copies } };
  }

  private static shapeCopy(shape: LayerClipShape, inverse: Matrix2D): SvgElement
  {
    const placement = AffineMatrix.multiply(inverse, AffineMatrix.multiply(shape.placement, SvgTransformAttribute.elementTransform(shape.element)));
    const attrs = shape.element.attrs.filter(([name]) => !LAYER_CLIP_SHAPE_DROPPED_ATTRIBUTES.has(name));

    return { ...shape.element, attrs: [...attrs, ["transform", AffineMatrix.serialize(placement)]] };
  }

  private static mintId(childId: string, taken: Set<string>): string
  {
    const base = `${LAYER_CLIP_PATH_ID_PREFIX}${childId}`;
    let candidate = base;

    for (let suffix = 2; taken.has(candidate); suffix += 1) {
      candidate = `${base}-${suffix}`;
    }

    taken.add(candidate);

    return candidate;
  }

  private static updateAt(element: SvgElement, path: readonly number[], update: (node: SvgElement) => SvgElement): SvgElement
  {
    const [index, ...rest] = path;

    if (index === undefined) {
      return update(element);
    }

    const children = element.children.map((child, position): SvgNode => {
      if (position !== index || child.kind !== "element") {
        return child;
      }

      return LayerClipCompiler.updateAt(child, rest, update);
    });

    return { ...element, children };
  }
}
