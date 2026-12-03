import { useAui, useAuiState } from "@assistant-ui/react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import { AttachmentMentionText } from "@/Views/Models/Chat/Mentions/AttachmentMentionText";

export function useAttachmentMentions(): void
{
  const aui = useAui();
  const { t } = useTranslation("editor");
  const attachments = useAuiState((state) => state.composer.attachments);
  const messages = useAuiState((state) => state.thread.messages);
  const text = useAuiState((state) => state.composer.text);
  const canSend = useAuiState((state) => state.composer.canSend);
  const labelsRef = useRef(new Map<string, string>());
  const shownRef = useRef(new Set<string>());
  const removingRef = useRef(new Set<string>());

  useEffect(() => {
    const labels = labelsRef.current;
    const original = aui.composer.getState().text;
    const present = new Set(attachments.map((attachment) => attachment.id));
    let nextText = original;

    for (const id of [...labels.keys()]) {
      if (!present.has(id)) {
        nextText = AttachmentMentionText.remove(nextText, id);
        labels.delete(id);
        shownRef.current.delete(id);
        removingRef.current.delete(id);
      }
    }

    for (const attachment of attachments) {
      if (labels.has(attachment.id) || attachment.status.type === "incomplete") {
        continue;
      }

      const kind = AttachmentMentionText.kindOf(attachment.type);
      const pending = [...labels.keys()].filter((id) => AttachmentMentionText.kindOf(attachments.find((entry) => entry.id === id)?.type ?? "") === kind).length;
      const label = t(`chat.attachmentMention.${kind}`, { index: AttachmentMentionText.countSent(messages, kind) + pending + 1 });

      labels.set(attachment.id, label);
      nextText = AttachmentMentionText.append(nextText, { id: attachment.id, label });
    }

    if (nextText !== original) {
      aui.composer.setText(nextText);
    }
  }, [attachments, aui, messages, t]);

  useEffect(() => {
    const composer = aui.composer.getState();
    const shown = shownRef.current;
    const removing = removingRef.current;
    const mentioned = AttachmentMentionText.mentionedIds(composer.text);

    for (const id of mentioned) {
      shown.add(id);
    }

    if (!composer.canSend) {
      return;
    }

    for (const attachment of composer.attachments) {
      const chipDeleted = shown.has(attachment.id) && !mentioned.has(attachment.id);

      if (!chipDeleted || removing.has(attachment.id)) {
        continue;
      }

      removing.add(attachment.id);
      void aui.composer.attachment({ id: attachment.id }).remove();
    }
  }, [aui, text, canSend]);
}
