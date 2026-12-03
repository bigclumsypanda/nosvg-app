import type { NoSvgBoundTool } from "../Interfaces/NoSvgBoundTool";
import type { NoSvgToolDefinition } from "../Interfaces/NoSvgToolDefinition";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import type { SvgToolName } from "../Types/SvgToolName";
import { DocumentMutationToolDefinitions } from "./DocumentMutationToolDefinitions";
import { DocumentReadToolDefinitions } from "./DocumentReadToolDefinitions";

export class NoSvgDocumentToolRegistry
{
  static createDocumentTools(handlers: Partial<Record<SvgToolName, NoSvgToolHandler>> = {}): readonly NoSvgBoundTool[]
  {
    const unregistered = (name: SvgToolName): NoSvgToolHandler => () =>
      Promise.resolve({
        ok: false as const,
        error: `no domain handler registered for '${name}'`,
      });

    return [...DocumentReadToolDefinitions.create(), ...DocumentMutationToolDefinitions.create()].map((definition) =>
      NoSvgDocumentToolRegistry.attachHandler(definition, handlers[definition.name as SvgToolName] ?? unregistered(definition.name as SvgToolName))
    );
  }

  private static attachHandler(definition: NoSvgToolDefinition, handle: NoSvgToolHandler): NoSvgBoundTool
  {
    return { ...definition, handle };
  }
}
