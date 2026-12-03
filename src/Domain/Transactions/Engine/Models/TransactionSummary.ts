import type { DocumentState } from "@/Domain/Transactions/Operations/Interfaces/DocumentState";
import { SubtreeManagedId } from "@/Domain/Transactions/Operations/Models/SubtreeManagedId";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { SUMMARY_CAP } from "../Config/EngineLimits";

export class TransactionSummary
{
  static generate(before: DocumentState, ops: readonly DocumentOperation[]): string
  {
    const parts: string[] = [];
    const added = new Set<string>();

    for (const op of ops) {
      if (op.type === "rename_layer" && added.has(op.layerId)) {
        continue;
      }

      if (op.type === "add_subtree") {
        const id = SubtreeManagedId.read(op.subtreeXml);

        if (id !== null) {
          added.add(id);
        }
      }

      parts.push(TransactionSummary.partSummary(before, op));
    }

    const distinct = [...new Set(parts)];

    if (distinct.length <= SUMMARY_CAP) {
      return distinct.join(", ");
    }

    return `${distinct.slice(0, SUMMARY_CAP).join(", ")} (+${distinct.length - SUMMARY_CAP} more)`;
  }

  static collectAffectedIds(ops: readonly DocumentOperation[]): string[]
  {
    const ids: string[] = [];

    for (const op of ops) {
      TransactionSummary.pushAffectedIds(ids, op);
    }

    return ids;
  }

  private static partSummary(before: DocumentState, op: DocumentOperation): string
  {
    switch (op.type) {
      case "add_subtree": {
        const id = SubtreeManagedId.read(op.subtreeXml);

        return id === null ? "Added element" : `Added ${id}`;
      }

      case "replace_subtree":
        return `Replaced ${op.targetId}`;
      case "delete_subtree":
        return `Deleted ${op.targetId}`;
      case "duplicate_layer":
        return `Duplicated ${op.sourceId}`;

      case "rename_layer": {
        const layer = before.manifest.layers[op.layerId];
        const oldName = layer?.name ?? op.layerId;

        return `Renamed ${oldName} to ${op.name}`;
      }

      case "set_layer_metadata":
        return `Updated ${op.layerId} metadata`;
      case "set_layer_sorting":
        return `Changed ${before.manifest.layers[op.layerId]?.name ?? op.layerId} draw order`;
      case "set_visibility":
        return `${op.targetId} ${op.visible ? "shown" : "hidden"}`;

      case "set_locked": {
        const layer = before.manifest.layers[op.layerId];

        return `${layer?.name ?? op.layerId} ${op.locked ? "locked" : "unlocked"}`;
      }

      case "reorder":
        return `Reordered ${op.targetId}`;
      case "reparent":
        return `Moved ${op.targetId}`;
      case "group":
        return `Grouped ${op.childIds.length} layers`;
      case "ungroup":
        return `Ungrouped ${op.groupId}`;

      case "set_parameter": {
        const layer = before.manifest.layers[op.layerId];
        const parameter = (layer?.params ?? []).find((param) => param.id === op.parameterId);
        const layerName = layer?.name ?? op.layerId;
        const parameterName = parameter?.name ?? op.parameterId;

        return `Changed ${layerName} ${parameterName}`;
      }

      case "set_parameter_definitions":
        return `Updated ${op.layerId} parameters`;
      case "remove_parameter_definition":
        return `Removed ${op.layerId} parameter ${op.parameterId}`;
      case "set_property":
        return `Changed ${op.targetId} ${op.attribute}`;
      case "set_text":
        return `Edited text in ${op.targetId}`;
      case "set_transform":
        return `Transformed ${op.targetId}`;
      case "set_canvas":
        return "Changed canvas settings";
      case "set_export":
        return "Changed export settings";
      case "set_document_name":
        return `Renamed document to ${op.name}`;
      case "system_replace":
        return "Replaced document";
    }
  }

  private static pushAffectedIds(ids: string[], op: DocumentOperation): void
  {
    switch (op.type) {
      case "add_subtree":
        TransactionSummary.pushUnique(ids, SubtreeManagedId.read(op.subtreeXml));
        TransactionSummary.pushUnique(ids, op.parentId);
        break;
      case "replace_subtree":
        TransactionSummary.pushUnique(ids, op.targetId);
        break;
      case "delete_subtree":
        TransactionSummary.pushUnique(ids, op.targetId);
        break;
      case "duplicate_layer":
        TransactionSummary.pushUnique(ids, op.sourceId);
        TransactionSummary.pushUnique(ids, op.newId);
        break;
      case "rename_layer":
        TransactionSummary.pushUnique(ids, op.layerId);
        break;
      case "set_layer_metadata":
        TransactionSummary.pushUnique(ids, op.layerId);
        break;
      case "set_layer_sorting":
        TransactionSummary.pushUnique(ids, op.layerId);
        break;
      case "set_visibility":
        TransactionSummary.pushUnique(ids, op.targetId);
        break;
      case "set_locked":
        TransactionSummary.pushUnique(ids, op.layerId);
        break;
      case "reorder":
        TransactionSummary.pushUnique(ids, op.targetId);
        TransactionSummary.pushUnique(ids, op.parentId);
        break;
      case "reparent":
        TransactionSummary.pushUnique(ids, op.targetId);
        TransactionSummary.pushUnique(ids, op.newParentId);
        break;
      case "group":
        for (const child of op.childIds) {
          TransactionSummary.pushUnique(ids, child);
        }

        TransactionSummary.pushUnique(ids, op.groupId);
        break;
      case "ungroup":
        TransactionSummary.pushUnique(ids, op.groupId);
        break;
      case "set_parameter":
        TransactionSummary.pushUnique(ids, op.layerId);
        break;
      case "set_parameter_definitions":
        TransactionSummary.pushUnique(ids, op.layerId);
        break;
      case "remove_parameter_definition":
        TransactionSummary.pushUnique(ids, op.layerId);
        break;
      case "set_property":
        TransactionSummary.pushUnique(ids, op.targetId);
        break;
      case "set_text":
        TransactionSummary.pushUnique(ids, op.targetId);
        break;
      case "set_transform":
        TransactionSummary.pushUnique(ids, op.targetId);
        break;
      case "set_canvas":
      case "set_export":
      case "set_document_name":
      case "system_replace":
        break;
    }
  }

  private static pushUnique(ids: string[], id: string | null | undefined): void
  {
    if (id !== null && id !== undefined && id.length > 0 && !ids.includes(id)) {
      ids.push(id);
    }
  }
}
