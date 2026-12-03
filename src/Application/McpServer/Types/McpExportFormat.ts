export const MCP_EXPORT_FORMATS = ["svg", "png"] as const;

export type McpExportFormat = (typeof MCP_EXPORT_FORMATS)[number];
