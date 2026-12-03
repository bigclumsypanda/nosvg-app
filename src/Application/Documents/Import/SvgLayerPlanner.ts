import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

import { MAX_GENERATED_LAYERS, NON_GRAPHICAL_ELEMENTS, PRESENTATION_ATTRIBUTES } from "../Config/SvgImportConfig";
import type { LayerCandidate } from "../Interfaces/LayerCandidate";
import type { LayerPlan } from "../Interfaces/LayerPlan";
import { SvgLayerNaming } from "./SvgLayerNaming";
import { SvgManagedIdAllocator } from "./SvgManagedIdAllocator";

export class SvgLayerPlanner
{
  static planLayers(tree: SvgTree): LayerPlan
  {
    const initialCandidates = SvgLayerPlanner.collectLayerCandidates(tree.root, null, false, false);

    const generatedCandidates = initialCandidates.filter((candidate) =>
      candidate.element !== tree.root
      && SvgNavigation.getAttribute(candidate.element, DATA_NOSVG_ID) === undefined
    );

    const visibleManagedCount = SvgLayerPlanner.countVisibleManagedElements(tree.root);
    const visibleChildren = SvgLayerPlanner.graphicalRootChildren(tree.root);

    const needsCoarseGroup = visibleChildren.length > 0
      && ((generatedCandidates.length === 0 && visibleManagedCount === 0)
        || generatedCandidates.length > MAX_GENERATED_LAYERS);

    if (!needsCoarseGroup) {
      return { tree, candidates: initialCandidates, coarseGrouping: false };
    }

    const wrapper = SvgLayerPlanner.createImportedWrapper(visibleChildren);
    const rootChildren = SvgLayerPlanner.replaceGraphicalRootChildren(tree.root, wrapper);

    const coarseTree: SvgTree = {
      root: { ...tree.root, children: rootChildren },
      trailing: tree.trailing,
    };

    return {
      tree: coarseTree,
      candidates: SvgLayerPlanner.collectLayerCandidates(coarseTree.root, wrapper, false, false),
      coarseGrouping: true,
    };
  }

  static assignManagedIds(tree: SvgTree, candidates: readonly LayerCandidate[], coarseGrouping: boolean): { readonly tree: SvgTree; readonly generatedCount: number }
  {
    const reserved = new Set<string>();
    SvgManagedIdAllocator.collectAttributeValues(tree.root, "id", reserved);
    SvgManagedIdAllocator.collectAttributeValues(tree.root, DATA_NOSVG_ID, reserved);
    const generated = new Map<SvgElement, string>();
    let groupNumber = 0;

    for (const candidate of candidates) {
      if (coarseGrouping && !candidate.forced) {
        continue;
      }

      if (
        SvgNavigation.getAttribute(candidate.element, DATA_NOSVG_ID) !== undefined
        || candidate.element.name !== "g"
      ) {
        continue;
      }

      groupNumber += 1;
      const base = candidate.forced ? "imported-artwork" : `imported-${SvgManagedIdAllocator.slugify(candidate.name ?? candidate.sourceId ?? `group-${groupNumber}`)}`;
      const managedId = SvgManagedIdAllocator.allocateManagedId(base, reserved);
      reserved.add(managedId);
      generated.set(candidate.element, managedId);
    }

    return {
      tree: {
        root: SvgLayerPlanner.addManagedIds(tree.root, generated),
        trailing: tree.trailing,
      },
      generatedCount: generated.size,
    };
  }

  private static collectLayerCandidates(element: SvgElement, forcedElement: SvgElement | null, parentIsRoot: boolean, inDefinitions: boolean): LayerCandidate[]
  {
    const candidates: LayerCandidate[] = [];
    const nestedInDefinitions = inDefinitions || element.name === "defs";
    const managedId = SvgNavigation.getAttribute(element, DATA_NOSVG_ID);

    if (
      managedId !== undefined
      || element === forcedElement
      || (!nestedInDefinitions && SvgLayerPlanner.isSemanticGroup(element, parentIsRoot))
    ) {
      candidates.push({
        element,
        sourceId: SvgNavigation.getAttribute(element, "id"),
        name: SvgLayerNaming.layerName(element),
        description: SvgLayerNaming.layerDescription(element),
        forced: element === forcedElement,
      });
    }

    for (const child of element.children) {
      if (child.kind !== "element") {
        continue;
      }

      candidates.push(...SvgLayerPlanner.collectLayerCandidates(child, forcedElement, element.name === "svg", nestedInDefinitions));
    }

    return candidates;
  }

  private static isSemanticGroup(element: SvgElement, parentIsRoot: boolean): boolean
  {
    if (element.name !== "g") {
      return false;
    }

    if (parentIsRoot) {
      return true;
    }

    if (SvgNavigation.getAttribute(element, "id") !== undefined) {
      return true;
    }

    if (SvgLayerNaming.layerName(element) !== undefined || SvgLayerNaming.layerDescription(element) !== undefined) {
      return true;
    }

    return element.attrs.some(([name]) => PRESENTATION_ATTRIBUTES.has(name));
  }

  private static countVisibleManagedElements(root: SvgElement): number
  {
    let count = 0;
    visit(root, false);

    return count;

    function visit(element: SvgElement, inDefinitions: boolean): void
    {
      const currentInDefinitions = inDefinitions || element.name === "defs";

      if (!currentInDefinitions && SvgNavigation.getAttribute(element, DATA_NOSVG_ID) !== undefined) {
        count += 1;
      }

      for (const child of element.children) {
        if (child.kind === "element") {
          visit(child, currentInDefinitions);
        }
      }
    }
  }

  private static graphicalRootChildren(root: SvgElement): readonly SvgElement[]
  {
    return root.children.filter((child): child is SvgElement => child.kind === "element" && !NON_GRAPHICAL_ELEMENTS.has(child.name));
  }

  private static createImportedWrapper(children: readonly SvgElement[]): SvgElement
  {
    return { kind: "element", name: "g", attrs: [], children: [...children] };
  }

  private static replaceGraphicalRootChildren(root: SvgElement, wrapper: SvgElement): readonly SvgNode[]
  {
    const indices = root.children.reduce<number[]>((result, child, index) => {
      if (child.kind === "element" && !NON_GRAPHICAL_ELEMENTS.has(child.name)) {
        result.push(index);
      }

      return result;
    }, []);

    if (indices.length === 0) {
      return root.children;
    }

    const firstIndex = indices[0]!;
    const graphical = new Set(indices);
    const children = root.children.filter((_, index) => !graphical.has(index));
    children.splice(firstIndex, 0, wrapper);

    return children;
  }

  private static addManagedIds(element: SvgElement, generated: ReadonlyMap<SvgElement, string>): SvgElement
  {
    const managedId = generated.get(element);
    const attrs = managedId === undefined ? element.attrs : [...element.attrs, [DATA_NOSVG_ID, managedId] as const];

    return {
      ...element,
      attrs,
      children: element.children.map((child) => child.kind === "element" ? SvgLayerPlanner.addManagedIds(child, generated) : child),
    };
  }
}
