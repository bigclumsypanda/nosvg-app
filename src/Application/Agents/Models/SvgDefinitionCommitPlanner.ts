import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { ElementIdCollector } from "@/Domain/Transactions/Operations/Models/ElementIdCollector";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import { SVG_DEFINITION_CONFIG } from "../Config/SvgDefinitionToolConfig";

export class SvgDefinitionCommitPlanner
{
  static operations(tree: SvgTree, definition: SvgElement): readonly DocumentOperation[]
  {
    const xml = SvgSerializer.toXml(definition);
    const definitionId = SvgNavigation.getAttribute(definition, "id");

    if (definitionId !== undefined && SvgDefinitionCommitPlanner.isRedefinable(tree, definitionId)) {
      return [{ type: "replace_subtree", targetId: definitionId, subtreeXml: xml }];
    }

    const container = SvgNavigation.findBySvgId(tree, SVG_DEFINITION_CONFIG.defsContainerId);

    if (container === undefined) {
      return [{
        type: "add_subtree",
        parentId: BASE_LAYER_ID,
        index: 0,
        subtreeXml: `<defs id="${SVG_DEFINITION_CONFIG.defsContainerId}">${xml}</defs>`,
      }];
    }

    return [{ type: "add_subtree", parentId: SVG_DEFINITION_CONFIG.defsContainerId, index: null, subtreeXml: xml }];
  }

  // Never take over an id another element owns: replace_subtree would delete it, or ids would duplicate.
  static claimId(tree: SvgTree, requestedId: string | undefined, base: string): string
  {
    if (requestedId === undefined) {
      return SvgDefinitionCommitPlanner.uniqueId(tree, base);
    }

    if (SvgDefinitionCommitPlanner.isRedefinable(tree, requestedId)) {
      return requestedId;
    }

    return SvgDefinitionCommitPlanner.uniqueId(tree, requestedId);
  }

  static uniqueId(tree: SvgTree, base: string): string
  {
    const taken = new Set([...ElementIdCollector.collectAllElementIds(tree), ...ElementIdCollector.collectAllManagedIds(tree)]);

    if (!taken.has(base)) {
      return base;
    }

    for (let suffix = 2;; suffix++) {
      const candidate = `${base}-${suffix}`;

      if (!taken.has(candidate)) {
        return candidate;
      }
    }
  }

  private static isRedefinable(tree: SvgTree, id: string): boolean
  {
    const existing = SvgNavigation.findBySvgId(tree, id);
    const container = SvgNavigation.findBySvgId(tree, SVG_DEFINITION_CONFIG.defsContainerId);

    if (existing === undefined || container === undefined) {
      return false;
    }

    return SvgDefinitionCommitPlanner.isInside(existing.path, container.path);
  }

  private static isInside(path: ChildPath, containerPath: ChildPath): boolean
  {
    return path.length > containerPath.length && containerPath.every((index, depth) => path[depth] === index);
  }
}
