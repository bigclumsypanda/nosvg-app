import { DEFINITION_ID_PATTERN, FILTER_KINDS, GRADIENT_KINDS, SVG_DEFINITION_CONFIG } from "../Config/SvgDefinitionToolConfig";
import { GRADIENT_COORDINATE, GRADIENT_STOPS, GRADIENT_UNITS, OPTIONAL_FRAME_ID, OPTIONAL_STRING, OPTIONAL_TRANSFORM } from "../Config/ToolSchemaFragments";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import { AgentToolValidation } from "./AgentToolValidation";

export class SvgDefinitionToolDefinitions
{
  static create(): readonly NoSvgToolDefinition[]
  {
    return [
      AgentToolValidation.defineTool({
        name: "define_gradient",
        description:
          'Create a reusable gradient in the frame defs and return its id; paint with fill "url(#id)". Coordinates are 0..1 fractions of each shape by default: linear uses x1/y1/x2/y2 (default top to bottom), radial cx/cy/r (default centered). An existing id redefines it.',
        inputSchema: AgentToolValidation.objectSchema({
          frameId: OPTIONAL_FRAME_ID,
          id: OPTIONAL_STRING,
          kind: { type: "string", enum: [...GRADIENT_KINDS] },
          stops: GRADIENT_STOPS,
          units: GRADIENT_UNITS,
          x1: GRADIENT_COORDINATE,
          y1: GRADIENT_COORDINATE,
          x2: GRADIENT_COORDINATE,
          y2: GRADIENT_COORDINATE,
          cx: GRADIENT_COORDINATE,
          cy: GRADIENT_COORDINATE,
          r: GRADIENT_COORDINATE,
          fx: GRADIENT_COORDINATE,
          fy: GRADIENT_COORDINATE,
          transform: OPTIONAL_TRANSFORM,
        }, ["kind", "stops"]),
        validateFields: (input) => {
          const base = AgentToolValidation.checkMutationBase(input);

          if (base !== null) {
            return base;
          }

          const kind = input["kind"];

          if (typeof kind !== "string" || !GRADIENT_KINDS.includes(kind as (typeof GRADIENT_KINDS)[number])) {
            return `kind must be one of ${GRADIENT_KINDS.join(", ")}`;
          }

          const idError = SvgDefinitionToolDefinitions.validateId(input);

          if (idError !== null) {
            return idError;
          }

          if (!Array.isArray(input["stops"])) {
            return "stops must be an array of color stops";
          }

          return SvgDefinitionToolDefinitions.validateCoordinates(input);
        },
      }),
      AgentToolValidation.defineTool({
        name: "define_filter",
        description:
          'Create a reusable filter in the frame defs and return its id; apply it with filter "url(#id)". kind "blur" takes blur (radius); "shadow" is a drop shadow with dx/dy, blur, color and opacity. An existing id redefines it.',
        inputSchema: AgentToolValidation.objectSchema({
          frameId: OPTIONAL_FRAME_ID,
          id: OPTIONAL_STRING,
          kind: { type: "string", enum: [...FILTER_KINDS] },
          blur: { type: "number", minimum: 0, maximum: SVG_DEFINITION_CONFIG.maxBlur },
          dx: { type: "number" },
          dy: { type: "number" },
          color: OPTIONAL_STRING,
          opacity: { type: "number", minimum: 0, maximum: 1 },
        }, ["kind"]),
        validateFields: (input) => {
          const base = AgentToolValidation.checkMutationBase(input);

          if (base !== null) {
            return base;
          }

          const kind = input["kind"];

          if (typeof kind !== "string" || !FILTER_KINDS.includes(kind as (typeof FILTER_KINDS)[number])) {
            return `kind must be one of ${FILTER_KINDS.join(", ")}`;
          }

          const idError = SvgDefinitionToolDefinitions.validateId(input);

          if (idError !== null) {
            return idError;
          }

          for (const field of ["blur", "dx", "dy", "opacity"] as const) {
            const value = input[field];

            if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value))) {
              return `${field} must be a finite number`;
            }
          }

          return AgentToolValidation.optionalNonEmptyString(input, "color");
        },
      }),
    ];
  }

  private static validateId(input: Record<string, unknown>): string | null
  {
    const id = input["id"];

    if (id === undefined) {
      return null;
    }

    if (typeof id !== "string" || id.length === 0 || id.length > SVG_DEFINITION_CONFIG.maxIdLength) {
      return `id must be 1..${SVG_DEFINITION_CONFIG.maxIdLength} characters`;
    }

    return DEFINITION_ID_PATTERN.test(id) ? null : "id must start with a letter and use only letters, digits, dot, underscore or hyphen";
  }

  private static validateCoordinates(input: Record<string, unknown>): string | null
  {
    for (const field of ["x1", "y1", "x2", "y2", "cx", "cy", "r", "fx", "fy"] as const) {
      const value = input[field];

      if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value))) {
        return `${field} must be a finite number`;
      }
    }

    const radius = input["r"];

    if (typeof radius === "number" && radius <= 0) {
      return "r must be greater than 0";
    }

    return null;
  }
}
