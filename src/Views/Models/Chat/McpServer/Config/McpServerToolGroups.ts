import {
  FRAME_MANAGEMENT_TOOL_NAMES,
  MCP_SERVER_ONLY_TOOL_NAMES,
  PROJECT_FILE_TOOL_NAMES,
  PROJECT_MUTATION_TOOL_NAMES,
  PROJECT_RESOURCE_TOOL_NAMES,
  SVG_MUTATION_TOOL_NAMES,
  SVG_READ_TOOL_NAMES,
} from "@/Application/Agents/Config/AgentToolNames";
import { EXPERIMENTAL_AGENT_TOOL_NAMES } from "@/Application/Agents/Config/ExperimentalAgentContributions";

import type { McpServerToolGroup } from "../../Interfaces/McpServerToolGroup";

export const MCP_SERVER_TOOL_GROUPS: readonly McpServerToolGroup[] = [
  { id: "mcp", tools: MCP_SERVER_ONLY_TOOL_NAMES },
  { id: "read", tools: SVG_READ_TOOL_NAMES },
  { id: "edit", tools: SVG_MUTATION_TOOL_NAMES },
  { id: "frames", tools: FRAME_MANAGEMENT_TOOL_NAMES },
  { id: "project", tools: [...PROJECT_MUTATION_TOOL_NAMES, ...PROJECT_RESOURCE_TOOL_NAMES, ...PROJECT_FILE_TOOL_NAMES] },
  { id: "experimental", tools: EXPERIMENTAL_AGENT_TOOL_NAMES },
];
