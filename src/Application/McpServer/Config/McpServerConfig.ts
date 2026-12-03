import type { MCP_SERVER_ONLY_TOOL_NAMES } from "@/Application/Agents/Config/AgentToolNames";

export const MCP_SERVER_AGENT_ID = "nosvg-mcp";

export const MCP_SERVER_CHAT_ID = "mcp";

export const MCP_PROJECT_CONTEXT_TOOL_NAME: (typeof MCP_SERVER_ONLY_TOOL_NAMES)[number] = "get_project_context";

export const MCP_EXPORT_TOOL_NAME: (typeof MCP_SERVER_ONLY_TOOL_NAMES)[number] = "export_frame";

export const MCP_EXPORT_TO_PROJECT_TOOL_NAME: (typeof MCP_SERVER_ONLY_TOOL_NAMES)[number] = "export_frame_to_project";

export const MCP_ADD_PROJECT_FILE_TOOL_NAME: (typeof MCP_SERVER_ONLY_TOOL_NAMES)[number] = "add_project_file";

export const MCP_PROJECT_FILE_READ_TOOL = "read_project_file";

export const MCP_PROJECT_FILE_RESOURCES = Object.freeze({
  uriPrefix: "nosvg://project/files/",
  uriTemplate: "nosvg://project/files/{id}",
  pageSize: 100,
  readMaxBytes: 8 * 1024 * 1024,
});

export const MCP_EXPORT_LIMITS = Object.freeze({
  svgMaxBytes: 2 * 1024 * 1024,
  pngMaxBytes: 8 * 1024 * 1024,
  raster: Object.freeze({ defaultLongestSide: 2048, maxDimension: 4096, maxPixels: 16 * 1024 * 1024 }),
});

export const MCP_SERVER_EDIT_LOCK_IDLE_MS = 10_000;

export const MCP_SERVER_ACTIVITY_LIMIT = 200;

export const MCP_OPEN_PROJECT_TOOL_NAME: (typeof MCP_SERVER_ONLY_TOOL_NAMES)[number] = "open_project";

export const MCP_CREATE_PROJECT_TOOL_NAME: (typeof MCP_SERVER_ONLY_TOOL_NAMES)[number] = "create_project";

export const MCP_SAVE_PROJECT_TOOL_NAME: (typeof MCP_SERVER_ONLY_TOOL_NAMES)[number] = "save_project";

export const MCP_RECENT_PROJECTS_LISTED = 10;

export const MCP_SERVER_OPENING_MESSAGE = "NoSVG is still opening a project; nothing was changed. Call the tool again in a moment.";

export const MCP_SERVER_NO_PROJECT_MESSAGE =
  "No NoSVG project is open: open one with open_project (get_project_context lists recent ones), create one with create_project, or ask the user to open one in NoSVG.";
