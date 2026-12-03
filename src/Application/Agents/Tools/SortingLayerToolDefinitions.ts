import { SORTING_LAYER_LIMITS } from "@/Domain/Sorting/Config/SortingLayerLimits";

import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import { AgentToolValidation } from "./AgentToolValidation";

export class SortingLayerToolDefinitions
{
  static create(): readonly NoSvgToolDefinition[]
  {
    return [
      AgentToolValidation.defineTool({
        name: "set_sorting_layers",
        description:
          'Set the project\'s sorting layers (draw slots shared by every frame), back to front, as the complete list: keep a slot by its id (renaming is allowed), add one with only a name, remove one by leaving it out. "default" must stay. e.g. [{"name": "Back"}, {"id": "default", "name": "Default"}, {"name": "Front"}].',
        inputSchema: AgentToolValidation.objectSchema({
          layers: {
            type: "array",
            minItems: 1,
            maxItems: SORTING_LAYER_LIMITS.maxLayers,
            items: {
              type: "object",
              properties: {
                id: { type: "string", description: "Omit for a new slot." },
                name: { type: "string", description: "In English." },
              },
              required: ["name"],
            },
          },
        }, ["layers"]),
        validateFields: (input) => AgentToolValidation.checkMutationBase(input) ?? SortingLayerToolDefinitions.checkLayers(input["layers"]),
      }),
    ];
  }

  private static checkLayers(layers: unknown): string | null
  {
    if (!Array.isArray(layers) || layers.length === 0 || layers.length > SORTING_LAYER_LIMITS.maxLayers) {
      return `layers must be a list of 1..${SORTING_LAYER_LIMITS.maxLayers} sorting layers`;
    }

    for (const layer of layers) {
      if (!AgentToolValidation.isRecord(layer) || !AgentToolValidation.nonEmptyString(layer["name"])) {
        return "every sorting layer needs a non-empty name";
      }

      if (layer["id"] !== undefined && !AgentToolValidation.nonEmptyString(layer["id"])) {
        return "a sorting layer id must be a non-empty string when given";
      }
    }

    return null;
  }
}
