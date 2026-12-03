import type { ThreadMessage } from "@assistant-ui/react";

import type { PiImageAttachment } from "@/Application/Agents/Pi/Types/PiImageAttachment";
import { ChatAttachmentPromptNotes } from "../../Runtime/ChatAttachmentPromptNotes";
import { DOCUMENT_CHAT_METADATA_KEY } from "../Config/DocumentChatMetadataConfig";
import { IMAGE_DATA_URL } from "../Config/DocumentChatThreadInputConfig";
import type { DocumentChatAttachmentMetadata } from "../Interfaces/DocumentChatAttachmentMetadata";
import { DocumentChatMetadataReader } from "./DocumentChatMetadataReader";

export class DocumentChatThreadInput
{
  static userText(message: ThreadMessage): string
  {
    const text = message.content.filter((part) => part.type === "text").map((part) => part.text).join("").trim();
    const documents = message.role === "user" ? ChatAttachmentPromptNotes.documents(text, DocumentChatMetadataReader.userAttachments(message)) : [];
    const prompt = [text, ...documents].filter((part) => part.length > 0).join("\n\n");

    return prompt.length > 0 ? prompt : " ";
  }

  static userImages(message: ThreadMessage): readonly PiImageAttachment[]
  {
    if (message.role !== "user") {
      return [];
    }

    const attachments = DocumentChatMetadataReader.userAttachments(message);
    const images: PiImageAttachment[] = [];

    for (const attachment of attachments) {
      const match = attachment.modelDataUrl === null ? null : IMAGE_DATA_URL.exec(attachment.modelDataUrl);

      if (match?.[1] !== undefined && match[2] !== undefined) {
        images.push({ mediaType: match[1], dataBase64: match[2] });
      }
    }

    if (attachments.length > 0) {
      return images;
    }

    for (const part of message.content) {
      if (part.type !== "image") {
        continue;
      }

      const metadata = (part.providerMetadata?.[DOCUMENT_CHAT_METADATA_KEY] as DocumentChatAttachmentMetadata | undefined)?.attachment;
      const source = metadata?.modelDataUrl ?? part.image;
      const match = IMAGE_DATA_URL.exec(source);

      if (match?.[1] !== undefined && match[2] !== undefined) {
        images.push({ mediaType: match[1], dataBase64: match[2] });
      }
    }

    return images;
  }
}
