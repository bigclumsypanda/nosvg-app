import { MentionDirectiveCodec } from "@/Application/Chat/Mentions/Models/MentionDirectiveCodec";

import type { MentionTextPart } from "./Types/MentionTextPart";

export class MentionTextSplitter
{
  static split(text: string): readonly MentionTextPart[]
  {
    const parts: MentionTextPart[] = [];
    let cursor = 0;

    for (const match of MentionDirectiveCodec.matchAll(text)) {
      if (match.start > cursor) {
        parts.push({ kind: "text", text: text.slice(cursor, match.start) });
      }

      parts.push({ kind: "chip", type: match.type, label: match.label, id: match.id });
      cursor = match.start + match.length;
    }

    if (cursor < text.length) {
      parts.push({ kind: "text", text: text.slice(cursor) });
    }

    return parts.length === 0 ? [{ kind: "text", text }] : parts;
  }
}
