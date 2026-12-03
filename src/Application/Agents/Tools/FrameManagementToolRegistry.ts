import type { NoSvgBoundTool } from "../Interfaces/NoSvgBoundTool";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import type { SvgToolName } from "../Types/SvgToolName";
import { FrameMutationToolDefinitions } from "./FrameMutationToolDefinitions";
import { FrameQueryToolDefinitions } from "./FrameQueryToolDefinitions";
import { PackToolDefinitions } from "./PackToolDefinitions";

export class FrameManagementToolRegistry
{
  static createFrameTools(handlers: Partial<Record<SvgToolName, NoSvgToolHandler>> = {}): readonly NoSvgBoundTool[]
  {
    const unregistered = (name: SvgToolName): NoSvgToolHandler => () =>
      Promise.resolve({
        ok: false as const,
        error: `no domain handler registered for '${name}'`,
      });

    const definitions: readonly NoSvgToolDefinition[] = [
      ...FrameQueryToolDefinitions.create(),
      ...FrameMutationToolDefinitions.create(),
      ...PackToolDefinitions.create(),
    ];

    return definitions.map((definition) => ({
      ...definition,
      handle: handlers[definition.name as SvgToolName] ?? unregistered(definition.name as SvgToolName),
    }));
  }
}
