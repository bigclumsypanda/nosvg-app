import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";
import type { LayerSummary } from "../Interfaces/LayerSummary";
import type { SemanticNode } from "../Interfaces/SemanticNode";
import type { SemanticTree } from "../Interfaces/SemanticTree";
import { SemanticVisibility } from "./SemanticVisibility";

export class SemanticTreeProjector
{
  static project(state: {
    readonly artwork: SvgTree;
    readonly manifest: NoSvgManifest;
  }): SemanticTree
  {
    const roots: SemanticNode[] = [];
    const byId = new Map<string, SemanticNode>();
    const svg = state.artwork.root;

    for (let index = 0; index < svg.children.length; index++) {
      const child = svg.children[index];

      if (child?.kind !== "element") {
        continue;
      }

      const node = SemanticTreeProjector.projectManagedElement(state.artwork, child, [index], state.manifest, byId, null);

      if (node !== null) {
        roots.push(node);
      }
    }

    return { roots, byId };
  }

  private static projectManagedElement(tree: SvgTree, element: SvgElement, path: ChildPath, manifest: NoSvgManifest, byId: Map<string, SemanticNode>, parentId: string | null): SemanticNode | null
  {
    const id = SvgNavigation.getAttribute(element, "data-nosvg-id");

    if (id === undefined || id.length === 0) {
      return null;
    }

    const record = manifest.layers[id];
    const visible = SemanticVisibility.effectiveVisibility(tree, path);
    const children = SemanticTreeProjector.projectManagedChildren(tree, element, path, manifest, byId, id);

    const node: SemanticNode = {
      id,
      parentId,
      name: record?.name ?? id,
      description: record?.description,
      tags: record?.tags ?? [],
      locked: record?.locked ?? false,
      visible,
      path,
      children,
      container: element.name === "g",
      parameterIds: (record?.params ?? []).map((parameter) => parameter.id),
      metadataMissing: record === undefined,
      summary: SemanticTreeProjector.summarize(element, id, record, visible, children),
    };

    byId.set(id, node);

    return node;
  }

  private static projectManagedChildren(tree: SvgTree, parent: SvgElement, parentPath: ChildPath, manifest: NoSvgManifest, byId: Map<string, SemanticNode>, parentId: string): SemanticNode[]
  {
    const children: SemanticNode[] = [];

    for (let index = 0; index < parent.children.length; index++) {
      const child = parent.children[index];

      if (child?.kind !== "element") {
        continue;
      }

      const childPath = [...parentPath, index];

      if (SvgNavigation.getAttribute(child, "data-nosvg-id") !== undefined) {
        const managed = SemanticTreeProjector.projectManagedElement(tree, child, childPath, manifest, byId, parentId);

        if (managed !== null) {
          children.push(managed);
        }

        continue;
      }

      children.push(...SemanticTreeProjector.projectManagedChildren(tree, child, childPath, manifest, byId, parentId));
    }

    return children;
  }

  private static summarize(element: SvgElement, id: string, record: NoSvgManifest["layers"][string] | undefined, visible: boolean, children: readonly SemanticNode[]): LayerSummary
  {
    let primitives = 0;

    const visit = (current: SvgElement): void => {
      for (const child of current.children) {
        if (child.kind !== "element") {
          continue;
        }

        if (SvgNavigation.getAttribute(child, "data-nosvg-id") === undefined) {
          primitives += 1;
        }

        visit(child);
      }
    };

    visit(element);

    return {
      id,
      name: record?.name ?? id,
      description: record?.description,
      tags: record?.tags ?? [],
      locked: record?.locked ?? false,
      visible,
      managedChildCount: children.length,
      primitiveCount: primitives,
      parameterCount: (record?.params ?? []).length,
    };
  }
}
