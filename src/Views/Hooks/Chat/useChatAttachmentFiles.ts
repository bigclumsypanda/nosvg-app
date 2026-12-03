import { useCallback, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";

import { CHAT_ATTACHMENT_MEDIA_TYPES } from "@/Application/Chat/Config/ChatAttachmentMediaTypes";
import type { FileDropInput } from "@/Application/Documents/Interfaces/FileDropInput";
import type { ChatAttachmentFileData } from "@/Application/Ports/Interfaces/ChatAttachmentFileData";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

import type { ChatAttachmentFilesController } from "./Interfaces/ChatAttachmentFilesController";

function nativeFile(file: ChatAttachmentFileData): File
{
  const extension = /\.[^.]+$/.exec(file.name)?.[0]?.toLowerCase() ?? "";

  return new File([file.bytes.slice().buffer], file.name, { type: CHAT_ATTACHMENT_MEDIA_TYPES[extension] ?? "" });
}

export function useChatAttachmentFiles(bridge: NativeBridge): ChatAttachmentFilesController
{
  const { t } = useTranslation();
  const { notify } = useNotifications();
  const dropRef = useRef<((files: readonly File[]) => Promise<void>) | null>(null);

  const pick = useMemo(() => {
    const pickNative = bridge.pickChatAttachments?.bind(bridge);

    if (pickNative === undefined) {
      return undefined;
    }

    return async (): Promise<readonly File[] | null> => {
      const selected = await pickNative();

      return selected?.map(nativeFile) ?? null;
    };
  }, [bridge]);

  const registerDrop = useCallback((add: ((files: readonly File[]) => Promise<void>) | null): void => {
    dropRef.current = add;
  }, []);

  const addFiles = useCallback(async (files: readonly File[]): Promise<void> => {
    const add = dropRef.current;

    if (add === null) {
      return;
    }

    try {
      await add(files);
    } catch {
      notify(t("editor:chat.attachmentInvalid"), { tone: "error" });
    }
  }, [notify, t]);

  const addDroppedFiles = useCallback(async (inputs: readonly FileDropInput[]): Promise<void> => {
    const read = bridge.readDroppedChatAttachment?.bind(bridge);

    if (read === undefined) {
      return;
    }

    const files: File[] = [];

    for (const input of inputs) {
      if (input.path === undefined) {
        continue;
      }

      try {
        const file = await read(input.path);
        files.push(nativeFile(file));
      } catch {
        notify(t("home:dropUnsupported", { names: input.name }), { tone: "error" });
      }
    }

    await addFiles(files);
  }, [addFiles, bridge, notify, t]);

  return { pick, registerDrop, addFiles, addDroppedFiles };
}
