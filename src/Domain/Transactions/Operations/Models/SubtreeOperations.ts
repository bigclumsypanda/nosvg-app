import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import type { DocumentState } from "../Interfaces/DocumentState";
import type { DocumentOperation } from "../Types/DocumentOperation";
import { DocumentStateMutations } from "./DocumentStateMutations";
import { ElementIdCollector } from "./ElementIdCollector";
import { ManifestRecordBookkeeper } from "./ManifestRecordBookkeeper";
import { OperationError } from "./OperationError";
import { OperationTargets } from "./OperationTargets";

export class SubtreeOperations
{
  static applyAddSubtree(state: DocumentState, op: Extract<DocumentOperation, { type: "add_subtree" }>): DocumentState
  {
    const node = SvgTreeParser.parseFragment(op.subtreeXml);
    const parentPath = OperationTargets.resolveParentPath(state.artwork, op.parentId);
    const parent = SvgNavigation.nodeAt(state.artwork, parentPath) as SvgElement;
    const index = op.index ?? parent.children.length;
    const artwork = SvgMutations.insertChild(state.artwork, parentPath, index, node);
    OperationTargets.assertUniqueManagedIds(artwork, op);
    const manifest = ManifestRecordBookkeeper.add(state.manifest, ElementIdCollector.collectManagedIds(node));

    return { ...DocumentStateMutations.withArtwork(state, artwork), manifest };
  }

  static applyReplaceSubtree(state: DocumentState, op: Extract<DocumentOperation, { type: "replace_subtree" }>): DocumentState
  {
    const resolved = SvgNavigation.resolveTarget(state.artwork, op.targetId);

    if (resolved === undefined) {
      throw new OperationError(`replace_subtree: target '${op.targetId}' not found`, op);
    }

    const node = SvgTreeParser.parseFragment(op.subtreeXml);

    if (
      SvgNavigation.getAttribute(resolved.node, DATA_NOSVG_ID) === BASE_LAYER_ID
      && (node.kind !== "element" || SvgNavigation.getAttribute(node, DATA_NOSVG_ID) !== BASE_LAYER_ID)
    ) {
      throw new OperationError("replace_subtree: the Base layer is permanent", op);
    }

    const parentPath = resolved.path.slice(0, -1);
    const index = resolved.path[resolved.path.length - 1]!;
    const replaced = SvgMutations.replaceChild(state.artwork, parentPath, index, node);
    OperationTargets.assertUniqueManagedIds(replaced.tree, op);
    const oldManaged = ElementIdCollector.collectManagedIds(resolved.node);
    const newManaged = ElementIdCollector.collectManagedIds(node);
    const manifest = ManifestRecordBookkeeper.reconcile(state.manifest, oldManaged, newManaged);

    return { ...DocumentStateMutations.withArtwork(state, replaced.tree), manifest };
  }

  static applyDeleteSubtree(state: DocumentState, op: Extract<DocumentOperation, { type: "delete_subtree" }>): DocumentState
  {
    const resolved = SvgNavigation.resolveTarget(state.artwork, op.targetId);

    if (resolved === undefined) {
      throw new OperationError(`delete_subtree: target '${op.targetId}' not found`, op);
    }

    if (SvgNavigation.getAttribute(resolved.node, DATA_NOSVG_ID) === BASE_LAYER_ID) {
      throw new OperationError("delete_subtree: the Base layer is permanent", op);
    }

    const parentPath = resolved.path.slice(0, -1);
    const index = resolved.path[resolved.path.length - 1]!;
    const removed = SvgMutations.removeChild(state.artwork, parentPath, index);
    const manifest = ManifestRecordBookkeeper.remove(state.manifest, ElementIdCollector.collectManagedIds(removed.node));

    return { ...DocumentStateMutations.withArtwork(state, removed.tree), manifest };
  }
}
