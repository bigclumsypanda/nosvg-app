import { describe, expect, it } from "vitest";

import { ChatAssistantTimeline } from "@/Application/Chat/Messages/ChatAssistantTimeline";

describe("ChatAssistantTimeline", () => {
  it("reconstructs legacy reasoning -> tools -> text order", () => {
    const blocks = ChatAssistantTimeline.fromLegacy({
      reasoning: "why",
      tools: [
        {
          toolCallId: "t1",
          toolName: "get_document_summary",
          kind: "read",
          status: "succeeded",
          input: null,
          output: null,
          summary: null,
          detail: null,
          revision: null,
          operationId: null,
          durationMs: null,
          affectedIds: [],
        },
      ],
      text: "answer",
    });

    expect(blocks.map((block) => block.type)).toEqual(["reasoning", "tool", "text"]);
  });
});
