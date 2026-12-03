import type { CallToolResult, Tool } from "@modelcontextprotocol/client";

import type { McpCallResult } from "@/Application/Mcp/Interfaces/McpCallResult";
import type { McpContentBlock } from "@/Application/Mcp/Interfaces/McpContentBlock";
import type { McpToolDescriptor } from "@/Application/Mcp/Interfaces/McpToolDescriptor";

export class McpToolResultMapper
{
  static toDescriptor(tool: Tool): McpToolDescriptor
  {
    return {
      name: tool.name,
      description: typeof tool.description === "string" ? tool.description : "",
      inputSchema: McpToolResultMapper.asRecord(tool.inputSchema) ?? { type: "object" },
      readOnly: typeof tool.annotations?.readOnlyHint === "boolean" ? tool.annotations.readOnlyHint : null,
    };
  }

  static toCallResult(result: CallToolResult): McpCallResult
  {
    const content = Array.isArray(result.content) ? result.content.map((block) => McpToolResultMapper.toBlock(block)) : [];

    return {
      isError: result.isError === true,
      content,
      structuredContent: McpToolResultMapper.asRecord(result.structuredContent ?? null),
    };
  }

  private static toBlock(block: unknown): McpContentBlock
  {
    const record = McpToolResultMapper.asRecord(block);

    if (record === null) {
      return { type: "summary", text: "[unsupported MCP content]" };
    }

    if (record["type"] === "text" && typeof record["text"] === "string") {
      return { type: "text", text: record["text"] };
    }

    if (record["type"] === "image" && typeof record["data"] === "string" && typeof record["mimeType"] === "string") {
      return { type: "image", mimeType: record["mimeType"], dataBase64: record["data"] };
    }

    if (record["type"] === "resource") {
      return McpToolResultMapper.toResource(McpToolResultMapper.asRecord(record["resource"]));
    }

    if (record["type"] === "resource_link" && typeof record["uri"] === "string") {
      const name = typeof record["name"] === "string" ? record["name"] : record["uri"];

      return { type: "summary", text: `[linked resource ${name}: ${record["uri"]} (not downloaded)]` };
    }

    const kind = typeof record["type"] === "string" ? record["type"] : "unknown";

    return { type: "summary", text: `[${kind} content is not supported]` };
  }

  private static toResource(resource: Record<string, unknown> | null): McpContentBlock
  {
    if (resource === null || typeof resource["uri"] !== "string") {
      return { type: "summary", text: "[resource content without a URI]" };
    }

    const text = typeof resource["text"] === "string" ? resource["text"] : null;
    const blobBase64 = typeof resource["blob"] === "string" ? resource["blob"] : null;

    if (text === null && blobBase64 === null) {
      return { type: "summary", text: `[resource ${resource["uri"]} without content]` };
    }

    return { type: "resource", uri: resource["uri"], mimeType: typeof resource["mimeType"] === "string" ? resource["mimeType"] : null, text, blobBase64 };
  }

  private static asRecord(value: unknown): Record<string, unknown> | null
  {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return null;
    }

    return value as Record<string, unknown>;
  }
}
