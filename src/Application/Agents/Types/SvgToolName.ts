import type { FRAME_MUTATION_TOOL_NAMES, FRAME_READ_TOOL_NAMES, PROJECT_MUTATION_TOOL_NAMES, SVG_MUTATION_TOOL_NAMES, SVG_READ_TOOL_NAMES } from "../Config/AgentToolNames";

export type SvgToolName =
  | (typeof SVG_READ_TOOL_NAMES)[number]
  | (typeof SVG_MUTATION_TOOL_NAMES)[number]
  | (typeof FRAME_READ_TOOL_NAMES)[number]
  | (typeof FRAME_MUTATION_TOOL_NAMES)[number]
  | (typeof PROJECT_MUTATION_TOOL_NAMES)[number];
