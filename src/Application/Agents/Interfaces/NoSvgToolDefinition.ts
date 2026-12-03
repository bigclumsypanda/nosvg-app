import type { NoSvgToolKind } from "../Types/NoSvgToolKind";
import type { NoSvgToolValidation } from "../Types/NoSvgToolValidation";
import type { NoSvgToolHints } from "./NoSvgToolHints";

export interface NoSvgToolDefinition
{
  readonly name: string;
  readonly kind: NoSvgToolKind;
  readonly description: string;
  readonly inputSchema: Record<string, unknown>;
  readonly hints?: NoSvgToolHints;
  readonly validate: (input: unknown) => NoSvgToolValidation;
}
