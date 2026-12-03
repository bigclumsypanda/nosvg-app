import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import { ASSISTANT_TURN_RECORD } from "../Config/AssistantTurnRecordConfig";

export class AssistantTurnRecord
{
  static describe(message: ChatAssistantMessage): string | null
  {
    const lines = [...AssistantTurnRecord.toolLines(message.tools), ...AssistantTurnRecord.endingLines(message)];

    if (lines.length === 0) {
      return null;
    }

    return [ASSISTANT_TURN_RECORD.open, ASSISTANT_TURN_RECORD.heading, ...lines.map((line) => `- ${line}`), ASSISTANT_TURN_RECORD.close].join("\n");
  }

  private static toolLines(tools: readonly ChatToolActivity[]): string[]
  {
    const lines: string[] = [];

    const changes = tools
      .filter((tool) => tool.kind === "mutation" && tool.status === "succeeded")
      .map((tool) => AssistantTurnRecord.clip(tool.summary ?? tool.toolName, ASSISTANT_TURN_RECORD.maxSummaryChars));

    const reads = AssistantTurnRecord.countByName(tools.filter((tool) => tool.kind === "read" && tool.status === "succeeded"));
    const failed = tools.filter((tool) => tool.status === "failed" || tool.status === "conflict");
    const explained = failed.filter((tool) => (tool.detail?.trim() ?? "").length > 0).slice(0, ASSISTANT_TURN_RECORD.maxExplainedFailures);
    const otherFailures = AssistantTurnRecord.countByName(failed.filter((tool) => !explained.includes(tool)));

    for (const change of changes.slice(0, ASSISTANT_TURN_RECORD.maxChanges)) {
      lines.push(`${ASSISTANT_TURN_RECORD.changed}: ${change}`);
    }

    if (changes.length > ASSISTANT_TURN_RECORD.maxChanges) {
      lines.push(`${ASSISTANT_TURN_RECORD.changed}: +${changes.length - ASSISTANT_TURN_RECORD.maxChanges} more`);
    }

    if (reads.length > 0) {
      lines.push(`${ASSISTANT_TURN_RECORD.read}: ${reads}`);
    }

    for (const tool of explained) {
      lines.push(`${ASSISTANT_TURN_RECORD.failed}: ${tool.toolName} (${AssistantTurnRecord.clip(tool.detail ?? "", ASSISTANT_TURN_RECORD.maxErrorChars)})`);
    }

    if (otherFailures.length > 0) {
      lines.push(`${ASSISTANT_TURN_RECORD.failed}: ${otherFailures}`);
    }

    return lines;
  }

  private static endingLines(message: ChatAssistantMessage): string[]
  {
    const lines: string[] = [];

    switch (message.status) {
      case "cancelled":
        lines.push(ASSISTANT_TURN_RECORD.cancelled);
        break;

      case "interrupted":
      case "streaming":
        lines.push(ASSISTANT_TURN_RECORD.interrupted);
        break;

      case "error":
        lines.push(AssistantTurnRecord.errorLine(message));
        break;

      case "complete":
        break;
    }

    if (message.truncated) {
      lines.push(ASSISTANT_TURN_RECORD.truncated);
    }

    return lines;
  }

  private static errorLine(message: ChatAssistantMessage): string
  {
    const detail = message.error?.message.trim() ?? "";

    if (detail.length === 0) {
      return `${ASSISTANT_TURN_RECORD.error}.`;
    }

    return `${ASSISTANT_TURN_RECORD.error}: ${AssistantTurnRecord.clip(detail, ASSISTANT_TURN_RECORD.maxErrorChars)}`;
  }

  private static countByName(tools: readonly ChatToolActivity[]): string
  {
    const counts = new Map<string, number>();

    for (const tool of tools) {
      counts.set(tool.toolName, (counts.get(tool.toolName) ?? 0) + 1);
    }

    return [...counts].map(([name, count]) => (count > 1 ? `${name} ×${count}` : name)).join(", ");
  }

  private static clip(text: string, limit: number): string
  {
    const singleLine = text.replace(/\s+/g, " ").trim();

    return singleLine.length > limit ? `${singleLine.slice(0, limit - 1)}…` : singleLine;
  }
}
