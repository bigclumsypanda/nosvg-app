import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

import { NON_PAINTING_ROOT_ELEMENTS, SPLITTABLE_DRAW_ORDER_ELEMENTS } from "../Config/DrawOrderElements";
import type { DrawOrderItem } from "../Interfaces/DrawOrderItem";
import type { DrawOrderLink } from "../Interfaces/DrawOrderLink";
import type { SortingKey } from "../Interfaces/SortingKey";
import { LayerSortingResolver } from "./LayerSortingResolver";

export class DrawOrderItemCollector
{
  private readonly resolver: LayerSortingResolver;
  private readonly uniformity = new Map<string, boolean>();
  private readonly items: DrawOrderItem[] = [];

  private constructor(resolver: LayerSortingResolver)
  {
    this.resolver = resolver;
  }

  static collect(artwork: SvgTree, resolver: LayerSortingResolver): readonly DrawOrderItem[] | null
  {
    const collector = new DrawOrderItemCollector(resolver);
    const rootKey = resolver.rootKey();

    if (collector.isUniform(artwork.root, [], rootKey)) {
      return null;
    }

    const rootLink: DrawOrderLink = { element: artwork.root, pathKey: "" };

    for (const [index, child] of artwork.root.children.entries()) {
      collector.visit(child, [index], [rootLink], rootKey);
    }

    return collector.items;
  }

  private visit(node: SvgNode, path: ChildPath, chain: readonly DrawOrderLink[], inherited: SortingKey): void
  {
    if (node.kind !== "element") {
      this.items.push({ node, path, chain, key: inherited });

      return;
    }

    const isRootChild = chain.length === 1;

    if (isRootChild && NON_PAINTING_ROOT_ELEMENTS.has(node.name)) {
      this.items.push({ node, path, chain, key: { rank: Number.NEGATIVE_INFINITY, order: 0 } });

      return;
    }

    const key = this.resolver.keyOf(node, inherited);

    if (!SPLITTABLE_DRAW_ORDER_ELEMENTS.has(node.name) || this.isUniform(node, path, key)) {
      this.items.push({ node, path, chain, key });

      return;
    }

    const link: DrawOrderLink = { element: node, pathKey: path.join(".") };

    for (const [index, child] of node.children.entries()) {
      this.visit(child, [...path, index], [...chain, link], key);
    }
  }

  private isUniform(element: SvgElement, path: ChildPath, key: SortingKey): boolean
  {
    const pathKey = path.join(".");
    const known = this.uniformity.get(pathKey);

    if (known !== undefined) {
      return known;
    }

    let uniform = true;

    for (const [index, child] of element.children.entries()) {
      if (child.kind !== "element") {
        continue;
      }

      const childKey = this.resolver.keyOf(child, key);

      if (!LayerSortingResolver.sameKey(childKey, key) || !this.isUniform(child, [...path, index], childKey)) {
        uniform = false;
        break;
      }
    }

    this.uniformity.set(pathKey, uniform);

    return uniform;
  }
}
