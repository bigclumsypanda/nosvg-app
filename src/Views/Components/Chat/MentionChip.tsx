import { FileText, Frame, Image, Layers3, Paperclip } from "lucide-react";

import { ATTACHMENT_MENTION_TYPE } from "@/Application/Chat/Mentions/Config/AttachmentMentionConfig";
import { FILE_MENTION_TYPE } from "@/Application/Chat/Mentions/Config/FileMentionConfig";

import { Badge } from "@/Views/Components/Ui/badge";

export interface MentionChipProps
{
  readonly id: string;
  readonly type: string;
  readonly label: string;
}

export function MentionChip({ id, type, label }: MentionChipProps)
{
  const isLayer = type === "layer";
  const isReference = type === "reference";
  let Icon = Frame;

  if (isLayer) {
    Icon = Layers3;
  } else if (isReference) {
    Icon = Image;
  } else if (type === ATTACHMENT_MENTION_TYPE) {
    Icon = Paperclip;
  } else if (type === FILE_MENTION_TYPE) {
    Icon = FileText;
  }

  return (
    <Badge
      variant="secondary"
      title={label}
      data-testid="chat-mention-chip"
      data-mention-type={type}
      data-mention-id={id}
      className="mx-0.5 max-w-full align-middle"
    >
      <Icon aria-hidden="true" data-icon="inline-start" />
      <span className="max-w-80 truncate">{label}</span>
    </Badge>
  );
}
