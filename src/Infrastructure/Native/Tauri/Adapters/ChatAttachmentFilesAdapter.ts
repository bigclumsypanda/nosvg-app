import { invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { ChatAttachmentFileData } from "@/Application/Ports/Interfaces/ChatAttachmentFileData";

import type { ChatAttachmentWireFile } from "../Interfaces/ChatAttachmentWireFile";
import { BinaryPayload } from "../Models/BinaryPayload";

export class ChatAttachmentFilesAdapter
{
  static create(): {
    readonly pickChatAttachments: () => Promise<readonly ChatAttachmentFileData[] | null>;
    readonly readDroppedChatAttachment: (path: string) => Promise<ChatAttachmentFileData>;
  }
  {
    return {
      async pickChatAttachments()
      {
        try {
          const picked = await invoke<readonly ChatAttachmentWireFile[] | null>("chat_attachment.pick");

          return picked?.map((file) => ChatAttachmentFilesAdapter.fromWire(file)) ?? null;
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async readDroppedChatAttachment(path)
      {
        try {
          const file = await invoke<ChatAttachmentWireFile>("chat_attachment.read_dropped", { request: { path } });

          return ChatAttachmentFilesAdapter.fromWire(file);
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },
    };
  }

  private static fromWire(file: ChatAttachmentWireFile): ChatAttachmentFileData
  {
    return { name: file.name, bytes: BinaryPayload.fromBase64(file.dataBase64) };
  }
}
