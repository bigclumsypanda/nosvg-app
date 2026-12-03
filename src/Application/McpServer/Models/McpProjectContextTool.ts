import { OPTIONAL_BOOLEAN } from "@/Application/Agents/Config/ToolSchemaFragments";
import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";
import { AgentToolValidation } from "@/Application/Agents/Tools/AgentToolValidation";

import { MCP_PROJECT_CONTEXT_TOOL_NAME } from "../Config/McpServerConfig";
import { McpServerInstructionsBuilder } from "./McpServerInstructionsBuilder";

export class McpProjectContextTool
{
  static bind(describe: () => Promise<string>): NoSvgBoundTool
  {
    const definition = AgentToolValidation.defineReadTool({
      name: MCP_PROJECT_CONTEXT_TOOL_NAME,
      description:
        "Call this first. Returns the NoSVG context for the Pack selected in the app: frames with ids, sizes, revisions, layers and parameter ids, the current selection, project instructions and available skills. With includeGuidelines (default true) it also returns the NoSVG editing guidelines; pass false on later calls.",
      inputSchema: AgentToolValidation.objectSchema({ includeGuidelines: OPTIONAL_BOOLEAN }),
      validateFields: (input) => {
        const includeGuidelines = input["includeGuidelines"];

        if (includeGuidelines !== undefined && typeof includeGuidelines !== "boolean") {
          return "includeGuidelines must be a boolean";
        }

        return null;
      },
    });

    return {
      ...definition,
      handle: async (input) => {
        const context = await describe();
        const text = input["includeGuidelines"] === false ? context : `${McpServerInstructionsBuilder.build()}\n\n${context}`;

        return { ok: true as const, summary: text };
      },
    };
  }
}
