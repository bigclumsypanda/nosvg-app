import { FRAME_MUTATION_TOOL_NAMES, SVG_MUTATION_TOOL_NAMES } from "../../Config/AgentToolNames";

export const AGENT_FOCUS_READ_TOOL_SET: ReadonlySet<string> = new Set([
  "get_document_summary",
  "get_layer_tree",
  "find_layers",
  "get_layer",
  "get_layer_svg",
  "render_layer",
  "get_frame",
  "view_chat_attachment",
]);

export const AGENT_FOCUS_ARTWORK_TOOL_SET: ReadonlySet<string> = new Set<string>([...SVG_MUTATION_TOOL_NAMES, "place_chat_attachment", "place_project_file"]);

export const AGENT_FOCUS_FRAME_TOOL_SET: ReadonlySet<string> = new Set<string>(FRAME_MUTATION_TOOL_NAMES);

export const AGENT_FOCUS_CREATING_TOOL_SET: ReadonlySet<string> = new Set<string>(["create_layer", "place_chat_attachment", "place_project_file"]);

export const AGENT_FOCUS_LAYER_FIELDS = ["layerId", "layerIds", "relativeTo"] as const;

export const AGENT_FOCUS_DOCUMENT_TARGET = "document";

export const AGENT_FOCUS_MAX_PENDING_CALLS = 64;
