import { RenderEffectPipeline } from "@/Application/Rendering/Effects/Models/RenderEffectPipeline";
import { MAX_RENDER_REQUEST_DIMENSION } from "../Config/DocumentReadBudgets";
import { INTEGER_DEPTH, OPTIONAL_BOOLEAN, OPTIONAL_FRAME_ID, OPTIONAL_LIMIT_20, OPTIONAL_LIMIT_500, OPTIONAL_RENDER_DIMENSION, OPTIONAL_STRING, STRING } from "../Config/ToolSchemaFragments";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import { DocumentReadRenderRegion } from "../Models/DocumentReadRenderRegion";
import { AgentToolValidation } from "./AgentToolValidation";

export class DocumentReadToolDefinitions
{
  static create(): readonly NoSvgToolDefinition[]
  {
    return [
      AgentToolValidation.defineTool({
        name: "get_document_summary",
        description: "Short summary of a frame: revision, title, size, layer count, selection and main colors.",
        inputSchema: AgentToolValidation.objectSchema({ frameId: OPTIONAL_FRAME_ID }),
        validateFields: (input) => AgentToolValidation.optionalNonEmptyString(input, "frameId"),
      }),
      AgentToolValidation.defineTool({
        name: "get_layer_tree",
        description: "List the layers of a frame: ids, names, parents, paint order (0 = back), visibility, lock state, bounds and parameter names. Use rootId/depth to narrow a large tree.",
        inputSchema: AgentToolValidation.objectSchema({
          frameId: OPTIONAL_FRAME_ID,
          rootId: OPTIONAL_STRING,
          depth: INTEGER_DEPTH,
          limit: OPTIONAL_LIMIT_500,
        }),
        validateFields: (input) => {
          const frameError = AgentToolValidation.optionalNonEmptyString(input, "frameId");

          if (frameError !== null) {
            return frameError;
          }

          const rootError = AgentToolValidation.optionalNonEmptyString(input, "rootId");

          if (rootError !== null) {
            return rootError;
          }

          const depth = input["depth"];

          if (depth !== undefined) {
            if (
              typeof depth !== "number"
              || !Number.isSafeInteger(depth)
              || depth < 1
              || depth > 10
            ) {
              return "depth must be an integer between 1 and 10";
            }
          }

          const limit = input["limit"];

          if (limit !== undefined) {
            if (
              typeof limit !== "number"
              || !Number.isSafeInteger(limit)
              || limit < 1
              || limit > 500
            ) {
              return "limit must be an integer between 1 and 500";
            }
          }

          return null;
        },
      }),
      AgentToolValidation.defineTool({
        name: "find_layers",
        description: 'Find layers by name, description or tag (e.g. "door"). Returns layer ids.',
        inputSchema: AgentToolValidation.objectSchema({ frameId: OPTIONAL_FRAME_ID, query: STRING, limit: OPTIONAL_LIMIT_20 }, ["query"]),
        validateFields: (input) => {
          const frameError = AgentToolValidation.optionalNonEmptyString(input, "frameId");

          if (frameError !== null) {
            return frameError;
          }

          const query = input["query"];

          if (!AgentToolValidation.nonEmptyString(query)) {
            return "query must be a non-empty string";
          }

          if (query.length > 200) {
            return "query must be at most 200 characters";
          }

          const limit = input["limit"];

          if (limit !== undefined) {
            if (
              typeof limit !== "number"
              || !Number.isSafeInteger(limit)
              || limit < 1
              || limit > 20
            ) {
              return "limit must be an integer between 1 and 20";
            }
          }

          return null;
        },
      }),
      AgentToolValidation.defineTool({
        name: "get_layer",
        description:
          'Read one layer: its SVG fragment (as replace_layer takes it), definitions it references, bounds and parameters with current values. metadataOnly skips the SVG; layerId "document" reads the whole frame. A layer too large to read lists its shapes (id, box, size) instead; shapeId reads one shape.',
        inputSchema: AgentToolValidation.objectSchema({
          frameId: OPTIONAL_FRAME_ID,
          layerId: STRING,
          metadataOnly: OPTIONAL_BOOLEAN,
          shapeId: OPTIONAL_STRING,
        }, ["layerId"]),
        validateFields: (input) => {
          const frameError = AgentToolValidation.optionalNonEmptyString(input, "frameId");

          if (frameError !== null) {
            return frameError;
          }

          if (!AgentToolValidation.nonEmptyString(input["layerId"])) {
            return "layerId must be a non-empty string";
          }

          if (
            input["layerId"].length > 256
            || (input["layerId"] !== "document" && /\s/.test(input["layerId"]))
          ) {
            return "layerId must be a managed layer id or the literal 'document'";
          }

          const metadataOnly = input["metadataOnly"];

          if (metadataOnly !== undefined && typeof metadataOnly !== "boolean") {
            return "metadataOnly must be a boolean";
          }

          const shapeError = AgentToolValidation.optionalNonEmptyString(input, "shapeId");

          if (shapeError !== null) {
            return shapeError;
          }

          const maxDepth = input["maxDepth"];

          if (maxDepth !== undefined) {
            if (
              typeof maxDepth !== "number"
              || !Number.isSafeInteger(maxDepth)
              || maxDepth < 1
              || maxDepth > 10
            ) {
              return "maxDepth must be an integer between 1 and 10";
            }
          }

          const expectedRevision = input["expectedRevision"];

          if (expectedRevision !== undefined) {
            if (
              typeof expectedRevision !== "number"
              || !Number.isSafeInteger(expectedRevision)
              || expectedRevision < 0
            ) {
              return "expectedRevision must be a non-negative integer";
            }
          }

          return null;
        },
      }),
      AgentToolValidation.defineTool({
        name: "get_layer_svg",
        description: 'Read one layer as a standalone SVG document with its referenced definitions, or the whole frame with layerId "document". To edit a layer, use get_layer.',
        inputSchema: AgentToolValidation.objectSchema({ frameId: OPTIONAL_FRAME_ID, layerId: STRING }, ["layerId"]),
        validateFields: (input) => {
          const frameError = AgentToolValidation.optionalNonEmptyString(input, "frameId");

          if (frameError !== null) {
            return frameError;
          }

          if (!AgentToolValidation.nonEmptyString(input["layerId"])) {
            return "layerId must be a non-empty string";
          }

          if (
            input["layerId"].length > 256
            || (input["layerId"] !== "document" && /\s/.test(input["layerId"]))
          ) {
            return "layerId must be a managed layer id or the literal 'document'";
          }

          const padding = input["padding"];

          if (padding !== undefined) {
            if (
              typeof padding !== "number"
              || !Number.isFinite(padding)
              || padding < 0
              || padding > 50
            ) {
              return "padding must be a finite number between 0 and 50";
            }
          }

          const expectedRevision = input["expectedRevision"];

          if (expectedRevision !== undefined) {
            if (
              typeof expectedRevision !== "number"
              || !Number.isSafeInteger(expectedRevision)
              || expectedRevision < 0
            ) {
              return "expectedRevision must be a non-negative integer";
            }
          }

          return null;
        },
      }),
      AgentToolValidation.defineTool({
        name: "render_layer",
        description:
          'Render one layer, or the whole frame with layerId "document", to PNG to check how it looks (transparent areas show as a light checkerboard). The long side is 768px by default; width or height asks for another size (max 1568px, about 1 megapixel) with the real proportions kept. For small details zoom in with region instead of enlarging the frame.',
        inputSchema: AgentToolValidation.objectSchema({
          frameId: OPTIONAL_FRAME_ID,
          layerId: STRING,
          width: OPTIONAL_RENDER_DIMENSION,
          height: OPTIONAL_RENDER_DIMENSION,
          region: {
            type: "object",
            description: "Magnifier: only this rectangle of the frame (frame coordinates), enlarged to fill the image.",
            properties: { x: { type: "number" }, y: { type: "number" }, width: { type: "number", exclusiveMinimum: 0 }, height: { type: "number", exclusiveMinimum: 0 } },
            required: ["x", "y", "width", "height"],
          },
          effects: RenderEffectPipeline.schema(),
        }, ["layerId"]),
        validateFields: (input) => {
          const frameError = AgentToolValidation.optionalNonEmptyString(input, "frameId");

          if (frameError !== null) {
            return frameError;
          }

          if (!AgentToolValidation.nonEmptyString(input["layerId"])) {
            return "layerId must be a non-empty string";
          }

          if (
            input["layerId"].length > 256
            || (input["layerId"] !== "document" && /\s/.test(input["layerId"]))
          ) {
            return "layerId must be a managed layer id or the literal 'document'";
          }

          for (const field of ["width", "height"] as const) {
            const value = input[field];

            if (value !== undefined) {
              if (
                typeof value !== "number"
                || !Number.isSafeInteger(value)
                || value < 1
                || value > MAX_RENDER_REQUEST_DIMENSION
              ) {
                return `${field} must be a positive integer`;
              }
            }
          }

          const regionError = DocumentReadRenderRegion.validate(input["region"]);

          if (regionError !== null) {
            return regionError;
          }

          const effectsError = RenderEffectPipeline.validate(input["effects"]);

          if (effectsError !== null) {
            return effectsError;
          }

          const expectedRevision = input["expectedRevision"];

          if (expectedRevision !== undefined) {
            if (
              typeof expectedRevision !== "number"
              || !Number.isSafeInteger(expectedRevision)
              || expectedRevision < 0
            ) {
              return "expectedRevision must be a non-negative integer";
            }
          }

          return null;
        },
      }),
    ];
  }
}
