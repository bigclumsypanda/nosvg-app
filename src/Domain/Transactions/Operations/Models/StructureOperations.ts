import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { LayerSortingRecord } from "@/Domain/Sorting/Models/LayerSortingRecord";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { DocumentState } from "../Interfaces/DocumentState";
import type { DocumentOperation } from "../Types/DocumentOperation";
import { DocumentStateMutations } from "./DocumentStateMutations";
import { OperationError } from "./OperationError";
import { OperationTargets } from "./OperationTargets";

export class StructureOperations
{
  static applyReorder(state: DocumentState, op: Extract<DocumentOperation, { type: "reorder" }>): DocumentState
  {
    const target = SvgNavigation.resolveTarget(state.artwork, op.targetId);

    if (target === undefined) {
      throw new OperationError(`reorder: target '${op.targetId}' not found`, op);
    }

    if (SvgNavigation.getAttribute(target.node, DATA_NOSVG_ID) === BASE_LAYER_ID) {
      throw new OperationError("reorder: the Base layer must remain at the document root", op);
    }

    const parent = SvgNavigation.resolveTarget(state.artwork, op.parentId);

    if (parent === undefined) {
      throw new OperationError(`reorder: parent '${op.parentId}' not found`, op);
    }

    const fromParent = target.path.slice(0, -1);
    const fromIndex = target.path[target.path.length - 1]!;
    OperationTargets.rejectSelfMove([...fromParent, fromIndex], parent.path, op);

    return DocumentStateMutations.withArtwork(state, SvgMutations.moveNode(state.artwork, fromParent, fromIndex, parent.path, op.index));
  }

  static applyReparent(state: DocumentState, op: Extract<DocumentOperation, { type: "reparent" }>): DocumentState
  {
    const target = SvgNavigation.resolveTarget(state.artwork, op.targetId);

    if (target === undefined) {
      throw new OperationError(`reparent: target '${op.targetId}' not found`, op);
    }

    if (SvgNavigation.getAttribute(target.node, DATA_NOSVG_ID) === BASE_LAYER_ID) {
      throw new OperationError("reparent: the Base layer must remain at the document root", op);
    }

    if (target.path.length === 0) {
      throw new OperationError("reparent: cannot move the document root", op);
    }

    const fromParent = target.path.slice(0, -1);
    const fromIndex = target.path[target.path.length - 1]!;
    const toParentPath = op.newParentId === null ? [] : OperationTargets.requirePath(state.artwork, op.newParentId, op);
    const parent = SvgNavigation.nodeAt(state.artwork, toParentPath) as SvgElement;
    OperationTargets.rejectSelfMove([...fromParent, fromIndex], toParentPath, op);

    if (parent.name !== "g" && parent.name !== "svg") {
      throw new OperationError(`reparent: '${op.newParentId ?? "root"}' is a single <${parent.name}>, not a group; only group layers hold child layers`, op);
    }

    const toIndex = op.index ?? parent.children.length;

    return DocumentStateMutations.withArtwork(state, SvgMutations.moveNode(state.artwork, fromParent, fromIndex, toParentPath, toIndex));
  }

  static applyGroup(state: DocumentState, op: Extract<DocumentOperation, { type: "group" }>): DocumentState
  {
    const firstPath = OperationTargets.requirePath(state.artwork, op.childIds[0]!, op);
    const parentPath = firstPath.slice(0, -1);
    const seen = new Set<string>();

    const indices = op.childIds.map((id) => {
      const resolved = SvgNavigation.resolveTarget(state.artwork, id);

      if (resolved === undefined) {
        throw new OperationError(`group: child '${id}' not found`, op);
      }

      if (SvgNavigation.getAttribute(resolved.node, DATA_NOSVG_ID) === BASE_LAYER_ID) {
        throw new OperationError("group: the Base layer cannot be nested", op);
      }

      if (resolved.path.length === 0) {
        throw new OperationError("group: cannot group the document root", op);
      }

      if (!SvgNavigation.pathsEqual(resolved.path.slice(0, -1), parentPath)) {
        throw new OperationError("group: all children must share one parent", op);
      }

      const key = resolved.path.join(".");

      if (seen.has(key)) {
        throw new OperationError("group: child ids must resolve to distinct elements", op);
      }

      seen.add(key);
      const parentIndex = resolved.path[resolved.path.length - 1]!;

      return parentIndex;
    });

    if (SvgNavigation.findByManagedId(state.artwork, op.groupId) !== undefined) {
      throw new OperationError(`group: groupId '${op.groupId}' already exists`, op);
    }

    const wrapper: SvgElement = {
      kind: "element",
      name: "g",
      attrs: [
        [DATA_NOSVG_ID, op.groupId],
        ["id", op.groupId],
      ],
      children: [],
    };

    const artwork = SvgMutations.wrapChildren(state.artwork, parentPath, indices, wrapper);

    const manifest = DocumentStateMutations.withManifest(state, {
      ...state.manifest,
      layers: { ...state.manifest.layers, [op.groupId]: { name: op.groupName } },
    });

    return DocumentStateMutations.withArtwork(manifest, artwork);
  }

  static applyUngroup(state: DocumentState, op: Extract<DocumentOperation, { type: "ungroup" }>): DocumentState
  {
    const groupPath = OperationTargets.requirePath(state.artwork, op.groupId, op);
    const group = SvgNavigation.nodeAt(state.artwork, groupPath);

    if (group.kind === "element" && SvgNavigation.getAttribute(group, DATA_NOSVG_ID) === BASE_LAYER_ID) {
      throw new OperationError("ungroup: the Base layer is permanent", op);
    }

    const unwrapped = SvgMutations.unwrapNode(state.artwork, groupPath);
    const layers = { ...state.manifest.layers };
    const groupRecord = layers[op.groupId];
    delete layers[op.groupId];

    for (const childId of group.kind === "element" ? StructureOperations.managedChildIds(group) : []) {
      const child = layers[childId];

      if (child !== undefined) {
        layers[childId] = LayerSortingRecord.pushDown(groupRecord, child);
      }
    }

    return { ...DocumentStateMutations.withArtwork(state, unwrapped.tree), manifest: { ...state.manifest, layers } };
  }

  private static managedChildIds(element: SvgElement): readonly string[]
  {
    const ids: string[] = [];

    for (const child of element.children) {
      if (child.kind !== "element") {
        continue;
      }

      const id = SvgNavigation.getAttribute(child, DATA_NOSVG_ID);

      if (id === undefined) {
        ids.push(...StructureOperations.managedChildIds(child));
        continue;
      }

      ids.push(id);
    }

    return ids;
  }
}
