import type { AgentEvent } from "@earendil-works/pi-agent-core";
import type { AssistantMessage, ToolCall } from "@earendil-works/pi-ai";

import type { ChatToolFile } from "@/Application/Chat/Interfaces/ChatToolFile";
import { ChatToolFileList } from "@/Application/Chat/Messages/ChatToolFileList";

import { ToolIoSanitizer } from "../../Tools/ToolIoSanitizer";
import type { PiAgentRunEvent } from "../Interfaces/PiAgentRunEvent";
import { PiAgentErrorMapper } from "./PiAgentErrorMapper";
import type { PiRunTracker } from "./PiRunTracker";

export class PiAgentEventMapper
{
  static map(event: AgentEvent, tracker: PiRunTracker, aborted = false): readonly PiAgentRunEvent[]
  {
    switch (event.type) {
      case "agent_start":
        return [{ type: "started" }];

      case "message_update":
        return PiAgentEventMapper.mapStreaming(event, tracker);

      case "message_end":
        tracker.recordMessage(event.message);

        return [];

      case "turn_end":
        tracker.recordTurnEnd(event.message);

        return [];

      case "tool_execution_start": {
        const input = ToolIoSanitizer.compactToolPayload(event.args);

        return [{
          type: "tool-start",
          toolCallId: event.toolCallId,
          toolName: event.toolName,
          ...(input === undefined ? {} : { input }),
        }];
      }

      case "tool_execution_end":
        tracker.recordToolEnd();

        return [{
          type: "tool-end",
          toolCallId: event.toolCallId,
          toolName: event.toolName,
          isError: event.isError,
          ...PiAgentEventMapper.resultFields(event.result),
        }];

      case "agent_end":
        return [PiAgentEventMapper.terminal(tracker, aborted)];

      default:
        return [];
    }
  }

  private static resultFields(result: unknown): { readonly output?: string; readonly summary?: string; readonly mcpReadOnly?: boolean; readonly files?: readonly ChatToolFile[] }
  {
    const output = ToolIoSanitizer.compactToolPayload(PiAgentEventMapper.resultText(result));

    return {
      ...(output === undefined ? {} : { output }),
      ...PiAgentEventMapper.mcpDetails(result),
    };
  }

  private static mcpDetails(result: unknown): { readonly summary?: string; readonly mcpReadOnly?: boolean; readonly files?: readonly ChatToolFile[] }
  {
    const mcp = PiAgentEventMapper.mcpRecord(result);

    if (mcp === null) {
      return {};
    }

    const summary = mcp["summary"];
    const readOnly = mcp["readOnly"];
    const files = ChatToolFileList.parse(mcp["files"]);

    return {
      ...(typeof summary === "string" && summary.length > 0 ? { summary: summary.slice(0, 280) } : {}),
      ...(typeof readOnly === "boolean" ? { mcpReadOnly: readOnly } : {}),
      ...(files.length === 0 ? {} : { files }),
    };
  }

  private static mcpRecord(result: unknown): Record<string, unknown> | null
  {
    if (typeof result !== "object" || result === null) {
      return null;
    }

    const details = (result as { readonly details?: unknown }).details;

    if (typeof details !== "object" || details === null) {
      return null;
    }

    const mcp = (details as { readonly mcp?: unknown }).mcp;

    return typeof mcp === "object" && mcp !== null ? mcp as Record<string, unknown> : null;
  }

  private static resultText(result: unknown): string | undefined
  {
    if (typeof result !== "object" || result === null) {
      return undefined;
    }

    const content = (result as { readonly content?: unknown }).content;

    if (!Array.isArray(content)) {
      return undefined;
    }

    const text = content
      .filter((block): block is { readonly type: "text"; readonly text: string } =>
        typeof block === "object"
        && block !== null
        && (block as { readonly type?: unknown }).type === "text"
        && typeof (block as { readonly text?: unknown }).text === "string"
      )
      .map((block) => block.text)
      .join("\n");

    return text.length > 0 ? text : undefined;
  }

  private static mapStreaming(event: Extract<AgentEvent, { type: "message_update" }>, tracker: PiRunTracker): readonly PiAgentRunEvent[]
  {
    const update = event.assistantMessageEvent;

    if (update.type === "text_delta") {
      tracker.appendText(update.delta);

      return [{ type: "text-delta", delta: update.delta }];
    }

    if (update.type === "thinking_delta") {
      tracker.appendReasoning(update.delta);

      return [{ type: "reasoning-delta", delta: update.delta }];
    }

    if (update.type === "toolcall_start" || update.type === "toolcall_delta" || update.type === "toolcall_end") {
      const call = PiAgentEventMapper.toolCallAt(update.partial, update.contentIndex);

      if (call === null) {
        return [];
      }

      return [{
        type: "tool-call-delta",
        toolCallId: call.id,
        toolName: call.name,
        input: JSON.stringify(call.arguments ?? {}),
      }];
    }

    return [];
  }

  private static toolCallAt(message: AssistantMessage, contentIndex: number): ToolCall | null
  {
    const block = message.content[contentIndex];

    return block !== undefined && block.type === "toolCall" ? block : null;
  }

  private static terminal(tracker: PiRunTracker, aborted: boolean): PiAgentRunEvent
  {
    const stopReason = tracker.stopReason();
    const usage = tracker.usage();
    const contextTokens = tracker.contextTokens();
    const stopMessage = tracker.stopMessage();

    // A caller abort can surface as a provider error (auth resolution rejects); report it as cancelled.
    if (aborted || stopReason === "aborted") {
      return {
        type: "cancelled",
        text: tracker.text(),
        steps: tracker.steps,
        toolCalls: tracker.toolCalls,
      };
    }

    if (stopReason === "error") {
      const message = tracker.errorMessage() ?? "the provider request failed";
      const classification = PiAgentErrorMapper.classify(message);

      return {
        type: "error",
        category: classification.category,
        message,
        retryable: classification.retryable,
      };
    }

    return {
      type: "completed",
      outcome: tracker.outcome(),
      text: tracker.text(),
      steps: tracker.steps,
      toolCalls: tracker.toolCalls,
      truncated: tracker.truncated(),
      ...(usage === null || contextTokens === null ? {} : { inputTokens: contextTokens, outputTokens: usage.output }),
      ...(stopMessage === null ? {} : { stopMessage }),
    };
  }
}
