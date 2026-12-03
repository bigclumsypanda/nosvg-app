import type { ChatAttachmentToolDependencies } from "../Interfaces/ChatAttachmentToolDependencies";
import type { NoSvgBoundTool } from "../Interfaces/NoSvgBoundTool";
import { MagnifierArguments } from "../Models/MagnifierArguments";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import { ChatAttachmentPlaceHandler } from "./ChatAttachmentPlaceHandler";
import { ChatAttachmentReadHandlers } from "./ChatAttachmentReadHandlers";
import { ChatAttachmentToolDefinitions } from "./ChatAttachmentToolDefinitions";

export class ChatAttachmentToolFactory
{
  static create(dependencies: ChatAttachmentToolDependencies): readonly NoSvgBoundTool[]
  {
    const handlers: Readonly<Record<string, NoSvgToolHandler>> = {
      list_chat_attachments: () => Promise.resolve(ChatAttachmentReadHandlers.list(dependencies)),
      view_chat_attachment: (input) => ChatAttachmentReadHandlers.view(dependencies, String(input["attachmentId"]), MagnifierArguments.request(input)),
      place_chat_attachment: ChatAttachmentPlaceHandler.create(dependencies),
    };

    return ChatAttachmentToolDefinitions.create().map((definition) => ({
      ...definition,
      handle: handlers[definition.name] ?? (() => Promise.resolve({ ok: false as const, error: `no handler for '${definition.name}'` })),
    }));
  }
}
