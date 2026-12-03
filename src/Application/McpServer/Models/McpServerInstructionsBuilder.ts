import { PACK_SCOPE_INSTRUCTIONS, PROJECT_FILE_INSTRUCTIONS, SVG_EDITOR_SYSTEM_INSTRUCTIONS } from "@/Application/Agents/Config/AgentInstructions";

import { MCP_SERVER_MODE_INSTRUCTIONS } from "../Config/McpServerInstructions";

export class McpServerInstructionsBuilder
{
  static build(experimentInstructions: readonly string[] = [], projectServers: string | null = null): string
  {
    const sections = [SVG_EDITOR_SYSTEM_INSTRUCTIONS, PACK_SCOPE_INSTRUCTIONS, PROJECT_FILE_INSTRUCTIONS, MCP_SERVER_MODE_INSTRUCTIONS, ...experimentInstructions];

    return [...sections, ...(projectServers === null ? [] : [projectServers])].join("\n\n");
  }
}
