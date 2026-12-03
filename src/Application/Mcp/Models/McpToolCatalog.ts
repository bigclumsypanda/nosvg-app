import { MCP_MAX_TOOLS_PER_SERVER } from "../Config/McpConfig";
import type { McpToolDescriptor } from "../Interfaces/McpToolDescriptor";
import type { McpToolIssue } from "../Interfaces/McpToolIssue";
import type { McpToolRegistration } from "../Interfaces/McpToolRegistration";
import type { McpToolSelection } from "../Interfaces/McpToolSelection";
import type { McpToolSelectionInput } from "../Interfaces/McpToolSelectionInput";
import type { McpToolIssueCode } from "../Types/McpToolIssueCode";
import { McpJsonSchemaValidator } from "./McpJsonSchemaValidator";
import { McpToolName } from "./McpToolName";
import { McpToolPolicy } from "./McpToolPolicy";

export class McpToolCatalog
{
  static select(input: McpToolSelectionInput): McpToolSelection
  {
    const registrations: McpToolRegistration[] = [];
    const issues: McpToolIssue[] = [];
    const usedNames = new Set(input.usedNames);
    const tools = input.tools.slice(0, MCP_MAX_TOOLS_PER_SERVER);

    if (input.tools.length > MCP_MAX_TOOLS_PER_SERVER) {
      issues.push(McpToolCatalog.issue(input, "*", "tool-limit-exceeded", `more than ${MCP_MAX_TOOLS_PER_SERVER} tools`));
    }

    for (const tool of tools) {
      const modelName = McpToolName.forTool(input.stableKey, tool.name);
      const issue = McpToolCatalog.check(input, tool, modelName, usedNames);

      if (issue === "skipped") {
        continue;
      }

      if (issue !== null) {
        issues.push(issue);

        continue;
      }

      usedNames.add(modelName);
      registrations.push({ modelName, tool });
    }

    return { registrations, issues };
  }

  static unusable(stableKey: string, tool: McpToolDescriptor): McpToolIssueCode | null
  {
    if (!McpToolName.isNamespaced(McpToolName.forTool(stableKey, tool.name))) {
      return "tool-name-invalid";
    }

    return McpJsonSchemaValidator.check(tool.inputSchema).supported ? null : "schema-unsupported";
  }

  private static check(input: McpToolSelectionInput, tool: McpToolDescriptor, modelName: string, usedNames: ReadonlySet<string>): McpToolIssue | "skipped" | null
  {
    if (!McpToolPolicy.isEnabled(input, tool.name)) {
      return "skipped";
    }

    if (!McpToolName.isNamespaced(modelName)) {
      return McpToolCatalog.issue(input, tool.name, "tool-name-invalid", "tool name cannot be namespaced safely");
    }

    if (usedNames.has(modelName)) {
      return McpToolCatalog.issue(input, tool.name, "tool-name-collision", `model name '${modelName}' is already registered`);
    }

    const schema = McpJsonSchemaValidator.check(tool.inputSchema);

    if (!schema.supported) {
      return McpToolCatalog.issue(input, tool.name, "schema-unsupported", schema.problems[0]?.detail ?? "unsupported input schema");
    }

    return null;
  }

  private static issue(input: McpToolSelectionInput, toolName: string, code: McpToolIssue["code"], detail: string): McpToolIssue
  {
    return {
      code,
      serverId: input.serverId,
      serverDisplayName: input.displayName,
      toolName,
      detail,
    };
  }
}
