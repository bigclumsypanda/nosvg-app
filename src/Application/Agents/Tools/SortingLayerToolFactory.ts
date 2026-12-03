import type { SortingLayerDraft } from "@/Application/Projects/SortingLayers/Interfaces/SortingLayerDraft";
import { SortingLayerError } from "@/Application/Projects/SortingLayers/Models/SortingLayerError";
import { SortingLayerService } from "@/Application/Projects/SortingLayers/Models/SortingLayerService";

import type { FrameManagementToolDependencies } from "../Interfaces/FrameManagementToolDependencies";
import type { NoSvgBoundTool } from "../Interfaces/NoSvgBoundTool";
import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";
import { AgentToolValidation } from "./AgentToolValidation";
import { FrameMutationToolSupport } from "./FrameMutationToolSupport";
import { SortingLayerToolDefinitions } from "./SortingLayerToolDefinitions";

export class SortingLayerToolFactory
{
  static create(dependencies: FrameManagementToolDependencies): readonly NoSvgBoundTool[]
  {
    return SortingLayerToolDefinitions.create().map((definition) => ({
      ...definition,
      handle: (input: Record<string, unknown>) => Promise.resolve(SortingLayerToolFactory.setSortingLayers(dependencies, input)),
    }));
  }

  private static setSortingLayers(dependencies: FrameManagementToolDependencies, input: Record<string, unknown>): NoSvgToolOutcome
  {
    const coordinator = FrameMutationToolSupport.coordinatorOf(dependencies);

    if (coordinator === null) {
      return { ok: false, error: "no project is open" };
    }

    try {
      const layers = SortingLayerService.replace(coordinator, SortingLayerToolFactory.drafts(input["layers"]), "Agent: edit sorting layers");

      return {
        ok: true,
        summary: `sorting layers (back to front): ${layers.map((layer) => `${layer.name} (${layer.id})`).join(", ")}`,
        data: { sortingLayers: layers.map((layer, index) => ({ id: layer.id, name: layer.name, position: index })) },
      };
    } catch (error) {
      if (error instanceof SortingLayerError) {
        return { ok: false, error: error.message };
      }

      return { ok: false, error: error instanceof Error ? error.message : "sorting layers could not be changed" };
    }
  }

  private static drafts(layers: unknown): readonly SortingLayerDraft[]
  {
    if (!Array.isArray(layers)) {
      return [];
    }

    return layers.filter((layer) => AgentToolValidation.isRecord(layer)).map((layer: Record<string, unknown>) => ({
      name: typeof layer["name"] === "string" ? layer["name"] : "",
      ...(typeof layer["id"] === "string" ? { id: layer["id"] } : {}),
    }));
  }
}
