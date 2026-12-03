import type { ChatToolReferencePreview } from "@/Application/Chat/Interfaces/ChatToolReferencePreview";

import { TOOL_REFERENCE_PREVIEW_MAX_ID_CHARS, TOOL_REFERENCE_PREVIEW_MAX_NAME_CHARS } from "../Config/ToolIoSafetyRules";

export class ToolReferencePreviewReader
{
  static fromToolData(toolName: string, data: unknown): ChatToolReferencePreview | undefined
  {
    if (toolName !== "get_reference" || typeof data !== "object" || data === null || "region" in data) {
      return undefined;
    }

    return ToolReferencePreviewReader.parse(data) ?? undefined;
  }

  static parse(value: unknown): ChatToolReferencePreview | null
  {
    if (typeof value !== "object" || value === null) {
      return null;
    }

    const record = value as Record<string, unknown>;
    const referenceId = record["referenceId"];
    const name = record["name"];

    if (typeof referenceId !== "string" || referenceId.length === 0 || typeof name !== "string") {
      return null;
    }

    return {
      referenceId: referenceId.slice(0, TOOL_REFERENCE_PREVIEW_MAX_ID_CHARS),
      name: name.slice(0, TOOL_REFERENCE_PREVIEW_MAX_NAME_CHARS),
    };
  }
}
