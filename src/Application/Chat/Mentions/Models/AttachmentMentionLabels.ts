import { ATTACHMENT_MENTION_TYPE } from "../Config/AttachmentMentionConfig";
import { MentionDirectiveCodec } from "./MentionDirectiveCodec";

export class AttachmentMentionLabels
{
  static of(text: string): ReadonlyMap<string, string>
  {
    const labels = new Map<string, string>();

    for (const directive of MentionDirectiveCodec.parseMany(text)) {
      if (directive.type === ATTACHMENT_MENTION_TYPE && !labels.has(directive.id)) {
        labels.set(directive.id, directive.label);
      }
    }

    return labels;
  }
}
