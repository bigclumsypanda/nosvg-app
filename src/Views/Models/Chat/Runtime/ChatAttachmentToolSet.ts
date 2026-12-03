import type { ChatAttachmentEntry } from "@/Application/Agents/Interfaces/ChatAttachmentEntry";
import type { NoSvgBoundTool } from "@/Application/Agents/Interfaces/NoSvgBoundTool";
import { ChatAttachmentFrameRouting } from "@/Application/Agents/Models/ChatAttachmentFrameRouting";
import { ChatAttachmentToolFactory } from "@/Application/Agents/Tools/ChatAttachmentToolFactory";
import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import type { ChatMessage } from "@/Application/Chat/Types/ChatMessage";
import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import { BrowserPictureMagnifier } from "@/Views/Lib/Raster/BrowserPictureMagnifier";

import type { ChatAttachmentToolSetInput } from "../Interfaces/ChatAttachmentToolSetInput";

export class ChatAttachmentToolSet
{
  static create(input: ChatAttachmentToolSetInput): readonly NoSvgBoundTool[]
  {
    const { dependencies, request, runScope, scoped } = input;
    const loadSource = dependencies.loadChatAttachmentSource;

    if (loadSource === undefined) {
      return [];
    }

    const entries = ChatAttachmentToolSet.entries(request.history, request.attachments ?? [], runScope !== null);

    if (runScope !== null && entries.length === 0) {
      return [];
    }

    const routing = runScope === null || scoped === null ? ChatAttachmentFrameRouting.standalone(input.documentEngine, input.documentId) : ChatAttachmentFrameRouting.scoped(scoped, runScope);

    return ChatAttachmentToolFactory.create({
      attachments: () => entries,
      loadSource: (attachmentId) => loadSource(request.chatId, attachmentId),
      magnifier: new BrowserPictureMagnifier(),
      ingest: SvgIngestServiceFactory.create(dependencies.bridge),
      ...routing,
    });
  }

  private static entries(history: readonly ChatMessage[], current: readonly ChatAttachmentRef[], legacyOnly: boolean): readonly ChatAttachmentEntry[]
  {
    const earlier = history.flatMap((message) => message.role === "user" ? message.attachments.map((ref) => ({ ref, current: false })) : []);
    const all = [...earlier, ...current.map((ref) => ({ ref, current: true }))];

    return legacyOnly ? all.filter((entry) => entry.ref.fileId == null) : all;
  }
}
