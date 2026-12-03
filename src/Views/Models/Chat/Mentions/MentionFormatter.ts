import type { Unstable_DirectiveFormatter, Unstable_DirectiveSegment, Unstable_TriggerItem } from "@assistant-ui/react";

import { MentionDirectiveCodec } from "@/Application/Chat/Mentions/Models/MentionDirectiveCodec";

export class MentionFormatter implements Unstable_DirectiveFormatter
{
  serialize(item: Unstable_TriggerItem): string
  {
    return MentionDirectiveCodec.serialize({ type: item.type, label: item.label, id: item.id });
  }

  parse(text: string): readonly Unstable_DirectiveSegment[]
  {
    const segments: Unstable_DirectiveSegment[] = [];
    let cursor = 0;

    for (const match of MentionDirectiveCodec.matchAll(text)) {
      if (match.start > cursor) {
        segments.push({ kind: "text", text: text.slice(cursor, match.start) });
      }

      segments.push({ kind: "mention", type: match.type, label: match.label, id: match.id });
      cursor = match.start + match.length;
    }

    if (cursor < text.length) {
      segments.push({ kind: "text", text: text.slice(cursor) });
    }

    return segments;
  }
}
