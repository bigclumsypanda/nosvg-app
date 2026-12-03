import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import { ChatToolCatalog } from "@/Application/Chat/Messages/ChatToolCatalog";
import type { DocumentChatToolCommit } from "../Interfaces/DocumentChatToolCommit";

export class DocumentChatToolActivityTracker
{
  private readonly activities = new Map<string, ChatToolActivity>();

  start(toolCallId: string, toolName: string, input: string | null): ChatToolActivity
  {
    const activity: ChatToolActivity = {
      toolCallId,
      toolName,
      kind: ChatToolCatalog.kindFor(toolName),
      status: "requested",
      input,
      output: null,
      summary: null,
      detail: null,
      revision: null,
      operationId: null,
      durationMs: null,
      affectedIds: [],
    };

    this.activities.set(toolCallId, activity);

    return activity;
  }

  update(toolCallId: string, patch: (activity: ChatToolActivity) => ChatToolActivity): ChatToolActivity | undefined
  {
    const current = this.activities.get(toolCallId);

    if (current === undefined) {
      return undefined;
    }

    const next = patch(current);
    this.activities.set(toolCallId, next);

    return next;
  }

  delta(toolCallId: string, toolName: string, input: string | null): ChatToolActivity
  {
    const current = this.activities.get(toolCallId);

    if (current === undefined) {
      return this.start(toolCallId, toolName, input);
    }

    const next: ChatToolActivity = {
      ...current,
      toolName: toolName.length > 0 ? toolName : current.toolName,
      input: input ?? current.input ?? null,
    };

    this.activities.set(toolCallId, next);

    return next;
  }

  commit(toolName: string, operationId: string, revision: number, affectedIds: readonly string[], summary: string | null): DocumentChatToolCommit | null
  {
    const owner = this.committer(toolName);

    if (owner === undefined) {
      return null;
    }

    const [toolCallId, activity] = owner;
    const objectSummary = summary ?? (affectedIds.length > 0 ? affectedIds.join(", ") : activity.summary);

    const next: ChatToolActivity = {
      ...activity,
      operationId,
      revision,
      affectedIds,
      summary: objectSummary,
    };

    this.activities.set(toolCallId, next);

    return { toolCallId, activity: next };
  }

  private committer(toolName: string): [string, ChatToolActivity] | undefined
  {
    const candidates = [...this.activities].filter(([, activity]) => activity.toolName === toolName && activity.kind === "mutation");
    const running = candidates.find(([, activity]) => activity.status === "requested" || activity.status === "running");

    if (running !== undefined) {
      return running;
    }

    return candidates.reverse().find(([, activity]) => activity.status === "succeeded" && activity.operationId === null);
  }
}
