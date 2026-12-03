import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";
import { ToolResultContentBuilder } from "@/Application/Agents/Tools/ToolResultContentBuilder";
import type { NoSvgToolOutcome } from "@/Application/Agents/Types/NoSvgToolOutcome";

import type { McpServerCallResult } from "../Interfaces/McpServerCallResult";
import type { McpServerToolDescriptor } from "../Interfaces/McpServerToolDescriptor";
import { McpProjectFileLinks } from "./McpProjectFileLinks";

export class McpServerResultMapper
{
  static toDescriptor(tool: NoSvgBoundTool): McpServerToolDescriptor
  {
    const isMutation = tool.kind === "mutation";

    return {
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
      annotations: {
        readOnlyHint: !isMutation,
        destructiveHint: isMutation && tool.hints?.destructive === true,
        ...(tool.hints?.openWorld === true ? { openWorldHint: true } : {}),
      },
    };
  }

  static toCallResult(outcome: NoSvgToolOutcome, toolName = ""): McpServerCallResult
  {
    if (!outcome.ok) {
      return McpServerResultMapper.error(outcome.error);
    }

    return { content: [...ToolResultContentBuilder.build(outcome), ...McpProjectFileLinks.fromResult(toolName, outcome.data)], isError: false };
  }

  static error(message: string): McpServerCallResult
  {
    return { content: [{ type: "text", text: message }], isError: true };
  }
}
