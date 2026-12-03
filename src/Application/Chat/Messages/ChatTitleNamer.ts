import type { ScopedChatSession } from "../Interfaces/ScopedChatSession";
import { MentionDirectiveCodec } from "../Mentions/Models/MentionDirectiveCodec";

export class ChatTitleNamer
{
  static defaultTitle(firstRequest: string | null, sequence: number, fallbackPrefix = "Chat"): string
  {
    const plain = MentionDirectiveCodec.toPlainText(firstRequest ?? "");
    const cleaned = plain.replace(/\s+/g, " ").trim();

    if (cleaned.length > 0) {
      return cleaned.length > 48 ? `${cleaned.slice(0, 47)}…` : cleaned;
    }

    return `${fallbackPrefix} ${sequence}`;
  }

  static nextTitle(session: Pick<ScopedChatSession, "title" | "renamed">, firstRequest: string, fallbackPrefix = "Chat"): string | null
  {
    if (session.renamed) {
      return null;
    }

    const next = ChatTitleNamer.defaultTitle(firstRequest, 1, fallbackPrefix);

    return next === session.title ? null : next;
  }
}
