import { LAYER_EDIT_LIMITS } from "../Config/LayerEditLimits";
import { LAYER_PATCH_EDITS, OPTIONAL_FRAME_ID, STRING } from "../Config/ToolSchemaFragments";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import { AgentToolValidation } from "./AgentToolValidation";

export class LayerPatchToolDefinition
{
  static create(): NoSvgToolDefinition
  {
    return AgentToolValidation.defineTool({
      name: "patch_layer",
      description:
        "Change part of one layer's SVG without resending the rest: each edit replaces oldText with newText in the svg get_layer returned. Prefer it to replace_layer for small changes (a path's d, one shape, a few attributes). An edit whose oldText is not found once is skipped and listed in notApplied.",
      inputSchema: AgentToolValidation.objectSchema({
        frameId: OPTIONAL_FRAME_ID,
        layerId: STRING,
        edits: LAYER_PATCH_EDITS,
      }, ["layerId", "edits"]),
      validateFields: (input) => {
        const base = AgentToolValidation.checkMutationBase(input);

        if (base !== null) {
          return base;
        }

        if (!AgentToolValidation.nonEmptyString(input["layerId"])) {
          return "layerId must be a non-empty string";
        }

        return LayerPatchToolDefinition.validateEdits(input["edits"]);
      },
    });
  }

  private static validateEdits(edits: unknown): string | null
  {
    if (!Array.isArray(edits) || edits.length === 0 || edits.length > LAYER_EDIT_LIMITS.maxEdits) {
      return `edits must be an array of 1..${LAYER_EDIT_LIMITS.maxEdits} { oldText, newText } objects`;
    }

    for (const [index, edit] of edits.entries()) {
      const problem = LayerPatchToolDefinition.validateEdit(edit);

      if (problem !== null) {
        return `edits[${index}]: ${problem}`;
      }
    }

    return null;
  }

  private static validateEdit(edit: unknown): string | null
  {
    if (!AgentToolValidation.isRecord(edit)) {
      return "must be an object with oldText and newText";
    }

    const { oldText, newText } = edit;

    if (!AgentToolValidation.nonEmptyString(oldText) || typeof newText !== "string") {
      return "oldText must be a non-empty string and newText a string";
    }

    if (oldText.length > LAYER_EDIT_LIMITS.maxTextLength || newText.length > LAYER_EDIT_LIMITS.maxTextLength) {
      return `oldText and newText must be at most ${LAYER_EDIT_LIMITS.maxTextLength} characters`;
    }

    if (oldText === newText) {
      return "oldText and newText are identical";
    }

    return null;
  }
}
