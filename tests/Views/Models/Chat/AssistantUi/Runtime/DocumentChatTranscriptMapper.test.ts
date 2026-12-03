import { describe, expect, it } from "vitest";

import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import type { ChatUserMessage } from "@/Application/Chat/Interfaces/ChatUserMessage";
import { DocumentChatTranscriptMapper } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatTranscriptMapper";

const CONTEXT = { documentId: "doc-1", chatId: "chat-1", profileId: "p1", modelId: "m1" };

const READ_TOOL: ChatToolActivity = {
  toolCallId: "call-1",
  toolName: "read_document_tree",
  kind: "read",
  status: "succeeded",
  input: '{"depth":2}',
  output: "tree",
  summary: "read the tree",
  detail: null,
  revision: null,
  operationId: null,
  durationMs: 12,
  affectedIds: [],
};

const MUTATION_TOOL: ChatToolActivity = {
  ...READ_TOOL,
  toolCallId: "call-2",
  toolName: "set_layer_color",
  kind: "mutation",
  summary: "recolored the badge",
  revision: 7,
  operationId: "op-1",
  affectedIds: ["layer-a"],
};

function assistant(): ChatAssistantMessage
{
  return {
    id: "assistant-1",
    role: "assistant",
    text: "done",
    reasoning: "thinking",
    blocks: [
      { type: "reasoning", id: "b1", text: "thinking" },
      { type: "tool", id: "b2", toolCallId: "call-1" },
      { type: "tool", id: "b3", toolCallId: "call-2" },
      { type: "text", id: "b4", text: "done" },
    ],
    status: "complete",
    truncated: false,
    runId: "run-1",
    documentId: "doc-1",
    chatId: "chat-1",
    profileId: "p1",
    modelId: "m1",
    tools: [READ_TOOL, MUTATION_TOOL],
    error: null,
    committedOperationIds: ["op-1"],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:01.000Z",
  };
}

function user(): ChatUserMessage
{
  return {
    id: "user-1",
    role: "user",
    text: "recolor",
    attachments: [{
      id: "att-1",
      name: "shot.png",
      mediaType: "image/png",
      sizeBytes: 10,
      width: 4,
      height: 4,
      thumbnailDataUrl: "data:image/png;base64,AAAA",
      modelDataUrl: "data:image/png;base64,BBBB",
      status: "ready",
      errorCode: null,
    }],
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("DocumentChatTranscriptMapper", () => {
  it("round-trips a user message with attachments and text", () => {
    const thread = DocumentChatTranscriptMapper.toThreadMessage(user());

    expect(thread.role).toBe("user");
    const back = DocumentChatTranscriptMapper.toPersistedUser(thread as Extract<typeof thread, { role: "user" }>);

    expect(back.text).toBe("recolor");
    expect(back.attachments).toHaveLength(1);
    expect(back.attachments[0]?.name).toBe("shot.png");
  });

  it("keeps assistant part order, tool activity and committed operations", () => {
    const thread = DocumentChatTranscriptMapper.toThreadMessage(assistant());

    expect(thread.role).toBe("assistant");
    const back = DocumentChatTranscriptMapper.toPersistedAssistant(thread as Extract<typeof thread, { role: "assistant" }>, CONTEXT);

    expect(back.text).toBe("done");
    expect(back.reasoning).toBe("thinking");
    expect(back.blocks.map((block) => block.type)).toEqual(["reasoning", "tool", "tool", "text"]);
    expect(back.tools.map((tool) => tool.toolName)).toEqual(["read_document_tree", "set_layer_color"]);
    expect(back.tools[1]?.operationId).toBe("op-1");
    expect(back.tools[1]?.affectedIds).toEqual(["layer-a"]);
    expect(back.committedOperationIds).toEqual(["op-1"]);
    expect(back.status).toBe("complete");
  });

  it("maps cancelled and error statuses to assistant-ui terminal states", () => {
    const cancelled = DocumentChatTranscriptMapper.toThreadMessage({ ...assistant(), status: "cancelled" });

    expect(cancelled.status).toMatchObject({ type: "incomplete", reason: "cancelled" });
  });
});
