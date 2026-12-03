import { LayerLockedError } from "@/Domain/Layers/Models/LayerLockedError";
import { AgentEditLockedError } from "@/Domain/Transactions/Engine/Models/AgentEditLockedError";
import { StaleRevisionError } from "@/Domain/Transactions/Engine/Models/StaleRevisionError";
import { SvgSubtreeRejectedError } from "@/Domain/Transactions/Engine/Models/SvgSubtreeRejectedError";
import type { MutationFailResult } from "../Types/MutationFailResult";
import { MutationFailures } from "./MutationFailures";

export class MutationDomainFailureMapper
{
  static map(error: unknown): MutationFailResult
  {
    if (error instanceof AgentEditLockedError) {
      return MutationFailures.mutationError(error.message);
    }

    if (error instanceof StaleRevisionError) {
      return MutationFailures.mutationError(MutationFailures.staleRevisionMessage(error.baseRevision, error.currentRevision), true);
    }

    if (error instanceof SvgSubtreeRejectedError) {
      return MutationFailures.mutationError(
        `unsafe SVG was rejected and nothing was changed: ${error.message}; `
          + `remove scripts, event handlers, foreign content and external references and retry `
          + `with a new operationId`,
      );
    }

    if (error instanceof LayerLockedError) {
      return MutationFailures.mutationError(
        `layer '${error.layerId}' is locked and nothing was changed; `
          + `ask the user to unlock it first, or edit a different layer`,
      );
    }

    if (error instanceof Error) {
      if (/locked/.test(error.message)) {
        return MutationFailures.mutationError(`${error.message}; nothing was changed`);
      }

      if (/own descendant|into itself/.test(error.message)) {
        return MutationFailures.mutationError(
          `invalid structure and nothing was changed: ${error.message}; `
            + `choose a parent that is not the layer itself or one of its descendants`,
        );
      }

      if (/not found|does not exist|missing/i.test(error.message)) {
        return MutationFailures.mutationError(
          `${error.message}; nothing was changed — re-read get_layer_tree or `
            + `find_layers and retry with a current id`,
        );
      }

      return MutationFailures.mutationError(`${error.message}; nothing was changed`);
    }

    return MutationFailures.mutationError("tool execution failed; nothing was changed");
  }
}
