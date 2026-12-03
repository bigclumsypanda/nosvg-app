import type { McpServerIssueCode } from "@/Application/Mcp/Types/McpServerIssueCode";
import type { McpToolIssueCode } from "@/Application/Mcp/Types/McpToolIssueCode";

import { SERVER_ISSUE_KEYS, TOOL_ISSUE_KEYS } from "./Config/McpIssueKeys";

export class McpIssueTranslation
{
  static serverKey(code: McpServerIssueCode): string
  {
    return `project:mcpIssues.${SERVER_ISSUE_KEYS[code]}`;
  }

  static toolKey(code: McpToolIssueCode): string
  {
    return `project:mcpIssues.${TOOL_ISSUE_KEYS[code]}`;
  }
}
