import { ParameterDefinitionValidator } from "@/Domain/Parameters/Models/ParameterDefinitionValidator";
import { LayerSortingPatchValidator } from "@/Domain/Sorting/Models/LayerSortingPatchValidator";
import { TEXT_CONTENT_MAX_LENGTH } from "@/Domain/Text/Config/TextFonts";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { ALLOWED_ATTRIBUTES } from "../Config/AllowedAttributes";
import type { DocumentOperation } from "../Types/DocumentOperation";
import { AttributeReferencePolicy } from "./AttributeReferencePolicy";
import { ExportBackgroundColor } from "./ExportBackgroundColor";
import { LayerMetadataPatchValidator } from "./LayerMetadataPatchValidator";
import { OperationError } from "./OperationError";
import { ParameterOperationErrors } from "./ParameterOperationErrors";

export class OperationValidator
{
  static validate(op: DocumentOperation): void
  {
    switch (op.type) {
      case "add_subtree":
        if (op.parentId !== null && op.parentId.length === 0) {
          throw new OperationError("add_subtree: parentId must be null or non-empty", op);
        }

        if (op.index !== null && op.index < 0) {
          throw new OperationError("add_subtree: index must be >= 0", op);
        }

        SvgTreeParser.parseFragment(op.subtreeXml);
        break;
      case "replace_subtree":
        OperationValidator.requireId(op, op.targetId, "targetId");
        SvgTreeParser.parseFragment(op.subtreeXml);
        break;
      case "delete_subtree":
        OperationValidator.requireId(op, op.targetId, "targetId");
        break;
      case "rename_layer":
        OperationValidator.requireId(op, op.layerId, "layerId");

        if (op.name.length === 0 || op.name.length > 256) {
          throw new OperationError("rename_layer: name must be 1..256 characters", op);
        }

        break;

      case "set_layer_metadata": {
        OperationValidator.requireId(op, op.layerId, "layerId");
        const issue = LayerMetadataPatchValidator.issue(op);

        if (issue !== null) {
          throw new OperationError(`set_layer_metadata: ${issue}`, op);
        }

        break;
      }

      case "set_layer_sorting": {
        OperationValidator.requireId(op, op.layerId, "layerId");
        const issue = LayerSortingPatchValidator.issue(op);

        if (issue !== null) {
          throw new OperationError(`set_layer_sorting: ${issue}`, op);
        }

        break;
      }

      case "duplicate_layer":
        OperationValidator.requireId(op, op.sourceId, "sourceId");
        OperationValidator.requireId(op, op.newId, "newId");

        if (op.sourceId === op.newId) {
          throw new OperationError("duplicate_layer: newId must differ from sourceId", op);
        }

        if (op.index !== undefined && op.index !== null && op.index < 0) {
          throw new OperationError("duplicate_layer: index must be >= 0", op);
        }

        break;
      case "set_visibility":
        OperationValidator.requireId(op, op.targetId, "targetId");
        break;
      case "set_locked":
        OperationValidator.requireId(op, op.layerId, "layerId");
        break;
      case "reorder":
        OperationValidator.requireId(op, op.targetId, "targetId");
        OperationValidator.requireId(op, op.parentId, "parentId");

        if (op.index < 0) {
          throw new OperationError("reorder: index must be >= 0", op);
        }

        break;
      case "reparent":
        OperationValidator.requireId(op, op.targetId, "targetId");

        if (op.newParentId !== null && op.newParentId.length === 0) {
          throw new OperationError("reparent: newParentId must be null or non-empty", op);
        }

        if (op.index !== null && op.index < 0) {
          throw new OperationError("reparent: index must be >= 0", op);
        }

        break;
      case "group":
        if (op.childIds.length === 0) {
          throw new OperationError("group: at least one child is required", op);
        }

        if (new Set(op.childIds).size !== op.childIds.length) {
          throw new OperationError("group: childIds must be unique", op);
        }

        if (!SvgNavigation.isManagedId(op.groupId)) {
          throw new OperationError("group: groupId is not a valid managed id", op);
        }

        if (op.groupName.length === 0 || op.groupName.length > 256) {
          throw new OperationError("group: groupName must be 1..256 characters", op);
        }

        break;
      case "ungroup":
        OperationValidator.requireId(op, op.groupId, "groupId");
        break;
      case "set_parameter":
        OperationValidator.requireId(op, op.layerId, "layerId");
        OperationValidator.requireId(op, op.parameterId, "parameterId");
        break;
      case "set_parameter_definitions":
        OperationValidator.requireId(op, op.layerId, "layerId");

        try {
          for (const parameter of op.parameters) {
            ParameterDefinitionValidator.validateDefinition(parameter);
          }
        } catch (error) {
          throw ParameterOperationErrors.fromError(error, op, "set_parameter_definitions: invalid definition");
        }

        break;
      case "remove_parameter_definition":
        OperationValidator.requireId(op, op.layerId, "layerId");
        OperationValidator.requireId(op, op.parameterId, "parameterId");
        break;
      case "set_property":
        OperationValidator.requireId(op, op.targetId, "targetId");

        if (!ALLOWED_ATTRIBUTES.has(op.attribute)) {
          throw new OperationError(`set_property: attribute '${op.attribute}' is not allowlisted`, op);
        }

        if (op.value !== null && op.value.length > 1024) {
          throw new OperationError("set_property: value is too long", op);
        }

        if (op.value !== null && !AttributeReferencePolicy.allows(op.attribute, op.value)) {
          throw new OperationError(`set_property: '${op.attribute}' may only reference a local url(#id)`, op);
        }

        break;
      case "set_text":
        OperationValidator.requireId(op, op.targetId, "targetId");

        if (op.text.length > TEXT_CONTENT_MAX_LENGTH) {
          throw new OperationError(`set_text: content exceeds ${TEXT_CONTENT_MAX_LENGTH} characters`, op);
        }

        break;
      case "set_transform":
        OperationValidator.requireId(op, op.targetId, "targetId");

        if (op.transform.trim().length === 0) {
          throw new OperationError("set_transform: transform must be non-empty", op);
        }

        break;
      case "set_canvas":
        if (
          op.canvas.width !== undefined
          && (!Number.isFinite(op.canvas.width) || op.canvas.width <= 0)
        ) {
          throw new OperationError("set_canvas: width must be positive", op);
        }

        if (
          op.canvas.height !== undefined
          && (!Number.isFinite(op.canvas.height) || op.canvas.height <= 0)
        ) {
          throw new OperationError("set_canvas: height must be positive", op);
        }

        if (op.canvas.viewBox !== undefined) {
          if (
            !Number.isFinite(op.canvas.viewBox.minX)
            || !Number.isFinite(op.canvas.viewBox.minY)
            || !Number.isFinite(op.canvas.viewBox.width)
            || !Number.isFinite(op.canvas.viewBox.height)
            || op.canvas.viewBox.width <= 0
            || op.canvas.viewBox.height <= 0
          ) {
            throw new OperationError("set_canvas: viewBox width/height must be positive", op);
          }
        }

        break;
      case "set_export":
        if (
          op.export.scale !== undefined
          && (!Number.isFinite(op.export.scale) || op.export.scale <= 0)
        ) {
          throw new OperationError("set_export: scale must be positive", op);
        }

        if (
          op.export.background?.transparent !== undefined
          && typeof op.export.background.transparent !== "boolean"
        ) {
          throw new OperationError("set_export: transparent must be boolean", op);
        }

        if (
          op.export.background?.color !== undefined
          && !ExportBackgroundColor.isValid(op.export.background.color)
        ) {
          throw new OperationError("set_export: background color must be #RRGGBB or #RRGGBBAA", op);
        }

        break;
      case "set_document_name":
        if (op.name.length === 0 || op.name.length > 256) {
          throw new OperationError("set_document_name: name must be 1..256 characters", op);
        }

        break;
      case "system_replace":
        if (op.manifest.format?.id !== "nosvg/document") {
          throw new OperationError("system_replace: manifest format id is invalid", op);
        }

        SvgTreeParser.parse(op.artwork);
        break;
    }
  }

  private static requireId(op: DocumentOperation, value: string, field: string): void
  {
    if (!SvgNavigation.isManagedId(value)) {
      throw new OperationError(`${op.type}: ${field} is not a valid managed id`, op);
    }
  }
}
