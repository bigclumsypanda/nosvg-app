import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";
import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import { MCP_SERVER_ACTIVITY_LIMIT } from "@/Application/McpServer/Config/McpServerConfig";
import type { McpServerCallContext } from "@/Application/McpServer/Interfaces/McpServerCallContext";

import { DOCUMENT_CHAT_TOOL_STATUS_BY_CATEGORY } from "../AssistantUi/Config/DocumentChatToolStatusConfig";
import { DocumentChatToolActivityTracker } from "../AssistantUi/Runtime/DocumentChatToolActivityTracker";
import type { McpServerActivityEntry } from "../Interfaces/McpServerActivityEntry";

export class McpServerActivityLog
{
  private entries: readonly McpServerActivityEntry[] = [];
  private readonly trackers = new Map<string, DocumentChatToolActivityTracker>();
  private readonly listeners = new Set<() => void>();
  private readonly now: () => number;

  constructor(now: () => number = Date.now)
  {
    this.now = now;
  }

  snapshot(): readonly McpServerActivityEntry[]
  {
    return this.entries;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  clear(): void
  {
    this.entries = [];
    this.trackers.clear();
    this.notify();
  }

  record(event: NoSvgAgentEvent, call: McpServerCallContext): void
  {
    const activity = this.apply(event, call);

    if (activity === undefined) {
      return;
    }

    this.upsert({ callId: call.callId, clientName: call.clientName, activity });
  }

  private apply(event: NoSvgAgentEvent, call: McpServerCallContext): ChatToolActivity | undefined
  {
    const tracker = this.trackerFor(call.callId);

    switch (event.type) {
      case "tool-requested":
        return tracker.start(event.toolCallId, event.toolName, event.input ?? null);

      case "tool-validation-failed":
        return tracker.update(event.toolCallId, (activity) => ({ ...activity, status: "failed", detail: event.reason }));

      case "tool-execution-started":
        return tracker.update(event.toolCallId, (activity) => ({ ...activity, status: "running" }));

      case "tool-result":
        return tracker.update(event.toolCallId, (activity) => ({
          ...activity,
          status: DOCUMENT_CHAT_TOOL_STATUS_BY_CATEGORY[event.category],
          summary: event.summary ?? activity.summary,
          output: event.output ?? activity.output,
          detail: event.message ?? activity.detail,
          durationMs: event.durationMs,
          preview: event.preview ?? activity.preview ?? null,
          referencePreview: event.referencePreview ?? activity.referencePreview ?? null,
        }));

      case "document-revision-changed":
        return tracker.commit(event.toolName, event.operationId, event.revision, event.affectedIds ?? [], event.summary ?? null)?.activity;

      default:
        return undefined;
    }
  }

  private trackerFor(callId: string): DocumentChatToolActivityTracker
  {
    const existing = this.trackers.get(callId);

    if (existing !== undefined) {
      return existing;
    }

    const tracker = new DocumentChatToolActivityTracker();
    this.trackers.set(callId, tracker);

    return tracker;
  }

  private upsert(update: Omit<McpServerActivityEntry, "receivedAt">): void
  {
    const index = this.entries.findIndex((entry) => entry.callId === update.callId);

    if (index !== -1) {
      this.entries = this.entries.map((entry, position) => position === index ? { ...entry, activity: update.activity } : entry);
      this.notify();

      return;
    }

    const next = [...this.entries, { ...update, receivedAt: this.now() }];
    const dropped = next.slice(0, Math.max(0, next.length - MCP_SERVER_ACTIVITY_LIMIT));

    for (const entry of dropped) {
      this.trackers.delete(entry.callId);
    }

    this.entries = next.slice(dropped.length);
    this.notify();
  }

  private notify(): void
  {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
