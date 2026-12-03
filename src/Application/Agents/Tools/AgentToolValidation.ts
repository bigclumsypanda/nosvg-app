import { SORTING_LAYER_LIMITS } from "@/Domain/Sorting/Config/SortingLayerLimits";
import { SortingLayerCatalog } from "@/Domain/Sorting/Models/SortingLayerCatalog";

import { FRAME_READ_TOOL_SET, READ_TOOL_SET } from "../Config/AgentToolNames";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import type { NoSvgToolHints } from "../Interfaces/NoSvgToolHints";
import type { NoSvgToolKind } from "../Types/NoSvgToolKind";
import { AgentToolInputGuard } from "./AgentToolInputGuard";

export class AgentToolValidation
{
  static isRecord(value: unknown): value is Record<string, unknown>
  {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  static nonEmptyString(value: unknown): value is string
  {
    return typeof value === "string" && value.trim().length > 0;
  }

  static optionalNonEmptyString(input: Record<string, unknown>, field: string): string | null
  {
    const value = input[field];

    if (value === undefined) {
      return null;
    }

    if (!AgentToolValidation.nonEmptyString(value)) {
      return `${field} must be a non-empty string`;
    }

    return null;
  }

  static checkMutationBase(input: Record<string, unknown>): string | null
  {
    const operationId = input["operationId"];

    if (!AgentToolValidation.nonEmptyString(operationId)) {
      return "operationId must be a non-empty string";
    }

    if (operationId.length > 128) {
      return "operationId must be at most 128 characters";
    }

    const baseRevision = input["baseRevision"];

    if (typeof baseRevision !== "number" || !Number.isSafeInteger(baseRevision) || baseRevision < 0) {
      return "baseRevision must be a non-negative integer";
    }

    return null;
  }

  static defineTool<Name extends string>(definition: {
    readonly name: Name;
    readonly description: string;
    readonly inputSchema: Record<string, unknown>;
    readonly validateFields: (input: Record<string, unknown>) => string | null;
    readonly hints?: NoSvgToolHints;
  }): NoSvgToolDefinition & { readonly name: Name }
  {
    const kind: NoSvgToolKind = READ_TOOL_SET.has(definition.name) || FRAME_READ_TOOL_SET.has(definition.name) ? "read" : "mutation";

    return AgentToolValidation.build(definition, kind);
  }

  static defineReadTool<Name extends string>(definition: {
    readonly name: Name;
    readonly description: string;
    readonly inputSchema: Record<string, unknown>;
    readonly validateFields: (input: Record<string, unknown>) => string | null;
    readonly hints?: NoSvgToolHints;
  }): NoSvgToolDefinition & { readonly name: Name }
  {
    return AgentToolValidation.build(definition, "read");
  }

  private static build<Name extends string>(definition: {
    readonly name: Name;
    readonly description: string;
    readonly inputSchema: Record<string, unknown>;
    readonly validateFields: (input: Record<string, unknown>) => string | null;
    readonly hints?: NoSvgToolHints;
  }, kind: NoSvgToolKind): NoSvgToolDefinition & { readonly name: Name }
  {
    return {
      name: definition.name,
      kind,
      description: definition.description,
      inputSchema: definition.inputSchema,
      ...(definition.hints === undefined ? {} : { hints: definition.hints }),
      validate: (input: unknown) => {
        const record = AgentToolInputGuard.validateRecord(definition.name, input);

        if (typeof record === "string") {
          return AgentToolInputGuard.fail(record);
        }

        const frameError = AgentToolValidation.optionalNonEmptyString(record, "frameId");

        if (frameError !== null) {
          return AgentToolInputGuard.fail(`${definition.name}: ${frameError}`);
        }

        const fieldError = definition.validateFields(record);

        if (fieldError !== null) {
          return AgentToolInputGuard.fail(`${definition.name}: ${fieldError}`);
        }

        return { ok: true, value: record };
      },
    };
  }

  static objectSchema(properties: Record<string, unknown>, required: readonly string[] = []): Record<string, unknown>
  {
    return {
      type: "object",
      properties,
      required: [...required],
      additionalProperties: false,
    };
  }

  static validateParametersField(input: Record<string, unknown>): string | null
  {
    const parameters = input["parameters"];

    if (parameters === undefined) {
      return null;
    }

    if (!Array.isArray(parameters)) {
      return "parameters must be an array of parameter definitions";
    }

    if (parameters.length > 64) {
      return "parameters must contain at most 64 definitions";
    }

    for (const parameter of parameters) {
      if (!AgentToolValidation.isRecord(parameter)) {
        return "parameters entries must be objects";
      }
    }

    return null;
  }

  static validateParentIdField(input: Record<string, unknown>): string | null
  {
    const parentId = input["parentId"];

    if (parentId === undefined || parentId === null) {
      return null;
    }

    if (typeof parentId !== "string") {
      return "parentId must be a managed layer id or null";
    }

    if (parentId.length > 256) {
      return "parentId is too long";
    }

    return null;
  }

  static validatePositionField(input: Record<string, unknown>): string | null
  {
    const position = input["position"];

    if (position === undefined) {
      return null;
    }

    if (typeof position !== "number" || !Number.isSafeInteger(position) || position < 0) {
      return "position must be a non-negative integer";
    }

    return null;
  }

  static validateSortingFields(input: Record<string, unknown>): string | null
  {
    const layer = input["sortingLayer"];
    const order = input["sortingOrder"];

    if (layer !== undefined && layer !== null && (typeof layer !== "string" || layer.trim().length === 0 || layer.length > 64)) {
      return "sortingLayer must be a sorting layer id or name, or null";
    }

    if (order !== undefined && order !== null && (typeof order !== "number" || !SortingLayerCatalog.isValidOrder(order))) {
      return `sortingOrder must be an integer in -${SORTING_LAYER_LIMITS.maxOrder}..${SORTING_LAYER_LIMITS.maxOrder}, or null`;
    }

    return null;
  }

  static validateNameField(input: Record<string, unknown>): string | null
  {
    const name = input["name"];

    if (name === undefined) {
      return null;
    }

    if (typeof name !== "string" || name.length === 0 || name.length > 256) {
      return "name must be 1..256 characters";
    }

    return null;
  }
}
