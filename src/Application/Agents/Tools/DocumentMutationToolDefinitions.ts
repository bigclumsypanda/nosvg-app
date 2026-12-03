import {
  NON_NEGATIVE_INTEGER,
  OPTIONAL_ATTRIBUTES,
  OPTIONAL_FRAME_ID,
  OPTIONAL_PARENT_ID,
  OPTIONAL_SORTING_LAYER,
  OPTIONAL_SORTING_ORDER,
  OPTIONAL_STRING,
  OPTIONAL_TRANSFORM,
  PARAMETER_IDS,
  PARAMETER_VALUE,
  PARAMETERS,
  POSITIVE_NUMBER,
  STRING,
  SVG_FRAGMENT,
  VIEWBOX_STRING,
} from "../Config/ToolSchemaFragments";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import { AgentToolValidation } from "./AgentToolValidation";
import { LayerCompositionToolDefinitions } from "./LayerCompositionToolDefinitions";
import { LayerPatchToolDefinition } from "./LayerPatchToolDefinition";
import { LayerShapeEditToolDefinition } from "./LayerShapeEditToolDefinition";
import { SvgDefinitionToolDefinitions } from "./SvgDefinitionToolDefinitions";

export class DocumentMutationToolDefinitions
{
  static create(): readonly NoSvgToolDefinition[]
  {
    return [
      ...LayerCompositionToolDefinitions.create(),
      ...SvgDefinitionToolDefinitions.create(),
      AgentToolValidation.defineTool({
        name: "create_layer",
        description:
          "Create a named layer from an SVG fragment. parentId nests it (omit for the frame root); position is its slot among siblings (0 = back, omitted = front). Without svg it is an empty parent for child layers. With svg always send parameters (see # Parameters): the few controls the user will tweak.",
        inputSchema: AgentToolValidation.objectSchema({
          frameId: OPTIONAL_FRAME_ID,
          name: STRING,
          parentId: OPTIONAL_PARENT_ID,
          position: NON_NEGATIVE_INTEGER,
          svg: SVG_FRAGMENT,
          parameters: PARAMETERS,
          sortingLayer: OPTIONAL_SORTING_LAYER,
          sortingOrder: OPTIONAL_SORTING_ORDER,
        }, ["name"]),
        validateFields: (input) => {
          const base = AgentToolValidation.checkMutationBase(input);

          if (base !== null) {
            return base;
          }

          const name = input["name"];

          if (typeof name !== "string" || name.length === 0 || name.length > 256) {
            return "name must be 1..256 characters";
          }

          const parentError = AgentToolValidation.validateParentIdField(input);

          if (parentError !== null) {
            return parentError;
          }

          const positionError = AgentToolValidation.validatePositionField(input);

          if (positionError !== null) {
            return positionError;
          }

          const svg = input["svg"];

          if (svg !== undefined && !AgentToolValidation.nonEmptyString(svg)) {
            return "svg must be a non-empty string";
          }

          if (typeof svg === "string" && svg.length > 500_000) {
            return "svg exceeds the 500000 character limit";
          }

          return AgentToolValidation.validateSortingFields(input) ?? AgentToolValidation.validateParametersField(input);
        },
      }),
      AgentToolValidation.defineTool({
        name: "replace_layer",
        description:
          "Redraw one layer: replaces its SVG, child layers included, and keeps its id, name and position. Send parameters for the new shapes; omitted ones keep the old parameters, which may no longer match.",
        hints: { destructive: true },
        inputSchema: AgentToolValidation.objectSchema({
          frameId: OPTIONAL_FRAME_ID,
          layerId: STRING,
          svg: SVG_FRAGMENT,
          parameters: PARAMETERS,
        }, ["layerId", "svg"]),
        validateFields: (input) => {
          const base = AgentToolValidation.checkMutationBase(input);

          if (base !== null) {
            return base;
          }

          if (!AgentToolValidation.nonEmptyString(input["layerId"])) {
            return "layerId must be a non-empty string";
          }

          if (
            typeof input["layerId"] === "string"
            && (input["layerId"].length > 64 || /\s/.test(input["layerId"]))
          ) {
            return "layerId must be a managed layer id";
          }

          if (!AgentToolValidation.nonEmptyString(input["svg"])) {
            return "svg must be a non-empty string";
          }

          if (typeof input["svg"] === "string" && input["svg"].length > 500_000) {
            return "svg exceeds the 500000 character limit";
          }

          return AgentToolValidation.validateParametersField(input);
        },
      }),
      LayerPatchToolDefinition.create(),
      LayerShapeEditToolDefinition.create(),
      AgentToolValidation.defineTool({
        name: "update_layer_attributes",
        description:
          'Set attributes without redrawing, e.g. {"fill": "#FF0000"}, and/or a transform such as "translate(10 0)" or "rotate(25 400 600)" (it replaces the earlier transform; "none" removes it). layerId is a layer or a shape id inside one; to recolor a shape with its own fill, target the shape. Path data and ids cannot be changed here.',
        inputSchema: AgentToolValidation.objectSchema({
          frameId: OPTIONAL_FRAME_ID,
          layerId: STRING,
          attributes: OPTIONAL_ATTRIBUTES,
          transform: OPTIONAL_TRANSFORM,
        }, ["layerId"]),
        validateFields: (input) => {
          const base = AgentToolValidation.checkMutationBase(input);

          if (base !== null) {
            return base;
          }

          if (!AgentToolValidation.nonEmptyString(input["layerId"])) {
            return "layerId must be a non-empty string";
          }

          const attributes = input["attributes"];
          const transform = input["transform"];

          if (attributes === undefined && transform === undefined) {
            return "at least one of attributes or transform is required";
          }

          if (attributes !== undefined) {
            if (!AgentToolValidation.isRecord(attributes)) {
              return "attributes must be an object";
            }

            const keys = Object.keys(attributes);

            if (keys.length === 0) {
              return "attributes must contain at least one entry";
            }

            if (keys.length > 32) {
              return "attributes must contain at most 32 entries";
            }

            for (const key of keys) {
              if (key.length === 0 || key.length > 128) {
                return "attributes keys must be 1..128 characters";
              }

              const value = attributes[key];

              if (value !== null && typeof value !== "string") {
                return `attributes['${key}'] must be a string or null`;
              }

              if (typeof value === "string" && value.length > 1024) {
                return `attributes['${key}'] exceeds the 1024 character limit`;
              }
            }
          }

          if (transform !== undefined && !AgentToolValidation.nonEmptyString(transform)) {
            return "transform must be a non-empty string";
          }

          return null;
        },
      }),
      AgentToolValidation.defineTool({
        name: "set_layer_parameter",
        description: 'Set one declared parameter (ids are in the turn context). value: color "#RRGGBB", opacity 0..1, number, boolean, enum option or text.',
        inputSchema: AgentToolValidation.objectSchema({
          frameId: OPTIONAL_FRAME_ID,
          layerId: STRING,
          parameter: { type: "string", description: "Parameter id, e.g. door-color." },
          value: PARAMETER_VALUE,
        }, ["layerId", "parameter", "value"]),
        validateFields: (input) => {
          const base = AgentToolValidation.checkMutationBase(input);

          if (base !== null) {
            return base;
          }

          if (!AgentToolValidation.nonEmptyString(input["layerId"])) {
            return "layerId must be a non-empty string";
          }

          if (!AgentToolValidation.nonEmptyString(input["parameter"])) {
            return "parameter must be a non-empty string";
          }

          if (
            typeof input["parameter"] === "string"
            && (input["parameter"].length > 64 || /\s/.test(input["parameter"]))
          ) {
            return "parameter must be a parameter id";
          }

          const value = input["value"];

          if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
            return "value must be a string, number or boolean";
          }

          if (typeof value === "string" && value.length > 4096) {
            return "value exceeds the 4096 character limit";
          }

          return null;
        },
      }),
      AgentToolValidation.defineTool({
        name: "add_layer_parameters",
        description: "Make parts of an existing layer adjustable without redrawing it. A parameter with an existing id is replaced; remove lists ids to delete.",
        inputSchema: AgentToolValidation.objectSchema({
          frameId: OPTIONAL_FRAME_ID,
          layerId: STRING,
          parameters: PARAMETERS,
          remove: PARAMETER_IDS,
        }, ["layerId"]),
        validateFields: (input) => {
          const base = AgentToolValidation.checkMutationBase(input);

          if (base !== null) {
            return base;
          }

          if (!AgentToolValidation.nonEmptyString(input["layerId"])) {
            return "layerId must be a non-empty string";
          }

          const remove = input["remove"];

          if (remove !== undefined && (!Array.isArray(remove) || !remove.every((id) => AgentToolValidation.nonEmptyString(id)))) {
            return "remove must be a list of parameter ids";
          }

          const hasParameters = Array.isArray(input["parameters"]) && input["parameters"].length > 0;
          const hasRemovals = Array.isArray(remove) && remove.length > 0;

          if (!hasParameters && !hasRemovals) {
            return "send parameters to add, or remove with ids to delete";
          }

          return AgentToolValidation.validateParametersField(input);
        },
      }),
      AgentToolValidation.defineTool({
        name: "set_layer_structure",
        description:
          "Rename, hide/show, lock/unlock or move a layer, or change its draw slot; send only the fields to change. To move or reorder pass parentId (current or new parent, null for the frame root) and optionally position (0 = back). sortingLayer/sortingOrder change what it paints over without moving it.",
        inputSchema: AgentToolValidation.objectSchema({
          frameId: OPTIONAL_FRAME_ID,
          layerId: STRING,
          name: OPTIONAL_STRING,
          parentId: OPTIONAL_PARENT_ID,
          position: NON_NEGATIVE_INTEGER,
          visible: { type: "boolean" },
          locked: { type: "boolean" },
          sortingLayer: OPTIONAL_SORTING_LAYER,
          sortingOrder: OPTIONAL_SORTING_ORDER,
        }, ["layerId"]),
        validateFields: (input) => {
          const schemaRequired: readonly string[] = ["operationId", "baseRevision", "layerId"];

          for (const field of schemaRequired) {
            if (input[field] === undefined) {
              return `${field} is required`;
            }
          }

          const base = AgentToolValidation.checkMutationBase(input);

          if (base !== null) {
            return base;
          }

          if (!AgentToolValidation.nonEmptyString(input["layerId"])) {
            return "layerId must be a non-empty string";
          }

          const nameError = AgentToolValidation.validateNameField(input);

          if (nameError !== null) {
            return nameError;
          }

          const parentError = AgentToolValidation.validateParentIdField(input);

          if (parentError !== null) {
            return parentError;
          }

          const positionError = AgentToolValidation.validatePositionField(input);

          if (positionError !== null) {
            return positionError;
          }

          for (const field of ["visible", "locked"] as const) {
            const value = input[field];

            if (value !== undefined && typeof value !== "boolean") {
              return `${field} must be a boolean`;
            }
          }

          const sortingError = AgentToolValidation.validateSortingFields(input);

          if (sortingError !== null) {
            return sortingError;
          }

          const changes = ["name", "parentId", "position", "visible", "locked", "sortingLayer", "sortingOrder"].filter((field) => input[field] !== undefined);

          if (changes.length === 0) {
            return "at least one of name, parentId, position, visible, locked, sortingLayer or sortingOrder is required";
          }

          if (input["position"] !== undefined && input["parentId"] === undefined) {
            return "position requires parentId (reorder within the current parent is not supported)";
          }

          return null;
        },
      }),
      AgentToolValidation.defineTool({
        name: "delete_layer",
        description: "Delete one layer and everything inside it. Locked layers cannot be deleted.",
        hints: { destructive: true },
        inputSchema: AgentToolValidation.objectSchema({ frameId: OPTIONAL_FRAME_ID, layerId: STRING }, ["layerId"]),
        validateFields: (input) => {
          const base = AgentToolValidation.checkMutationBase(input);

          if (base !== null) {
            return base;
          }

          return AgentToolValidation.nonEmptyString(input["layerId"]) ? null : "layerId must be a non-empty string";
        },
      }),
      AgentToolValidation.defineTool({
        name: "group_layers",
        description: "Put two or more sibling layers into a new group layer.",
        inputSchema: AgentToolValidation.objectSchema({
          frameId: OPTIONAL_FRAME_ID,
          layerIds: { type: "array", minItems: 2, maxItems: 50, items: { type: "string" } },
          name: OPTIONAL_STRING,
        }, ["layerIds"]),
        validateFields: (input) => {
          const base = AgentToolValidation.checkMutationBase(input);

          if (base !== null) {
            return base;
          }

          const layerIds = input["layerIds"];

          if (!Array.isArray(layerIds) || layerIds.length < 2) {
            return "layerIds must contain at least 2 layer ids";
          }

          if (layerIds.length > 50) {
            return "layerIds must contain at most 50 layer ids";
          }

          if (!layerIds.every((entry) => AgentToolValidation.nonEmptyString(entry))) {
            return "layerIds must contain non-empty strings";
          }

          if (new Set(layerIds).size !== layerIds.length) {
            return "layerIds must be unique";
          }

          const nameError = AgentToolValidation.validateNameField(input);

          if (nameError !== null) {
            return nameError;
          }

          const groupId = input["groupId"];

          if (
            groupId !== undefined
            && (typeof groupId !== "string"
              || groupId.length === 0
              || groupId.length > 64
              || /\s/.test(groupId))
          ) {
            return "groupId must be a valid managed id";
          }

          return null;
        },
      }),
      AgentToolValidation.defineTool({
        name: "ungroup_layer",
        description: "Remove a group layer and keep its children in place.",
        inputSchema: AgentToolValidation.objectSchema({ frameId: OPTIONAL_FRAME_ID, layerId: STRING }, ["layerId"]),
        validateFields: (input) => {
          const base = AgentToolValidation.checkMutationBase(input);

          if (base !== null) {
            return base;
          }

          return AgentToolValidation.nonEmptyString(input["layerId"]) ? null : "layerId must be a non-empty string";
        },
      }),
      AgentToolValidation.defineTool({
        name: "set_document_settings",
        description: 'Change the frame title, size (width/height) or viewBox ("minX minY width height"). Send only the fields to change.',
        inputSchema: AgentToolValidation.objectSchema({
          frameId: OPTIONAL_FRAME_ID,
          title: OPTIONAL_STRING,
          width: POSITIVE_NUMBER,
          height: POSITIVE_NUMBER,
          viewBox: VIEWBOX_STRING,
        }, []),
        validateFields: (input) => {
          for (const field of ["operationId", "baseRevision"] as const) {
            if (input[field] === undefined) {
              return `${field} is required`;
            }
          }

          const base = AgentToolValidation.checkMutationBase(input);

          if (base !== null) {
            return base;
          }

          const title = input["title"];

          if (
            title !== undefined
            && (typeof title !== "string" || title.length === 0 || title.length > 256)
          ) {
            return "title must be 1..256 characters";
          }

          for (const field of ["width", "height"] as const) {
            const value = input[field];

            if (value === undefined) {
              continue;
            }

            if (
              typeof value !== "number"
              || !Number.isFinite(value)
              || value <= 0
              || value > 100_000
            ) {
              return `${field} must be a positive number up to 100000`;
            }
          }

          const viewBox = input["viewBox"];

          if (viewBox !== undefined && !AgentToolValidation.nonEmptyString(viewBox)) {
            return "viewBox must be a non-empty string";
          }

          if (
            title === undefined
            && input["width"] === undefined
            && input["height"] === undefined
            && viewBox === undefined
          ) {
            return "at least one of title, width, height or viewBox is required";
          }

          return null;
        },
      }),
    ];
  }
}
