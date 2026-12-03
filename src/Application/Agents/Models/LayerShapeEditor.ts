import { PathComponents } from "@/Domain/Editing/Models/PathComponents";
import { PathModel } from "@/Domain/Editing/Models/PathModel";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { LAYER_EDIT_LIMITS } from "../Config/LayerEditLimits";
import type { MutationNotApplied } from "../Interfaces/MutationNotApplied";
import type { LayerShapeChange } from "../Types/LayerShapeChange";
import type { LayerShapeTarget } from "../Types/LayerShapeTarget";
import { LayerShapeThickness } from "./LayerShapeThickness";

export class LayerShapeEditor
{
  static applyKeepingValid(layer: SvgElement, changes: readonly LayerShapeChange[]): { readonly root: SvgElement; readonly notApplied: readonly MutationNotApplied[] }
  {
    let tree: SvgTree = { root: layer, trailing: "" };
    const notApplied: MutationNotApplied[] = [];

    for (const [index, change] of changes.entries()) {
      try {
        tree = LayerShapeEditor.applyOne(tree, change);
      } catch (error) {
        notApplied.push({ index, reason: `edit_layer_shapes: changes[${index}]: ${error instanceof Error ? error.message : String(error)}` });
      }
    }

    return { root: tree.root, notApplied };
  }

  private static applyOne(tree: SvgTree, change: LayerShapeChange): SvgTree
  {
    switch (change.action) {
      case "replace":
        return LayerShapeEditor.replace(tree, change.id, change.svg);

      case "insert":
        return LayerShapeEditor.insert(tree, change);

      case "remove":
        return LayerShapeEditor.remove(tree, change.id);

      case "split":
        return LayerShapeEditor.split(tree, change.id);

      case "thickness":
        return LayerShapeEditor.thicken(tree, change.id, change.by);
    }
  }

  private static replace(tree: SvgTree, id: string, svg: string): SvgTree
  {
    const target = LayerShapeEditor.findShape(tree, id);
    const node = LayerShapeEditor.inheritIds(LayerShapeEditor.parseElement(svg), target.node);

    return SvgMutations.replaceChild(tree, target.path.slice(0, -1), LayerShapeEditor.indexOf(target), node).tree;
  }

  private static insert(tree: SvgTree, change: Extract<LayerShapeChange, { action: "insert" }>): SvgTree
  {
    const parent = LayerShapeEditor.findGroup(tree, change.into);
    const index = change.before === undefined ? parent.node.children.length : LayerShapeEditor.childIndex(parent.node, change.before);

    return SvgMutations.insertChild(tree, parent.path, index, LayerShapeEditor.parseElement(change.svg));
  }

  private static remove(tree: SvgTree, id: string): SvgTree
  {
    const target = LayerShapeEditor.findShape(tree, id);

    return SvgMutations.removeChild(tree, target.path.slice(0, -1), LayerShapeEditor.indexOf(target)).tree;
  }

  private static split(tree: SvgTree, id: string): SvgTree
  {
    const target = LayerShapeEditor.findShape(tree, id);

    if (target.node.name !== "path") {
      throw new Error(`split takes a <path>; '${id}' is a <${target.node.name}>`);
    }

    const parts = PathComponents.of(SvgNavigation.getAttribute(target.node, "d") ?? "");

    if (parts.length < 2) {
      throw new Error(`path '${id}' draws one connected shape; there is nothing to split`);
    }

    if (parts.length > LAYER_EDIT_LIMITS.maxSplitParts) {
      throw new Error(`path '${id}' falls into ${parts.length} pieces, more than ${LAYER_EDIT_LIMITS.maxSplitParts}: it is texture or specks, not parts to split`);
    }

    const group: SvgElement = {
      kind: "element",
      name: "g",
      attrs: target.node.attrs.filter(([name]) => name !== "d"),
      children: parts.map((contours, index): SvgElement => ({ kind: "element", name: "path", attrs: [["id", `${id}-${index + 1}`], ["d", PathModel.serialize(contours)]], children: [] })),
    };

    return SvgMutations.replaceChild(tree, target.path.slice(0, -1), LayerShapeEditor.indexOf(target), group).tree;
  }

  private static thicken(tree: SvgTree, id: string, by: number): SvgTree
  {
    const target = LayerShapeEditor.findShape(tree, id);

    return SvgMutations.replaceChild(tree, target.path.slice(0, -1), LayerShapeEditor.indexOf(target), LayerShapeThickness.apply(target.node, by)).tree;
  }

  private static findShape(tree: SvgTree, id: string): LayerShapeTarget
  {
    const found = SvgNavigation.findBySvgId(tree, id);

    if (found === undefined) {
      throw new Error(`no shape with id '${id}' in this layer; get_layer shows the ids`);
    }

    if (found.path.length === 0) {
      throw new Error(`'${id}' is the layer itself; use replace_layer or delete_layer`);
    }

    return found;
  }

  private static findGroup(tree: SvgTree, id: string | undefined): LayerShapeTarget
  {
    if (id === undefined) {
      return { node: tree.root, path: [] };
    }

    const found = SvgNavigation.findBySvgId(tree, id);

    if (found === undefined || found.node.name !== "g") {
      throw new Error(`into '${id}' must be the id of a <g> in this layer`);
    }

    return found;
  }

  private static childIndex(parent: SvgElement, id: string): number
  {
    const index = parent.children.findIndex((child) => child.kind === "element" && SvgNavigation.getAttribute(child, "id") === id);

    if (index === -1) {
      throw new Error(`before '${id}' is not a direct child of the group being inserted into`);
    }

    return index;
  }

  private static indexOf(found: LayerShapeTarget): number
  {
    return found.path[found.path.length - 1] ?? 0;
  }

  private static parseElement(svg: string): SvgElement
  {
    const node = SvgTreeParser.parseFragment(svg);

    if (node.kind !== "element") {
      throw new Error("svg must be an SVG element");
    }

    return node;
  }

  private static inheritIds(node: SvgElement, old: SvgElement): SvgElement
  {
    const inherited = [DATA_NOSVG_ID, "id"]
      .filter((name) => SvgNavigation.getAttribute(node, name) === undefined)
      .flatMap((name) => {
        const value = SvgNavigation.getAttribute(old, name);

        return value === undefined ? [] : [[name, value] as const];
      });

    return { ...node, attrs: [...inherited, ...node.attrs] };
  }
}
