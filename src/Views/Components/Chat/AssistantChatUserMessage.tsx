import { useAuiState } from "@assistant-ui/react";
import { FileText } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import { DocumentChatMetadataReader } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatMetadataReader";
import { CHAT_TYPOGRAPHY } from "@/Views/Models/Chat/Config/ChatTypography";

import { AttachmentRejectionTitle } from "./AttachmentRejectionTitle";
import { ImagePreviewButton } from "./ImagePreviewButton";
import { MentionChipText } from "./MentionChipText";

export function AssistantChatUserMessage({
  onOpenImage,
}: {
  readonly onOpenImage: (attachment: ChatAttachmentRef) => void;
})
{
  const { t } = useTranslation("editor");
  const message = useAuiState((state) => state.message);

  if (message.role !== "user") {
    return null;
  }

  const text = message.content.filter((part) => part.type === "text").map((part) => part.text).join("");
  const attachments = DocumentChatMetadataReader.userAttachments(message);

  return (
    <div
      className="mx-auto flex w-full max-w-4xl animate-in flex-col items-end gap-2 px-2 py-2.5 fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none"
      data-testid="chat-message-user"
    >
      {attachments.length > 0 && (
        <div className="flex max-w-[90%] flex-wrap justify-end gap-2" aria-label={t("chat.attachmentsLabel")}>
          {attachments.map((attachment) => {
            let preview: ReactNode = <ImagePreviewButton attachment={attachment} onOpen={onOpenImage} size="large" />;

            if (attachment.documentText) {
              preview = (
                <div className="flex h-28 w-40 items-center justify-center rounded-lg border bg-background">
                  <FileText aria-hidden="true" className="size-8 text-muted-foreground" />
                </div>
              );
            }

            return (
              <figure
                key={attachment.id}
                className="overflow-hidden rounded-xl border bg-muted/30 p-1.5 shadow-sm"
                title={AttachmentRejectionTitle.for(t, attachment.status, attachment.errorCode)}
              >
                {preview}
                <figcaption className="max-w-40 truncate px-1 pt-1 text-xs text-muted-foreground">{attachment.name}</figcaption>
              </figure>
            );
          })}
        </div>
      )}
      {text.length > 0 && (
        <div className={`max-w-[90%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary px-3.5 py-2 ${CHAT_TYPOGRAPHY.body} text-primary-foreground shadow-sm`}>
          <MentionChipText text={text} />
        </div>
      )}
    </div>
  );
}
