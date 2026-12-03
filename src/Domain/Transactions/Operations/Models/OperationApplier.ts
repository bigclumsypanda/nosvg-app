import { BaseLayer } from "@/Domain/Layers/Models/BaseLayer";
import type { DocumentState } from "../Interfaces/DocumentState";
import type { DocumentOperation } from "../Types/DocumentOperation";
import { DocumentOperations } from "./DocumentOperations";
import { LayerOperations } from "./LayerOperations";
import { OperationError } from "./OperationError";
import { OperationValidator } from "./OperationValidator";
import { ParameterOperations } from "./ParameterOperations";
import { PropertyOperations } from "./PropertyOperations";
import { StructureOperations } from "./StructureOperations";
import { SubtreeOperations } from "./SubtreeOperations";

export class OperationApplier
{
  static apply(state: DocumentState, op: DocumentOperation): DocumentState
  {
    OperationValidator.validate(op);
    const next = OperationApplier.dispatch(state, op);
    OperationApplier.assertLayerRootInvariant(next, op);

    return next;
  }

  static applyAll(state: DocumentState, ops: readonly DocumentOperation[]): DocumentState
  {
    let current = state;

    for (const op of ops) {
      current = OperationApplier.apply(current, op);
    }

    return current;
  }

  private static dispatch(state: DocumentState, op: DocumentOperation): DocumentState
  {
    switch (op.type) {
      case "add_subtree":
        return SubtreeOperations.applyAddSubtree(state, op);
      case "replace_subtree":
        return SubtreeOperations.applyReplaceSubtree(state, op);
      case "delete_subtree":
        return SubtreeOperations.applyDeleteSubtree(state, op);
      case "duplicate_layer":
        return LayerOperations.applyDuplicateLayer(state, op);
      case "rename_layer":
        return LayerOperations.applyRenameLayer(state, op);
      case "set_layer_metadata":
        return LayerOperations.applySetLayerMetadata(state, op);
      case "set_layer_sorting":
        return LayerOperations.applySetLayerSorting(state, op);
      case "set_visibility":
        return LayerOperations.applySetVisibility(state, op);
      case "set_locked":
        return LayerOperations.applySetLocked(state, op);
      case "reorder":
        return StructureOperations.applyReorder(state, op);
      case "reparent":
        return StructureOperations.applyReparent(state, op);
      case "group":
        return StructureOperations.applyGroup(state, op);
      case "ungroup":
        return StructureOperations.applyUngroup(state, op);
      case "set_parameter":
        return ParameterOperations.applySetParameter(state, op);
      case "set_parameter_definitions":
        return ParameterOperations.applySetParameterDefinitions(state, op);
      case "remove_parameter_definition":
        return ParameterOperations.applyRemoveParameterDefinition(state, op);
      case "set_property":
        return PropertyOperations.applySetProperty(state, op);
      case "set_text":
        return PropertyOperations.applySetText(state, op);
      case "set_transform":
        return PropertyOperations.applySetTransform(state, op);
      case "set_canvas":
        return DocumentOperations.applySetCanvas(state, op);
      case "set_export":
        return DocumentOperations.applySetExport(state, op);
      case "set_document_name":
        return LayerOperations.applySetDocumentName(state, op);
      case "system_replace":
        return DocumentOperations.applySystemReplace(state, op);
    }
  }

  private static assertLayerRootInvariant(state: DocumentState, op: DocumentOperation): void
  {
    if (!BaseLayer.hasEditableRootLayer(state)) {
      throw new OperationError(`${op.type}: the document must retain at least one editable root layer`, op);
    }
  }
}
