import type { AgentTool } from "@earendil-works/pi-agent-core";
import type { ImageContent, TextContent } from "@earendil-works/pi-ai";

import type { NoSvgBoundTool } from "../../Interfaces/NoSvgBoundTool";
import type { NoSvgToolExecutor } from "../../Interfaces/NoSvgToolExecutor";
import { ToolResultContentBuilder } from "../../Tools/ToolResultContentBuilder";
import type { NoSvgToolOutcome } from "../../Types/NoSvgToolOutcome";
import { PI_TOOL_LABELS } from "../Config/PiToolLabels";
import type { PiAgentTool } from "../Types/PiAgentTool";
import { PiToolArgumentNormalizer } from "./PiToolArgumentNormalizer";

export class PiToolAdapter
{
  static toAgentTools(tools: readonly NoSvgBoundTool[], executor: NoSvgToolExecutor): readonly PiAgentTool[]
  {
    return tools.map((tool) => PiToolAdapter.toAgentTool(tool, executor));
  }

  private static toAgentTool(tool: NoSvgBoundTool, executor: NoSvgToolExecutor): AgentTool
  {
    return {
      name: tool.name,
      label: PI_TOOL_LABELS[tool.name] ?? tool.name,
      description: tool.description,
      parameters: tool.inputSchema,
      prepareArguments: (args) => PiToolArgumentNormalizer.normalize(args, tool.inputSchema),
      ...(tool.kind === "mutation" ? { executionMode: "sequential" as const } : {}),
      execute: async (toolCallId, parameters, signal) => {
        const outcome = await executor.execute(tool.name, parameters, toolCallId, signal);

        if (!outcome.ok) {
          throw new Error(outcome.error);
        }

        return PiToolAdapter.success(outcome);
      },
    };
  }

  private static success(outcome: Extract<NoSvgToolOutcome, { ok: true }>): {
    readonly content: (TextContent | ImageContent)[];
    readonly details: unknown;
  }
  {
    return {
      content: ToolResultContentBuilder.build(outcome).map((block) => ({ ...block })),
      details: outcome.summary === undefined ? {} : { summary: outcome.summary },
    };
  }
}
