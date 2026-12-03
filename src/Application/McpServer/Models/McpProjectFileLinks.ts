import { MCP_ADD_PROJECT_FILE_TOOL_NAME, MCP_EXPORT_TO_PROJECT_TOOL_NAME, MCP_PROJECT_FILE_RESOURCES } from "../Config/McpServerConfig";
import type { McpResourceLink } from "../Interfaces/McpResourceLink";

export class McpProjectFileLinks
{
  static uri(id: string): string
  {
    return `${MCP_PROJECT_FILE_RESOURCES.uriPrefix}${encodeURIComponent(id)}`;
  }

  static idOf(uri: string): string | null
  {
    if (!uri.startsWith(MCP_PROJECT_FILE_RESOURCES.uriPrefix)) {
      return null;
    }

    const id = decodeURIComponent(uri.slice(MCP_PROJECT_FILE_RESOURCES.uriPrefix.length));

    return id.length > 0 && !id.includes("/") ? id : null;
  }

  static fromResult(toolName: string, data: unknown): readonly McpResourceLink[]
  {
    if (typeof data !== "object" || data === null) {
      return [];
    }

    const record = data as Readonly<Record<string, unknown>>;

    switch (toolName) {
      case "list_project_files":
        return Array.isArray(record["files"]) ? record["files"].flatMap((file) => McpProjectFileLinks.link(file)) : [];

      case "read_project_file":
        return McpProjectFileLinks.link(record);

      case MCP_ADD_PROJECT_FILE_TOOL_NAME:
      case MCP_EXPORT_TO_PROJECT_TOOL_NAME:
        return McpProjectFileLinks.link(record["file"]);

      default:
        return [];
    }
  }

  private static link(file: unknown): readonly McpResourceLink[]
  {
    if (typeof file !== "object" || file === null) {
      return [];
    }

    const { id, name, mediaType } = file as Readonly<Record<string, unknown>>;

    if (typeof id !== "string" || typeof name !== "string" || typeof mediaType !== "string") {
      return [];
    }

    return [{ type: "resource_link", uri: McpProjectFileLinks.uri(id), name, mimeType: mediaType }];
  }
}
