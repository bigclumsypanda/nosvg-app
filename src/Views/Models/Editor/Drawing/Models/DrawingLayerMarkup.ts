import { EditTree } from "@/Domain/Editing/Models/EditTree";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { DrawOrderCompiler } from "@/Domain/Sorting/Models/DrawOrderCompiler";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

import type { DrawingLayerMarkupInput } from "../Interfaces/DrawingLayerMarkupInput";

export class DrawingLayerMarkup
{
  static layerOnly(input: DrawingLayerMarkupInput): string | null
  {
    const placed = DrawingLayerMarkup.place(input);

    return placed === null ? null : DrawingLayerMarkup.paint(DrawingLayerMarkup.isolate(placed.tree, placed.path), input);
  }

  static split(input: DrawingLayerMarkupInput & { readonly movingKeys: readonly string[] }): { readonly still: string; readonly moving: string } | null
  {
    const still = input.movingKeys.reduce((root, key) => DrawingLayerMarkup.setOn(root, key, "display", "none"), input.root);
    const hidden: SvgElement = { ...input.root, attrs: [...input.root.attrs.filter(([name]) => name !== "visibility"), ["visibility", "hidden"]] };
    const moving = input.movingKeys.reduce((root, key) => DrawingLayerMarkup.setOn(root, key, "visibility", "visible"), hidden);
    const stillMarkup = DrawingLayerMarkup.layerOnly({ ...input, root: still });
    const movingMarkup = DrawingLayerMarkup.layerOnly({ ...input, root: moving });

    return stillMarkup === null || movingMarkup === null ? null : { still: stillMarkup, moving: movingMarkup };
  }

  private static place(input: DrawingLayerMarkupInput): { readonly tree: SvgTree; readonly path: ChildPath } | null
  {
    let tree: SvgTree;

    try {
      tree = SvgTreeParser.parse(input.content.artwork);
    } catch {
      return null;
    }

    const existing = SvgNavigation.findByManagedId(tree, input.layerId);

    if (existing !== undefined && existing.path.length > 0) {
      const replaced = SvgMutations.replaceChild(tree, existing.path.slice(0, -1), existing.path[existing.path.length - 1] ?? 0, input.root).tree;

      return { tree: replaced, path: existing.path };
    }

    const base = SvgNavigation.findByManagedId(tree, BASE_LAYER_ID);
    const parentPath = base?.path ?? [];
    const parent = base?.node ?? tree.root;

    return { tree: SvgMutations.insertChild(tree, parentPath, parent.children.length, input.root), path: [...parentPath, parent.children.length] };
  }

  private static isolate(tree: SvgTree, path: ChildPath): SvgTree
  {
    let isolated = tree;

    for (const [index, child] of tree.root.children.entries()) {
      if (child.kind === "element" && child.name !== "defs") {
        isolated = SvgMutations.setAttribute(isolated, [index], "visibility", "hidden");
      }
    }

    const layer = SvgNavigation.nodeAt(isolated, path);
    const ownVisibility = layer.kind === "element" ? SvgNavigation.getAttribute(layer, "visibility") : undefined;

    return ownVisibility === "hidden" ? isolated : SvgMutations.setAttribute(isolated, path, "visibility", "visible");
  }

  private static paint(tree: SvgTree, input: DrawingLayerMarkupInput): string
  {
    try {
      return SvgSerializer.serialize(DrawOrderCompiler.compile({ artwork: tree, manifest: input.content.manifest, sortingLayers: input.sortingLayers }).artwork);
    } catch {
      return SvgSerializer.serialize(tree);
    }
  }

  private static setOn(root: SvgElement, key: string, name: string, value: string): SvgElement
  {
    const located = EditTree.locate(root, key);

    if (located === undefined) {
      return root;
    }

    return SvgMutations.setAttribute({ root, trailing: "" }, located.path, name, value).root;
  }
}
