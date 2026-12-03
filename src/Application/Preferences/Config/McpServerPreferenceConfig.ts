import type { McpServerPreference } from "../Interfaces/McpServerPreference";

export const MCP_SERVER_PORT_RANGE = { min: 1024, max: 65_535 } as const;

export const DEFAULT_MCP_SERVER_PREFERENCE: McpServerPreference = {
  exposure: "loopback",
  port: 7430,
  autoStart: false,
};
