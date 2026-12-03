import type { ThreadUserMessage } from "@assistant-ui/react";
import { describe, expect, it } from "vitest";

import type { ChatUserMessage } from "@/Application/Chat/Interfaces/ChatUserMessage";
import { ChatAttachmentFactory } from "@/Application/Chat/Messages/ChatAttachmentFactory";
import { DocumentChatThreadInput } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatThreadInput";
import { DocumentChatTranscriptMapper } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatTranscriptMapper";
import { PiPromptBuilder } from "@/Views/Models/Chat/Runtime/PiPromptBuilder";

describe("document chat input", () => {
  it("sends the model derivative from a live image attachment", () => {
    const attachment = ChatAttachmentFactory.create({
      name: "sketch.png",
      mediaType: "image/png",
      thumbnailDataUrl: "data:image/jpeg;base64,dGh1bWI=",
      modelDataUrl: "data:image/jpeg;base64,bW9kZWw=",
    });

    const metadata: Record<string, string | number | null> = {
      id: attachment.id,
      name: attachment.name,
      mediaType: attachment.mediaType,
      sizeBytes: attachment.sizeBytes,
      width: attachment.width,
      height: attachment.height,
      thumbnailDataUrl: attachment.thumbnailDataUrl,
      modelDataUrl: attachment.modelDataUrl,
      documentText: attachment.documentText ?? null,
      status: attachment.status,
      errorCode: attachment.errorCode,
    };

    const message: ThreadUserMessage = {
      id: "live-user",
      role: "user",
      createdAt: new Date(0),
      content: [{ type: "text", text: "What is in this image?" }],
      attachments: [{
        id: attachment.id,
        type: "image",
        name: attachment.name,
        status: { type: "complete" },
        content: [{ type: "image", image: attachment.thumbnailDataUrl ?? "", providerMetadata: { nosvg: { attachment: metadata } } }],
      }],
      metadata: { custom: {} },
    };

    expect(DocumentChatThreadInput.userImages(message)).toEqual([{ mediaType: "image/jpeg", dataBase64: "bW9kZWw=" }]);
  });

  it("includes restored documents in the current prompt and replayed history", () => {
    const document = ChatAttachmentFactory.create({ name: "brief.md", mediaType: "text/markdown", documentText: "Use a blue hull." });

    const message: ChatUserMessage = {
      id: "user-1",
      role: "user",
      text: "Read this brief",
      attachments: [document],
      createdAt: new Date(0).toISOString(),
    };

    const restored = DocumentChatTranscriptMapper.toThreadMessage(message);

    expect(DocumentChatThreadInput.userText(restored)).toContain("[Attached document: brief.md]\nUse a blue hull.");
    const replayed = PiPromptBuilder.history([message])[0];

    expect(replayed?.role === "user" ? replayed.text : "").toContain("[Attached document: brief.md]\nUse a blue hull.");
  });
});
