import type { DocumentMutationToolDependencies } from "../Interfaces/DocumentMutationToolDependencies";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import type { SvgToolName } from "../Types/SvgToolName";
import { DocumentMutationAddParametersHandler } from "./DocumentMutationAddParametersHandler";
import { DocumentMutationAlignHandler } from "./DocumentMutationAlignHandler";
import { DocumentMutationCreateLayerHandler } from "./DocumentMutationCreateLayerHandler";
import { DocumentMutationDefineFilterHandler } from "./DocumentMutationDefineFilterHandler";
import { DocumentMutationDefineGradientHandler } from "./DocumentMutationDefineGradientHandler";
import { DocumentMutationDeleteHandler } from "./DocumentMutationDeleteHandler";
import { DocumentMutationDuplicateHandler } from "./DocumentMutationDuplicateHandler";
import { DocumentMutationEditShapesHandler } from "./DocumentMutationEditShapesHandler";
import { DocumentMutationGroupHandler } from "./DocumentMutationGroupHandler";
import { DocumentMutationPatchLayerHandler } from "./DocumentMutationPatchLayerHandler";
import { DocumentMutationReplaceLayerHandler } from "./DocumentMutationReplaceLayerHandler";
import { DocumentMutationRuntime } from "./DocumentMutationRuntime";
import { DocumentMutationSetParameterHandler } from "./DocumentMutationSetParameterHandler";
import { DocumentMutationSetStructureHandler } from "./DocumentMutationSetStructureHandler";
import { DocumentMutationSettingsHandler } from "./DocumentMutationSettingsHandler";
import { DocumentMutationUngroupHandler } from "./DocumentMutationUngroupHandler";
import { DocumentMutationUpdateAttributesHandler } from "./DocumentMutationUpdateAttributesHandler";

export class DocumentMutationToolFactory
{
  static create(dependencies: DocumentMutationToolDependencies): Partial<Record<SvgToolName, NoSvgToolHandler>>
  {
    const runtime = DocumentMutationRuntime.create(dependencies);

    return {
      create_layer: DocumentMutationCreateLayerHandler.create(runtime),
      replace_layer: DocumentMutationReplaceLayerHandler.create(runtime),
      patch_layer: DocumentMutationPatchLayerHandler.create(runtime),
      edit_layer_shapes: DocumentMutationEditShapesHandler.create(runtime),
      update_layer_attributes: DocumentMutationUpdateAttributesHandler.create(runtime),
      set_layer_parameter: DocumentMutationSetParameterHandler.create(runtime),
      add_layer_parameters: DocumentMutationAddParametersHandler.create(runtime),
      set_layer_structure: DocumentMutationSetStructureHandler.create(runtime),
      delete_layer: DocumentMutationDeleteHandler.create(runtime),
      duplicate_layer: DocumentMutationDuplicateHandler.create(runtime),
      align_layers: DocumentMutationAlignHandler.create(runtime),
      group_layers: DocumentMutationGroupHandler.create(runtime),
      ungroup_layer: DocumentMutationUngroupHandler.create(runtime),
      define_gradient: DocumentMutationDefineGradientHandler.create(runtime),
      define_filter: DocumentMutationDefineFilterHandler.create(runtime),
      set_document_settings: DocumentMutationSettingsHandler.create(runtime),
    };
  }
}
