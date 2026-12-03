import type { AgentTool } from "@earendil-works/pi-agent-core";

import type { PiAgentTool } from "@/Application/Agents/Pi/Types/PiAgentTool";

import type { McpCallResult } from "../Interfaces/McpCallResult";
import type { McpToolBinding } from "../Interfaces/McpToolBinding";
import type { McpToolDetails } from "../Types/McpToolDetails";
import { McpContentConverter } from "./McpContentConverter";

export class McpToolAdapter
{
  static toAgentTools(bindings: readonly McpToolBinding[], live: () => readonly McpToolBinding[] = () => bindings): readonly PiAgentTool[]
  {
    return bindings.map((binding) => McpToolAdapter.toAgentTool(binding, live));
  }

  private static toAgentTool(binding: McpToolBinding, live: () => readonly McpToolBinding[]): AgentTool
  {
    return {
      name: binding.modelName,
      label: `${binding.serverDisplayName}: ${binding.toolName}`,
      description: binding.description,
      parameters: binding.inputSchema,
      execute: async (_toolCallId, parameters, signal) => {
        const current = live().find((candidate) => candidate.modelName === binding.modelName);

        if (current === undefined) {
          throw new Error(`${binding.modelName} is not available now: it was switched off in the project's MCP servers, or its server disconnected.`);
        }

        const args = McpToolAdapter.asArguments(parameters);
        const result = await current.call(args, signal);

        if (result.isError) {
          throw new Error(McpToolAdapter.errorText(result) || `MCP tool '${binding.toolName}' failed`);
        }

        const conversion = McpContentConverter.toPiContent(result);

        const details: McpToolDetails = {
          mcp: {
            serverId: binding.serverId,
            serverDisplayName: binding.serverDisplayName,
            toolName: binding.toolName,
            status: "completed",
            summary: conversion.summary,
            truncated: conversion.truncated,
            readOnly: binding.readOnly,
            files: result.kept?.files ?? [],
          },
        };

        return { content: [...conversion.content], details };
      },
    };
  }

  private static asArguments(parameters: unknown): Readonly<Record<string, unknown>>
  {
    if (typeof parameters === "object" && parameters !== null && !Array.isArray(parameters)) {
      return parameters as Record<string, unknown>;
    }

    return {};
  }

  private static errorText(result: McpCallResult): string
  {
    return result.content
      .filter((block): block is { readonly type: "text"; readonly text: string } => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .slice(0, 1_000);
  }
}
