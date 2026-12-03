import { CHAT_ATTACHMENT_TOOL_CONFIG } from "../Config/ChatAttachmentToolConfig";
import type { ChatAttachmentToolDependencies } from "../Interfaces/ChatAttachmentToolDependencies";
import type { ImageSourceResolution } from "../Types/ImageSourceResolution";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";
import { ChatAttachmentReadHandlers } from "./ChatAttachmentReadHandlers";
import { ImageSourcePlacer } from "./ImageSourcePlacer";

export class ChatAttachmentPlaceHandler
{
  static create(dependencies: ChatAttachmentToolDependencies): NoSvgToolHandler
  {
    return ImageSourcePlacer.create({
      toolName: CHAT_ATTACHMENT_TOOL_CONFIG.placeToolName,
      commitSummary: CHAT_ATTACHMENT_TOOL_CONFIG.commitSummary,
      ingest: dependencies.ingest,
      frame: dependencies.frame,
      ...(dependencies.noteFrameCommit === undefined ? {} : { noteFrameCommit: dependencies.noteFrameCommit }),
      resolve: (input) => ChatAttachmentPlaceHandler.resolve(dependencies, String(input["attachmentId"])),
    });
  }

  private static async resolve(dependencies: ChatAttachmentToolDependencies, attachmentId: string): Promise<ImageSourceResolution>
  {
    const entry = ChatAttachmentReadHandlers.find(dependencies, attachmentId);

    if (entry === null) {
      return { ok: false, error: `attachment '${attachmentId}' is not in this chat; call list_chat_attachments for the ids` };
    }

    if (entry.ref.documentText !== undefined && entry.ref.documentText !== null) {
      return { ok: false, error: `attachment '${attachmentId}' is a document; only pictures and SVG files can be placed` };
    }

    const source = await dependencies.loadSource(attachmentId);

    if (source === null) {
      return { ok: false, error: `attachment '${attachmentId}' has no placeable copy (it could not be re-encoded, or it is an animated GIF); ask the user to attach it as PNG, JPEG, WebP or SVG` };
    }

    return { ok: true, sourceKey: `attachment:${attachmentId}`, name: entry.ref.name, source };
  }
}
