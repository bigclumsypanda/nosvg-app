import { DEFAULT_MCP_SERVER_PREFERENCE } from "@/Application/Preferences/Config/McpServerPreferenceConfig";

import type { McpServerControllerSnapshot } from "../../Interfaces/McpServerControllerSnapshot";

export const INITIAL_MCP_SERVER_SNAPSHOT: McpServerControllerSnapshot = {
  settings: DEFAULT_MCP_SERVER_PREFERENCE,
  status: { state: "stopped" },
  busy: false,
  error: null,
  modeActive: false,
};
