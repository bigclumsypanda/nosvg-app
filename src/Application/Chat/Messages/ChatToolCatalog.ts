import { CHAT_ATTACHMENT_READ_TOOL_SET, CHAT_ATTACHMENT_TOOL_NAMES, SVG_MUTATION_TOOL_NAMES } from "@/Application/Agents/Config/AgentToolNames";
import { PROJECT_FILE_TOOL_CONFIG } from "@/Application/Agents/Config/ProjectFileToolConfig";
import { VECTORIZATION_TOOL_CONFIG } from "@/Application/Agents/Vectorization/Config/VectorizationToolConfig";

import type { ChatToolKind } from "../Types/ChatToolKind";

export class ChatToolCatalog
{
  private static readonly MUTATION_TOOLS: ReadonlySet<string> = new Set([
    ...SVG_MUTATION_TOOL_NAMES,
    ...CHAT_ATTACHMENT_TOOL_NAMES.filter((name) => !CHAT_ATTACHMENT_READ_TOOL_SET.has(name)),
    PROJECT_FILE_TOOL_CONFIG.placeToolName,
    VECTORIZATION_TOOL_CONFIG.importToolName,
  ]);

  static kindFor(toolName: string): ChatToolKind
  {
    return ChatToolCatalog.MUTATION_TOOLS.has(toolName) ? "mutation" : "read";
  }
}
