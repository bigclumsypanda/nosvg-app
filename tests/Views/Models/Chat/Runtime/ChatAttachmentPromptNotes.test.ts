import { describe, expect, it } from "vitest";

import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import { ChatAttachmentPromptNotes } from "@/Views/Models/Chat/Runtime/ChatAttachmentPromptNotes";

function attachment(id: string, overrides: Partial<ChatAttachmentRef> = {}): ChatAttachmentRef
{
  return { id, name: `${id}.png`, mediaType: "image/png", sizeBytes: 1, width: 640, height: 480, thumbnailDataUrl: null, modelDataUrl: null, status: "ready", errorCode: null, ...overrides };
}

describe("ChatAttachmentPromptNotes", () => {
  it("keeps the chips as [Image #n] and ties each label to its file and attachment id", () => {
    const text = "Put :attachment[Image #2]{name=b} on the TV and :attachment[Image #1]{name=a} on the wall";
    const composed = ChatAttachmentPromptNotes.compose(text, [attachment("a"), attachment("b")]);

    expect(composed).toBe([
      "Put [Image #2] on the TV and [Image #1] on the wall",
      "[Image #1] = a.png (image, attachment id a, 640×480)",
      "[Image #2] = b.png (image, attachment id b, 640×480)",
    ].join("\n"));
  });

  it("puts documents under their label", () => {
    const brief = attachment("doc", { name: "brief.md", mediaType: "text/markdown", documentText: "Blue hull." });

    expect(ChatAttachmentPromptNotes.documents(":attachment[Document #1]{name=doc} use this", [brief])).toEqual(["[Document #1: brief.md]\nBlue hull."]);
  });
});
