import type { ThreadMessageLike } from "@assistant-ui/react";

export type DocumentChatThreadContent = Exclude<ThreadMessageLike["content"], string>;

export type DocumentChatThreadContentPart = DocumentChatThreadContent[number];
