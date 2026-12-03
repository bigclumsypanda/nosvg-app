import type { ChatModelRunResult, MessageStatus, ThreadAssistantMessagePart } from "@assistant-ui/react";

import type { AgentTurnReplay } from "@/Application/Agents/Interfaces/AgentTurnReplay";
import type { NoSvgAgentRunResult } from "@/Application/Agents/Interfaces/NoSvgAgentRunResult";
import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";
import type { ChatTokenUsage } from "@/Application/Chat/Interfaces/ChatTokenUsage";
import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import type { ProviderErrorDiagnostic } from "@/Application/Security/Interfaces/ProviderErrorDiagnostic";
import { DOCUMENT_CHAT_METADATA_KEY } from "../Config/DocumentChatMetadataConfig";
import { DOCUMENT_CHAT_TOOL_STATUS_BY_CATEGORY } from "../Config/DocumentChatToolStatusConfig";
import type { DocumentChatRunIdentity } from "../Interfaces/DocumentChatRunIdentity";
import { DocumentChatRunOutcome } from "./DocumentChatRunOutcome";
import { DocumentChatStreamTextBuffer } from "./DocumentChatStreamTextBuffer";
import { DocumentChatToolActivityTracker } from "./DocumentChatToolActivityTracker";
import { DocumentChatToolPartCodec } from "./DocumentChatToolPartCodec";

export class DocumentChatRunAccumulator
{
  private readonly identity: DocumentChatRunIdentity;
  private readonly parts: ThreadAssistantMessagePart[] = [];
  private readonly tools = new DocumentChatToolActivityTracker();
  private readonly committedOperationIds = new Set<string>();
  private readonly streamText = new DocumentChatStreamTextBuffer();
  private hasText = false;
  private status: MessageStatus = { type: "running" };
  private truncated = false;
  private error: ProviderErrorDiagnostic | null = null;
  private usage: ChatTokenUsage | null = null;
  private replay: AgentTurnReplay | null = null;

  constructor(identity: DocumentChatRunIdentity)
  {
    this.identity = identity;
  }

  apply(event: NoSvgAgentEvent): ChatModelRunResult
  {
    return this.applyAll([event]);
  }

  applyAll(events: readonly NoSvgAgentEvent[]): ChatModelRunResult
  {
    for (const event of events) {
      this.fold(event);
    }

    return this.result();
  }

  finish(result: NoSvgAgentRunResult): ChatModelRunResult
  {
    for (const operationId of result.committedOperationIds) {
      this.committedOperationIds.add(operationId);
    }

    this.truncated = result.truncated ?? this.truncated;
    this.status = DocumentChatRunOutcome.terminalStatus(result.outcome);

    if (!this.hasText && result.finalText.length > 0) {
      this.appendText(result.finalText);
    }

    return this.result();
  }

  fail(diagnostic: ProviderErrorDiagnostic): ChatModelRunResult
  {
    this.status = { type: "incomplete", reason: "error" };
    this.error = diagnostic;

    return this.result();
  }

  private fold(event: NoSvgAgentEvent): void
  {
    switch (event.type) {
      case "generation-started":
        this.status = { type: "running" };

        return;

      case "text-delta":
        this.appendText(event.delta);

        return;

      case "reasoning-delta":
        this.appendReasoning(event.delta);

        return;

      case "tool-call-delta":
        this.upsertTool(this.tools.delta(event.toolCallId, event.toolName, event.input ?? null));

        return;

      case "tool-requested":
        this.upsertTool(this.tools.start(event.toolCallId, event.toolName, event.input ?? null));

        return;

      case "tool-validation-failed":
        this.patchTool(event.toolCallId, (activity) => ({ ...activity, status: "failed", detail: event.reason }));

        return;

      case "tool-execution-started":
        this.patchTool(event.toolCallId, (activity) => ({ ...activity, status: "running" }));

        return;

      case "tool-result":
        this.patchTool(event.toolCallId, (activity) => ({
          ...activity,
          status: DOCUMENT_CHAT_TOOL_STATUS_BY_CATEGORY[event.category],
          summary: event.summary ?? activity.summary,
          output: event.output ?? activity.output,
          detail: event.message ?? activity.detail,
          durationMs: event.durationMs,
          preview: event.preview ?? activity.preview ?? null,
          referencePreview: event.referencePreview ?? activity.referencePreview ?? null,
          ...(event.files === undefined ? {} : { files: event.files }),
        }));

        return;

      case "document-revision-changed":
        this.recordCommit(event.toolName, event.operationId, event.revision, event.affectedIds ?? [], event.summary ?? null);

        return;

      case "generation-completed":
        this.status = DocumentChatRunOutcome.terminalStatus(event.outcome);
        this.truncated = event.truncated ?? false;
        this.usage = DocumentChatRunOutcome.tokenUsage(event.inputTokens, event.outputTokens);

        return;

      case "cancelled":
        this.status = { type: "incomplete", reason: "cancelled" };

        for (const operationId of event.committedOperationIds) {
          this.committedOperationIds.add(operationId);
        }

        return;

      case "turn-replay":
        this.replay = event.replay;

        return;

      case "provider-error":
        this.status = { type: "incomplete", reason: "error" };
        this.error = event.diagnostic;

        return;
    }
  }

  private result(): ChatModelRunResult
  {
    this.streamText.flush(this.parts);

    return {
      content: [...this.parts],
      status: this.status,
      metadata: {
        custom: {
          [DOCUMENT_CHAT_METADATA_KEY]: {
            assistant: {
              ...this.identity,
              runId: null,
              truncated: this.truncated,
              committedOperationIds: [...this.committedOperationIds],
              error: this.error,
              ...(this.replay === null ? {} : { replay: this.replay }),
            },
          },
          ...(this.usage === null ? {} : { usage: this.usage }),
        },
      },
    };
  }

  private appendText(delta: string): void
  {
    this.hasText = true;
    this.streamText.append(this.parts, "text", delta);
  }

  private appendReasoning(delta: string): void
  {
    this.streamText.append(this.parts, "reasoning", delta);
  }

  private pushTool(activity: ChatToolActivity): void
  {
    this.parts.push(DocumentChatToolPartCodec.toPart(activity, DocumentChatRunAccumulator.isSettled(activity)));
  }

  private upsertTool(activity: ChatToolActivity): void
  {
    if (this.parts.some((part) => part.type === "tool-call" && part.toolCallId === activity.toolCallId)) {
      this.replaceToolPart(activity);
    } else {
      this.pushTool(activity);
    }
  }

  private patchTool(toolCallId: string, patch: (activity: ChatToolActivity) => ChatToolActivity): void
  {
    const activity = this.tools.update(toolCallId, patch);

    if (activity !== undefined) {
      this.replaceToolPart(activity);
    }
  }

  private recordCommit(toolName: string, operationId: string, revision: number, affectedIds: readonly string[], summary: string | null): void
  {
    this.committedOperationIds.add(operationId);
    const commit = this.tools.commit(toolName, operationId, revision, affectedIds, summary);

    if (commit !== null) {
      this.replaceToolPart(commit.activity);
    }
  }

  private replaceToolPart(activity: ChatToolActivity): void
  {
    const index = this.parts.findIndex((part) => part.type === "tool-call" && part.toolCallId === activity.toolCallId);

    if (index !== -1) {
      this.parts[index] = DocumentChatToolPartCodec.toPart(activity, DocumentChatRunAccumulator.isSettled(activity));
    }
  }

  private static isSettled(activity: ChatToolActivity): boolean
  {
    return activity.status !== "requested" && activity.status !== "running";
  }
}
