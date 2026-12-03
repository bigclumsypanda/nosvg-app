import { describe, expect, it } from "vitest";

import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import { AssistantTurnRecord } from "@/Views/Models/Chat/Runtime/AssistantTurnRecord";

function tool(overrides: Partial<ChatToolActivity> & Pick<ChatToolActivity, "toolName" | "kind">): ChatToolActivity
{
  return {
    toolCallId: `call-${overrides.toolName}-${Math.random()}`,
    status: "succeeded",
    summary: null,
    detail: null,
    revision: null,
    operationId: null,
    durationMs: 1,
    affectedIds: [],
    ...overrides,
  };
}

function assistant(overrides: Partial<ChatAssistantMessage> = {}): ChatAssistantMessage
{
  return {
    id: "a-1",
    role: "assistant",
    text: "",
    reasoning: "",
    blocks: [],
    status: "complete",
    truncated: false,
    runId: null,
    documentId: "pack-1",
    chatId: "chat-1",
    profileId: null,
    modelId: null,
    tools: [],
    error: null,
    committedOperationIds: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("AssistantTurnRecord", () => {
  it("returns null for a clean text-only turn", () => {
    expect(AssistantTurnRecord.describe(assistant({ text: "Done." }))).toBeNull();
  });

  it("records committed changes, grouped reads, failures with their reason and a user stop", () => {
    const record = AssistantTurnRecord.describe(assistant({
      status: "cancelled",
      tools: [
        tool({ toolName: "get_layer", kind: "read" }),
        tool({ toolName: "get_layer", kind: "read" }),
        tool({ toolName: "create_layer", kind: "mutation", summary: "Added smoke (revision 3)" }),
        tool({ toolName: "replace_layer", kind: "mutation", status: "failed", summary: "never landed" }),
        tool({ toolName: "import_trace", kind: "mutation", status: "failed", detail: "frameId is required:\n pass one of f1, f2" }),
      ],
    }));

    expect(record).toBe([
      "<turn-record>",
      "NoSVG log of this turn (tool activity, not shown to the user as text):",
      "- Changed: Added smoke (revision 3)",
      "- Read: get_layer ×2",
      "- Failed: import_trace (frameId is required: pass one of f1, f2)",
      "- Failed: replace_layer",
      "- The user stopped this turn before it finished; changes already made stay in the document.",
      "</turn-record>",
    ].join("\n"));
  });

  it("explains a failed turn with a bounded single-line error", () => {
    const record = AssistantTurnRecord.describe(assistant({
      status: "error",
      error: { message: "provider\nunavailable", code: "network", requestHeaders: {}, retryable: true },
    }));

    expect(record).toContain("- This turn ended with an error: provider unavailable");
  });
});
