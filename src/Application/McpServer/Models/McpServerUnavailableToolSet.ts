import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";
import { FrameManagementToolRegistry } from "@/Application/Agents/Tools/FrameManagementToolRegistry";
import { NoSvgDocumentToolRegistry } from "@/Application/Agents/Tools/NoSvgDocumentToolRegistry";
import { SortingLayerToolDefinitions } from "@/Application/Agents/Tools/SortingLayerToolDefinitions";

import { MCP_SERVER_NO_PROJECT_MESSAGE } from "../Config/McpServerConfig";
import type { McpServerToolSet } from "../Interfaces/McpServerToolSet";
import { McpProjectContextTool } from "./McpProjectContextTool";

// MCP clients cache the tool list at connect time, so the full catalog is listed even with nothing open.
export class McpServerUnavailableToolSet
{
  static create(state: { readonly message?: string; readonly describe?: () => Promise<string>; readonly projectTools?: readonly NoSvgBoundTool[] } = {}): McpServerToolSet
  {
    const message = state.message ?? MCP_SERVER_NO_PROJECT_MESSAGE;
    const catalog = [...NoSvgDocumentToolRegistry.createDocumentTools(), ...FrameManagementToolRegistry.createFrameTools(), ...SortingLayerToolDefinitions.create()];

    const tools: NoSvgBoundTool[] = [
      McpProjectContextTool.bind(state.describe ?? (() => Promise.resolve(message))),
      ...(state.projectTools ?? []),
      ...catalog.map((tool) => McpServerUnavailableToolSet.refusing(tool, message)),
    ];

    return { tools, contextKey: "mcp:unavailable", isCurrent: () => true };
  }

  static refusing(tool: Omit<NoSvgBoundTool, "handle">, message: string): NoSvgBoundTool
  {
    return { ...tool, handle: () => Promise.resolve({ ok: false as const, error: message }) };
  }
}
