import type { ToolCallMessagePart } from "@assistant-ui/react";

import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import { ChatToolCatalog } from "@/Application/Chat/Messages/ChatToolCatalog";
import type { ChatToolStatus } from "@/Application/Chat/Types/ChatToolStatus";
import type { DocumentChatArtifact } from "../Interfaces/DocumentChatArtifact";

export class DocumentChatToolPartCodec
{
  static toPart(activity: ChatToolActivity, includeResult: boolean): ToolCallMessagePart
  {
    const artifact: DocumentChatArtifact = { tool: activity };

    return {
      type: "tool-call",
      toolCallId: activity.toolCallId,
      toolName: activity.toolName,
      args: DocumentChatToolPartCodec.parseArgs(activity.input) as ToolCallMessagePart["args"],
      argsText: activity.input ?? "",
      ...(includeResult ? { result: activity.output ?? activity.summary ?? activity.detail ?? null } : {}),
      isError: activity.status === "failed" || activity.status === "conflict",
      artifact,
    };
  }

  static toActivity(part: ToolCallMessagePart): ChatToolActivity
  {
    const artifact = part.artifact as DocumentChatArtifact | undefined;

    if (artifact?.tool !== undefined) {
      return artifact.tool;
    }

    const isFailed = part.isError === true;
    const hasResult = part.result !== undefined;

    let status: ChatToolStatus = "succeeded";

    if (isFailed) {
      status = "failed";
    } else if (!hasResult) {
      status = "requested";
    }

    return {
      toolCallId: part.toolCallId,
      toolName: part.toolName,
      kind: ChatToolCatalog.kindFor(part.toolName),
      status,
      input: part.argsText.length > 0 ? part.argsText : null,
      output: null,
      summary: null,
      detail: null,
      revision: null,
      operationId: null,
      durationMs: null,
      affectedIds: [],
    };
  }

  static parseArgs(input: string | null | undefined): Record<string, unknown>
  {
    if (input === null || input === undefined || input.length === 0) {
      return {};
    }

    try {
      const parsed: unknown = JSON.parse(input);

      return typeof parsed === "object" && parsed !== null ? { ...parsed as Record<string, unknown> } : {};
    } catch {
      return {};
    }
  }
}
