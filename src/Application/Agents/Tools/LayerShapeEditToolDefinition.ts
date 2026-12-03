import { LAYER_EDIT_LIMITS } from "../Config/LayerEditLimits";
import { LAYER_SHAPE_CHANGES, OPTIONAL_FRAME_ID, STRING } from "../Config/ToolSchemaFragments";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import { AgentToolValidation } from "./AgentToolValidation";

export class LayerShapeEditToolDefinition
{
  static create(): NoSvgToolDefinition
  {
    return AgentToolValidation.defineTool({
      name: "edit_layer_shapes",
      description:
        "Replace, insert, remove or split single shapes of one layer by id (from get_layer); the rest stays untouched. Prefer it to replace_layer when only some shapes change. split breaks a compound path that draws several objects into one path per object. thickness makes a line thinner or thicker in place (never paint over a line to thin it). A change that cannot apply is skipped and listed in notApplied.",
      inputSchema: AgentToolValidation.objectSchema({
        frameId: OPTIONAL_FRAME_ID,
        layerId: STRING,
        changes: LAYER_SHAPE_CHANGES,
      }, ["layerId", "changes"]),
      validateFields: (input) => {
        const base = AgentToolValidation.checkMutationBase(input);

        if (base !== null) {
          return base;
        }

        if (!AgentToolValidation.nonEmptyString(input["layerId"])) {
          return "layerId must be a non-empty string";
        }

        return LayerShapeEditToolDefinition.validateChanges(input["changes"]);
      },
    });
  }

  private static validateChanges(changes: unknown): string | null
  {
    if (!Array.isArray(changes) || changes.length === 0 || changes.length > LAYER_EDIT_LIMITS.maxEdits) {
      return `changes must be an array of 1..${LAYER_EDIT_LIMITS.maxEdits} objects`;
    }

    for (const [index, change] of changes.entries()) {
      const problem = LayerShapeEditToolDefinition.validateChange(change);

      if (problem !== null) {
        return `changes[${index}]: ${problem}`;
      }
    }

    return null;
  }

  private static validateChange(change: unknown): string | null
  {
    if (!AgentToolValidation.isRecord(change)) {
      return "must be an object";
    }

    const needsId = change["action"] === "replace" || change["action"] === "remove" || change["action"] === "split" || change["action"] === "thickness";
    const needsSvg = change["action"] === "replace" || change["action"] === "insert";

    if (!needsId && !needsSvg) {
      return 'action must be "replace", "insert", "remove", "split" or "thickness"';
    }

    if (change["action"] === "thickness" && !LayerShapeEditToolDefinition.isThicknessChange(change["by"])) {
      return `thickness needs by: a non-zero number of units from -${LAYER_EDIT_LIMITS.maxThicknessChange} to ${LAYER_EDIT_LIMITS.maxThicknessChange}`;
    }

    if (needsId && !AgentToolValidation.nonEmptyString(change["id"])) {
      return `${String(change["action"])} needs the shape id`;
    }

    if (needsSvg && !LayerShapeEditToolDefinition.isShapeSvg(change["svg"])) {
      return `${String(change["action"])} needs svg with one SVG element (at most ${LAYER_EDIT_LIMITS.maxTextLength} characters)`;
    }

    for (const field of ["into", "before"] as const) {
      if (change[field] !== undefined && !AgentToolValidation.nonEmptyString(change[field])) {
        return `${field} must be a non-empty string`;
      }
    }

    return null;
  }

  private static isThicknessChange(by: unknown): boolean
  {
    return typeof by === "number" && Number.isFinite(by) && by !== 0 && Math.abs(by) <= LAYER_EDIT_LIMITS.maxThicknessChange;
  }

  private static isShapeSvg(svg: unknown): boolean
  {
    return AgentToolValidation.nonEmptyString(svg) && svg.length <= LAYER_EDIT_LIMITS.maxTextLength;
  }
}
