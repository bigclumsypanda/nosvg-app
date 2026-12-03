import type { IndexedElement } from "@/Application/Documents/Interfaces/IndexedElement";
import type { SubtreeExtractionWarning } from "@/Application/Documents/Interfaces/SubtreeExtractionWarning";
import { SubtreeDependencyCollector } from "@/Application/Documents/Subtree/SubtreeDependencyCollector";
import { SubtreeIdRewriter } from "@/Application/Documents/Subtree/SubtreeIdRewriter";
import { SubtreePresentationContext } from "@/Application/Documents/Subtree/SubtreePresentationContext";
import { SubtreeStandaloneRootBuilder } from "@/Application/Documents/Subtree/SubtreeStandaloneRootBuilder";
import { SubtreeTreeWalker } from "@/Application/Documents/Subtree/SubtreeTreeWalker";
import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

export class LayeredExportFragmentBuilder
{
  static buildFragment(input: {
    readonly tree: SvgTree;
    readonly targetPath: ChildPath;
    readonly keepPaths: readonly ChildPath[] | null;
    readonly sharedViewBox: ViewBox;
    readonly idIndex: ReadonlyMap<string, IndexedElement>;
    readonly neutralizeVisibility: boolean;
    readonly neutralizePaths?: readonly ChildPath[];
    readonly warnings: SubtreeExtractionWarning[];
  }): string
  {
    const target = SvgNavigation.nodeAt(input.tree, input.targetPath);

    if (target.kind !== "element") {
      throw new Error(`layered export fragment at ${input.targetPath.join(".")} is not an element`);
    }

    const full = SubtreeTreeWalker.cloneElement(target);
    const stripTargets = [...(input.neutralizeVisibility ? [input.targetPath] : []), ...(input.neutralizePaths ?? [])];
    const stripped = LayeredExportFragmentBuilder.stripAtPaths(full, input.targetPath, stripTargets);
    const pruned = LayeredExportFragmentBuilder.pruneClone(stripped, input.targetPath, input.keepPaths);
    const inherited = SubtreePresentationContext.inheritedPresentationAttributes(input.tree, input.targetPath);
    const baked = LayeredExportFragmentBuilder.applyBakedContext(pruned, input.tree, input.targetPath, inherited, input.neutralizeVisibility);
    const content = SubtreeIdRewriter.applyPolicy(baked, "clean-export");
    const selectedContent = LayeredExportFragmentBuilder.collectKeptSourceElements(input.tree, input.targetPath, input.keepPaths);

    const dependencies = SubtreeDependencyCollector.collect({
      warnings: input.warnings,
      idIndex: input.idIndex,
      selectedContent,
      selectedContentIds: LayeredExportFragmentBuilder.collectElementIds(selectedContent),
      referenceRoots: [content],
    });

    const definitionNodes = dependencies.dependencies.map((dependency) => SubtreeIdRewriter.applyPolicy(dependency, "clean-export"));
    const rewritten = SubtreeIdRewriter.rewriteOutputIdsAndReferences([content], definitionNodes, input.warnings, "clean-export");
    const root = SubtreeStandaloneRootBuilder.create(input.tree.root, input.sharedViewBox, rewritten, "clean-export");

    return SvgSerializer.serialize({ root, trailing: "" });
  }

  private static pruneClone(target: SvgElement, targetPath: ChildPath, keepPaths: readonly ChildPath[] | null): SvgElement
  {
    if (keepPaths === null) {
      return target;
    }

    return LayeredExportFragmentBuilder.pruneElement(target, targetPath, keepPaths);
  }

  private static stripAtPaths(element: SvgElement, path: ChildPath, targets: readonly ChildPath[]): SvgElement
  {
    const strip = targets.some((candidate) => SvgNavigation.pathsEqual(candidate, path));
    const attrs = strip ? LayeredExportFragmentBuilder.withoutHidingAttributes(element.attrs) : [...element.attrs];
    const children: SvgNode[] = [];

    for (let index = 0; index < element.children.length; index += 1) {
      const child = element.children[index];

      if (child?.kind !== "element") {
        if (child !== undefined) {
          children.push(SubtreeTreeWalker.cloneNode(child));
        }

        continue;
      }

      children.push(LayeredExportFragmentBuilder.stripAtPaths(child, [...path, index], targets));
    }

    return { ...element, attrs, children };
  }

  private static pruneElement(element: SvgElement, path: ChildPath, keepPaths: readonly ChildPath[]): SvgElement
  {
    const children: SvgNode[] = [];

    for (let index = 0; index < element.children.length; index += 1) {
      const child = element.children[index];

      if (child?.kind !== "element") {
        if (child !== undefined && LayeredExportFragmentBuilder.keepLeaf(path, keepPaths)) {
          children.push(SubtreeTreeWalker.cloneNode(child));
        }

        continue;
      }

      const childPath = [...path, index];

      if (LayeredExportFragmentBuilder.isKeptSubtree(childPath, keepPaths)) {
        children.push(SubtreeTreeWalker.cloneElement(child));

        continue;
      }

      if (LayeredExportFragmentBuilder.isAboveKept(childPath, keepPaths)) {
        children.push(LayeredExportFragmentBuilder.pruneElement(child, childPath, keepPaths));
      }
    }

    return { ...element, attrs: [...element.attrs], children };
  }

  private static isKeptSubtree(path: ChildPath, keepPaths: readonly ChildPath[]): boolean
  {
    return keepPaths.some((kept) => SvgNavigation.isPathWithinOrEqual(kept, path));
  }

  private static isAboveKept(path: ChildPath, keepPaths: readonly ChildPath[]): boolean
  {
    return keepPaths.some((kept) => SvgNavigation.isPathWithinOrEqual(path, kept));
  }

  private static keepLeaf(path: ChildPath, keepPaths: readonly ChildPath[]): boolean
  {
    return keepPaths.some((kept) => SvgNavigation.isPathWithinOrEqual(path, kept) || SvgNavigation.isPathWithinOrEqual(kept, path));
  }

  private static withoutHidingAttributes(attrs: readonly (readonly [string, string])[]): Array<readonly [string, string]>
  {
    const cleaned: Array<readonly [string, string]> = [];

    for (const [name, value] of attrs) {
      if (name === "display" && value === "none") {
        continue;
      }

      if (name === "visibility" && (value === "hidden" || value === "collapse")) {
        continue;
      }

      if (name === "style") {
        const restyled = LayeredExportFragmentBuilder.withoutHidingStyle(value);

        if (restyled !== null) {
          cleaned.push([name, restyled]);
        }

        continue;
      }

      cleaned.push([name, value]);
    }

    return cleaned;
  }

  private static withoutHidingStyle(style: string): string | null
  {
    const kept: string[] = [];

    for (const declaration of style.split(";")) {
      const separator = declaration.indexOf(":");

      if (separator <= 0) {
        continue;
      }

      const property = declaration.slice(0, separator).trim();
      const value = declaration.slice(separator + 1).trim();

      if ((property === "display" && value === "none") || (property === "visibility" && (value === "hidden" || value === "collapse"))) {
        continue;
      }

      if (property.length > 0 && value.length > 0) {
        kept.push(`${property}:${value}`);
      }
    }

    return kept.length === 0 ? null : kept.join(";");
  }

  private static applyBakedContext(node: SvgElement, tree: SvgTree, path: ChildPath, inherited: ReadonlyMap<string, string>, neutralizeVisibility: boolean): SvgElement
  {
    if (!neutralizeVisibility) {
      return SubtreePresentationContext.applyRootContext(node, tree, path, inherited);
    }

    const visibleInherited = new Map(inherited);

    visibleInherited.delete("display");
    visibleInherited.delete("visibility");

    return SubtreePresentationContext.applyRootContext(node, tree, path, visibleInherited);
  }

  private static collectKeptSourceElements(tree: SvgTree, targetPath: ChildPath, keepPaths: readonly ChildPath[] | null): ReadonlySet<SvgElement>
  {
    const elements = new Set<SvgElement>();
    const target = SvgNavigation.nodeAt(tree, targetPath);

    if (target.kind !== "element") {
      return elements;
    }

    if (keepPaths === null) {
      SubtreeTreeWalker.visitElements(target, targetPath, (element) => {
        elements.add(element);
      });

      return elements;
    }

    SubtreeTreeWalker.visitElements(target, targetPath, (element, path) => {
      if (keepPaths.some((kept) => SvgNavigation.isPathWithinOrEqual(kept, path) || SvgNavigation.isPathWithinOrEqual(path, kept))) {
        elements.add(element);
      }
    });

    return elements;
  }

  private static collectElementIds(elements: ReadonlySet<SvgElement>): ReadonlySet<string>
  {
    const ids = new Set<string>();

    for (const element of elements) {
      const id = SvgNavigation.getAttribute(element, "id");

      if (id !== undefined) {
        ids.add(id);
      }
    }

    return ids;
  }
}
