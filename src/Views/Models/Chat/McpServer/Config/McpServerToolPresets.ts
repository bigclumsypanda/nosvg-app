import {
  FRAME_MUTATION_TOOL_NAMES,
  FRAME_READ_TOOL_NAMES,
  MCP_SERVER_ONLY_TOOL_NAMES,
  MCP_SERVER_ONLY_WRITE_TOOL_NAMES,
  PROJECT_FILE_READ_TOOL_NAMES,
  PROJECT_MUTATION_TOOL_NAMES,
  PROJECT_RESOURCE_TOOL_NAMES,
  SVG_READ_TOOL_NAMES,
} from "@/Application/Agents/Config/AgentToolNames";

import type { McpServerToolPreset } from "../../Interfaces/McpServerToolPreset";
import { MCP_SERVER_TOOL_GROUPS } from "./McpServerToolGroups";

export const MCP_SERVER_TOOL_CATALOGUE: readonly string[] = MCP_SERVER_TOOL_GROUPS.flatMap((group) => group.tools);

const DESTRUCTIVE_TOOLS: ReadonlySet<string> = new Set(["delete_layer", "delete_frame"]);

const PROJECT_SHAPING_TOOLS: ReadonlySet<string> = new Set<string>([...FRAME_MUTATION_TOOL_NAMES, ...PROJECT_MUTATION_TOOL_NAMES]);

export const MCP_SERVER_TOOL_PRESETS: readonly McpServerToolPreset[] = [
  { id: "full", tools: MCP_SERVER_TOOL_CATALOGUE },
  { id: "safe", tools: MCP_SERVER_TOOL_CATALOGUE.filter((tool) => !DESTRUCTIVE_TOOLS.has(tool)) },
  { id: "layers", tools: MCP_SERVER_TOOL_CATALOGUE.filter((tool) => !PROJECT_SHAPING_TOOLS.has(tool)) },
  {
    id: "read",
    tools: [
      ...MCP_SERVER_ONLY_TOOL_NAMES.filter((tool) => !MCP_SERVER_ONLY_WRITE_TOOL_NAMES.includes(tool)),
      ...SVG_READ_TOOL_NAMES,
      ...FRAME_READ_TOOL_NAMES,
      ...PROJECT_RESOURCE_TOOL_NAMES,
      ...PROJECT_FILE_READ_TOOL_NAMES,
    ],
  },
];
