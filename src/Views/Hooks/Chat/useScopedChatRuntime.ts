import { type AssistantRuntime, useAui, useLocalRuntime, useRemoteThreadListRuntime } from "@assistant-ui/react";
import { useCallback, useEffect, useMemo } from "react";

import type { ScopedChatRuntimeOptions } from "@/Views/Models/Chat/AssistantUi/Interfaces/ScopedChatRuntimeOptions";
import { ChatAttachmentRefusedError } from "@/Views/Models/Chat/AssistantUi/Runtime/ChatAttachmentRefusedError";
import { DocumentChatAttachmentAdapter } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatAttachmentAdapter";
import { createScopedChatModelAdapter } from "@/Views/Models/Chat/AssistantUi/Runtime/ScopedChatModelAdapter";
import { useScopedChatThreadListAdapter } from "./useScopedChatThreadListAdapter";

export function useScopedChatRuntime(options: ScopedChatRuntimeOptions): AssistantRuntime
{
  const { store, scope, defaultTitlePrefix, packName, runner, projectFiles } = options;
  const threadListAdapter = useScopedChatThreadListAdapter({ store, scope, defaultTitlePrefix, packName });
  const attachments = useMemo(() => new DocumentChatAttachmentAdapter(store.attachmentSources, projectFiles ?? null), [projectFiles, store]);

  // assistant-ui drops a send's promise: a refused attachment surfaces as an unhandled rejection.
  useEffect(() => {
    const quiet = (event: PromiseRejectionEvent): void => {
      if (event.reason instanceof ChatAttachmentRefusedError) {
        event.preventDefault();
      }
    };

    window.addEventListener("unhandledrejection", quiet);

    return () => window.removeEventListener("unhandledrejection", quiet);
  }, []);

  const runtimeHook = useCallback(function ScopedThreadRuntime(): AssistantRuntime {
    const aui = useAui();

    const chatModel = useMemo(() =>
      createScopedChatModelAdapter({
        scope,
        runner,
        resolveThreadId: async () => (await aui.threadListItem.initialize()).remoteId,
      }), [aui]);

    return useLocalRuntime(chatModel, { adapters: { attachments } });
  }, [attachments, runner, scope]);

  return useRemoteThreadListRuntime({ adapter: threadListAdapter, runtimeHook });
}
