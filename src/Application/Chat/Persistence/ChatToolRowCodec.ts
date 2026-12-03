import { ToolReferencePreviewReader } from "@/Application/Agents/Tools/ToolReferencePreviewReader";

import { CHAT_TOOL_PREVIEW_LIMITS } from "../Config/ChatToolPreviewLimits";
import type { ChatAssistantMessage } from "../Interfaces/ChatAssistantMessage";
import type { ChatToolActivity } from "../Interfaces/ChatToolActivity";
import type { PersistedToolRow } from "../Interfaces/PersistedToolRow";
import type { ToolEventInput } from "../Interfaces/ToolEventInput";
import { ChatTextBounder } from "../Messages/ChatTextBounder";
import { ChatToolFileList } from "../Messages/ChatToolFileList";

export class ChatToolRowCodec
{
  static parse(rawArgs: string | null, rawResult: string | null): PersistedToolRow | null
  {
    if (rawArgs === null) {
      return null;
    }

    try {
      const row = JSON.parse(rawArgs) as PersistedToolRow;

      if (typeof row.toolCallId !== "string" || typeof row.toolName !== "string") {
        return null;
      }

      const input = ChatToolRowCodec.optionalText(row.input);
      const output = ChatToolRowCodec.optionalText(row.output);
      const fallbackDetail = typeof row.detail === "string" ? row.detail : null;
      const detail = rawResult ?? fallbackDetail;

      return {
        toolCallId: row.toolCallId.slice(0, 256),
        toolName: row.toolName.slice(0, 128),
        kind: row.kind === "mutation" ? "mutation" : "read",
        status: ChatToolRowCodec.status(row.status),
        ...(input === undefined ? {} : { input }),
        ...(output === undefined ? {} : { output }),
        summary: ChatToolRowCodec.summary(row.summary),
        detail: ChatTextBounder.clampToolDetail(detail),
        revision: ChatToolRowCodec.revision(row.revision),
        operationId: ChatToolRowCodec.operationId(row.operationId),
        durationMs: ChatToolRowCodec.durationMs(row.durationMs),
        affectedIds: ChatToolRowCodec.affectedIds(row.affectedIds),
        preview: ChatToolRowCodec.preview(row.preview),
        referencePreview: ToolReferencePreviewReader.parse(row.referencePreview),
        files: ChatToolFileList.parse(row.files),
      };
    } catch {
      return null;
    }
  }

  static toActivity(row: PersistedToolRow): ChatToolActivity
  {
    return {
      toolCallId: row.toolCallId,
      toolName: row.toolName,
      kind: row.kind,
      status: row.status,
      ...(row.input === undefined ? {} : { input: row.input }),
      ...(row.output === undefined ? {} : { output: row.output }),
      summary: row.summary,
      detail: row.detail,
      revision: row.revision,
      operationId: row.operationId,
      durationMs: row.durationMs,
      affectedIds: row.affectedIds ?? [],
      preview: row.preview ?? null,
      referencePreview: row.referencePreview ?? null,
      ...(row.files === undefined || row.files.length === 0 ? {} : { files: row.files }),
    };
  }

  static toEventInputs(message: ChatAssistantMessage): readonly ToolEventInput[]
  {
    return message.tools.map((activity) => {
      const row: PersistedToolRow = {
        toolCallId: activity.toolCallId,
        toolName: activity.toolName,
        kind: activity.kind,
        status: activity.status,
        input: ChatTextBounder.clampToolDetail(activity.input ?? null),
        output: ChatTextBounder.clampToolDetail(activity.output ?? null),
        summary: ChatTextBounder.compactToolSummary(activity.summary) ?? "",
        detail: null,
        revision: activity.revision,
        operationId: activity.operationId,
        durationMs: activity.durationMs,
        affectedIds: activity.affectedIds,
        preview: activity.preview ?? null,
        referencePreview: activity.referencePreview ?? null,
        ...(activity.files === undefined || activity.files.length === 0 ? {} : { files: activity.files }),
      };

      return {
        id: `${message.id}:${activity.toolCallId}`,
        toolName: activity.toolName,
        args: JSON.stringify(row),
        result: ChatTextBounder.clampToolDetail(activity.detail),
        createdAt: message.updatedAt,
      };
    });
  }

  private static optionalText(value: unknown): string | undefined
  {
    if (typeof value !== "string") {
      return undefined;
    }

    return ChatTextBounder.clampToolDetail(value) ?? undefined;
  }

  private static summary(value: unknown): string | null
  {
    if (typeof value !== "string") {
      return null;
    }

    return ChatTextBounder.compactToolSummary(value);
  }

  private static revision(value: unknown): number | null
  {
    if (typeof value !== "number" || !Number.isSafeInteger(value)) {
      return null;
    }

    return value;
  }

  private static operationId(value: unknown): string | null
  {
    if (typeof value !== "string") {
      return null;
    }

    return value.slice(0, 256);
  }

  private static durationMs(value: unknown): number | null
  {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return null;
    }

    return Math.max(0, value);
  }

  private static affectedIds(value: unknown): readonly string[]
  {
    if (!Array.isArray(value)) {
      return [];
    }

    return value.filter((id): id is string => typeof id === "string").slice(0, 12);
  }

  private static status(value: unknown): PersistedToolRow["status"]
  {
    switch (value) {
      case "requested":
      case "running":
      case "succeeded":
      case "failed":
      case "cancelled":
      case "conflict":
        return value;
      default:
        return "failed";
    }
  }

  private static preview(value: unknown): PersistedToolRow["preview"]
  {
    if (typeof value !== "object" || value === null) {
      return null;
    }

    const candidate = value as Record<string, unknown>;
    const dataBase64 = candidate["dataBase64"];
    const width = candidate["width"];
    const height = candidate["height"];
    const layerId = candidate["layerId"];
    const mediaType = candidate["mediaType"];
    const { maxBase64Chars, maxSide, maxLabelChars } = CHAT_TOOL_PREVIEW_LIMITS;

    if (
      (mediaType !== "image/png" && mediaType !== "image/jpeg")
      || typeof dataBase64 !== "string"
      || dataBase64.length === 0
      || dataBase64.length > maxBase64Chars
      || !/^[A-Za-z0-9+/=]+$/.test(dataBase64)
      || typeof width !== "number"
      || !Number.isInteger(width)
      || width <= 0
      || width > maxSide
      || typeof height !== "number"
      || !Number.isInteger(height)
      || height <= 0
      || height > maxSide
      || typeof layerId !== "string"
      || layerId.length === 0
    ) {
      return null;
    }

    return { mediaType, dataBase64, width, height, layerId: layerId.slice(0, maxLabelChars) };
  }
}
