import {
  ALIGN_LAYER_IDS,
  ALIGN_MODE,
  ALIGN_MODES,
  ALIGN_RELATIVE_TO,
  DISTRIBUTE_AXES,
  DISTRIBUTE_AXIS,
  NON_NEGATIVE_INTEGER,
  OPTIONAL_BOOLEAN,
  OPTIONAL_FRAME_ID,
  OPTIONAL_PARENT_ID,
  OPTIONAL_STRING,
  OPTIONAL_TARGET_FRAME_ID,
  STRING,
} from "../Config/ToolSchemaFragments";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import { AgentToolValidation } from "./AgentToolValidation";

export class LayerCompositionToolDefinitions
{
  static create(): readonly NoSvgToolDefinition[]
  {
    return [
      AgentToolValidation.defineTool({
        name: "duplicate_layer",
        description:
          'Copy a layer with its shapes, child layers, names and parameters (parameter ids are reminted; read them with get_layer). Use it for every repeated object instead of drawing it again. parentId/position place the copy. targetFrameId copies into another frame of the pack with the gradients and filters it uses, and move true transfers a layer instead of copying it. layerId "base" copies every layer of the frame: into targetFrameId, or without it into a new copy of the frame.',
        inputSchema: AgentToolValidation.objectSchema({
          frameId: OPTIONAL_FRAME_ID,
          layerId: STRING,
          targetFrameId: OPTIONAL_TARGET_FRAME_ID,
          parentId: OPTIONAL_PARENT_ID,
          position: NON_NEGATIVE_INTEGER,
          name: OPTIONAL_STRING,
          move: OPTIONAL_BOOLEAN,
        }, ["layerId"]),
        validateFields: (input) => {
          const base = AgentToolValidation.checkMutationBase(input);

          if (base !== null) {
            return base;
          }

          if (!AgentToolValidation.nonEmptyString(input["layerId"])) {
            return "layerId must be a non-empty string";
          }

          const targetError = AgentToolValidation.optionalNonEmptyString(input, "targetFrameId");

          if (targetError !== null) {
            return targetError;
          }

          const parentError = AgentToolValidation.validateParentIdField(input);

          if (parentError !== null) {
            return parentError;
          }

          const positionError = AgentToolValidation.validatePositionField(input);

          if (positionError !== null) {
            return positionError;
          }

          const nameError = AgentToolValidation.validateNameField(input);

          if (nameError !== null) {
            return nameError;
          }

          if (input["move"] !== undefined && typeof input["move"] !== "boolean") {
            return "move must be a boolean";
          }

          return null;
        },
      }),
      AgentToolValidation.defineTool({
        name: "align_layers",
        description:
          'Line layers up or space them evenly without redrawing, e.g. {"layerIds": ["head"], "align": "horizontal-center", "relativeTo": "body"} centers the head over the body. Use it instead of computing coordinates.',
        inputSchema: AgentToolValidation.objectSchema({
          frameId: OPTIONAL_FRAME_ID,
          layerIds: ALIGN_LAYER_IDS,
          align: ALIGN_MODE,
          distribute: DISTRIBUTE_AXIS,
          relativeTo: ALIGN_RELATIVE_TO,
        }, ["layerIds"]),
        validateFields: (input) => {
          const base = AgentToolValidation.checkMutationBase(input);

          if (base !== null) {
            return base;
          }

          const layerIds = input["layerIds"];

          if (!Array.isArray(layerIds) || layerIds.length === 0 || layerIds.length > 50) {
            return "layerIds must contain 1..50 layer ids";
          }

          if (!layerIds.every((entry) => AgentToolValidation.nonEmptyString(entry))) {
            return "layerIds must contain non-empty strings";
          }

          if (new Set(layerIds).size !== layerIds.length) {
            return "layerIds must be unique";
          }

          const align = input["align"];

          if (align !== undefined && (typeof align !== "string" || !ALIGN_MODES.includes(align))) {
            return `align must be one of ${ALIGN_MODES.join(", ")}`;
          }

          const distribute = input["distribute"];

          if (distribute !== undefined && (typeof distribute !== "string" || !DISTRIBUTE_AXES.includes(distribute))) {
            return `distribute must be one of ${DISTRIBUTE_AXES.join(", ")}`;
          }

          if (align === undefined && distribute === undefined) {
            return "at least one of align or distribute is required";
          }

          return AgentToolValidation.optionalNonEmptyString(input, "relativeTo");
        },
      }),
    ];
  }
}
