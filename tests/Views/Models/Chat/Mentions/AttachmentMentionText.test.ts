import { describe, expect, it } from "vitest";

import { MentionDirectiveCodec } from "@/Application/Chat/Mentions/Models/MentionDirectiveCodec";
import { AttachmentMentionText } from "@/Views/Models/Chat/Mentions/AttachmentMentionText";

describe("AttachmentMentionText", () => {
  it("appends a chip after the typed text, finds it and removes it with its attachment", () => {
    const withChip = AttachmentMentionText.append("put this on the screen", { id: "att-1", label: "Image #1" });

    expect(withChip).toBe("put this on the screen :attachment[Image #1]{name=att-1} ");
    expect(MentionDirectiveCodec.toPlainText(withChip)).toBe("put this on the screen [Image #1] ");
    expect([...AttachmentMentionText.mentionedIds(`${withChip}:layer[Door]{name=layer-1}`)]).toEqual(["att-1"]);
    expect(AttachmentMentionText.remove(withChip, "att-1")).toBe("put this on the screen ");
  });

  it("counts attachments of one kind already sent in the chat", () => {
    const messages = [
      { role: "user", attachments: [{ type: "image" }, { type: "document" }] },
      { role: "assistant" },
      { role: "user", attachments: [{ type: "image" }] },
    ];

    expect(AttachmentMentionText.countSent(messages, "image")).toBe(2);
    expect(AttachmentMentionText.countSent(messages, "document")).toBe(1);
  });
});
