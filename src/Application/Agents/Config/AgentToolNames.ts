export const SVG_READ_TOOL_NAMES = [
  "get_document_summary",
  "get_layer_tree",
  "find_layers",
  "get_layer",
  "get_layer_svg",
  "render_layer",
] as const;

export const SVG_MUTATION_TOOL_NAMES = [
  "create_layer",
  "replace_layer",
  "patch_layer",
  "edit_layer_shapes",
  "update_layer_attributes",
  "set_layer_parameter",
  "add_layer_parameters",
  "set_layer_structure",
  "delete_layer",
  "duplicate_layer",
  "align_layers",
  "group_layers",
  "ungroup_layer",
  "define_gradient",
  "define_filter",
  "set_document_settings",
] as const;

export const FRAME_READ_TOOL_NAMES = [
  "list_frames",
  "get_frame",
  "list_packs",
] as const;

export const FRAME_MUTATION_TOOL_NAMES = [
  "switch_pack",
  "create_frame",
  "rename_frame",
  "move_frame",
  "resize_frame",
  "set_frame_background",
  "delete_frame",
] as const;

export const PROJECT_MUTATION_TOOL_NAMES = ["set_sorting_layers"] as const;

export const PROJECT_MUTATION_TOOL_SET: ReadonlySet<string> = new Set(PROJECT_MUTATION_TOOL_NAMES);

export const FRAME_MANAGEMENT_TOOL_NAMES: readonly string[] = [
  ...FRAME_READ_TOOL_NAMES,
  ...FRAME_MUTATION_TOOL_NAMES,
];

export const SVG_EDITOR_TOOL_NAMES: readonly string[] = [
  ...SVG_READ_TOOL_NAMES,
  ...SVG_MUTATION_TOOL_NAMES,
  ...FRAME_MANAGEMENT_TOOL_NAMES,
  ...PROJECT_MUTATION_TOOL_NAMES,
];

export const READ_TOOL_SET: ReadonlySet<string> = new Set(SVG_READ_TOOL_NAMES);

export const FRAME_READ_TOOL_SET: ReadonlySet<string> = new Set(FRAME_READ_TOOL_NAMES);

export const FRAME_MANAGEMENT_TOOL_SET: ReadonlySet<string> = new Set(FRAME_MANAGEMENT_TOOL_NAMES);

export const PROJECT_RESOURCE_TOOL_NAMES = [
  "load_skill",
  "read_skill_resource",
  "list_references",
  "get_reference",
] as const;

export const PROJECT_RESOURCE_TOOL_SET: ReadonlySet<string> = new Set(PROJECT_RESOURCE_TOOL_NAMES);

export const PROJECT_FILE_TOOL_NAMES = ["list_project_files", "read_project_file", "place_project_file", "save_image_from_url"] as const;

export const PROJECT_FILE_TOOL_SET: ReadonlySet<string> = new Set(PROJECT_FILE_TOOL_NAMES);

export const PROJECT_FILE_READ_TOOL_NAMES = ["list_project_files", "read_project_file"] as const;

export const MCP_SERVER_ONLY_TOOL_NAMES = ["get_project_context", "export_frame", "export_frame_to_project", "add_project_file", "open_project", "create_project", "save_project"] as const;

export const MCP_SERVER_ONLY_WRITE_TOOL_NAMES: readonly (typeof MCP_SERVER_ONLY_TOOL_NAMES)[number][] = [
  "export_frame_to_project",
  "add_project_file",
  "open_project",
  "create_project",
  "save_project",
];

export const MCP_SERVER_ONLY_TOOL_SET: ReadonlySet<string> = new Set(MCP_SERVER_ONLY_TOOL_NAMES);

export const CHAT_ATTACHMENT_TOOL_NAMES = ["list_chat_attachments", "view_chat_attachment", "place_chat_attachment"] as const;

export const CHAT_ATTACHMENT_TOOL_SET: ReadonlySet<string> = new Set(CHAT_ATTACHMENT_TOOL_NAMES);

export const CHAT_INQUIRY_TOOL_NAMES = ["ask_question", "offer_options"] as const;

export const CHAT_INQUIRY_TOOL_SET: ReadonlySet<string> = new Set(CHAT_INQUIRY_TOOL_NAMES);

export const CHAT_ATTACHMENT_READ_TOOL_SET: ReadonlySet<string> = new Set(["list_chat_attachments", "view_chat_attachment"]);

export const FORBIDDEN_AGENT_TOOL_NAMES: readonly string[] = [
  "filesystem_read",
  "filesystem_write",
  "read_file",
  "write_file",
  "shell_exec",
  "exec_command",
  "run_shell",
  "http_fetch",
  "http_request",
  "network_request",
  "fetch_url",
  "dom_access",
  "dom_query",
  "evaluate_js",
  "eval_js",
  "read_project_settings",
  "write_project_settings",
  "get_credentials",
  "get_api_key",
  "set_api_key",
  "sql_query",
  "database_write",
];

export const FORBIDDEN_AGENT_TOOL_PATTERN = /(^|_)(filesystem|fs|shell|exec|spawn|fetch|xhr|socket|eval|credential|secret|stronghold)(_|$)/i;
