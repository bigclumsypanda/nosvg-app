import { ThreadPrimitive, useAuiState, useThreadViewport } from "@assistant-ui/react";
import { ArrowDown } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import { AssistantChatAssistantMessage } from "@/Views/Components/Chat/AssistantChatAssistantMessage";
import { AssistantChatUserMessage } from "@/Views/Components/Chat/AssistantChatUserMessage";
import { useChatFollowLatest } from "@/Views/Hooks/Chat/useChatFollowLatest";
import { CHAT_TYPOGRAPHY } from "@/Views/Models/Chat/Config/ChatTypography";

export function AssistantChatTranscript({
  onOpenImage,
  onUndo,
  composer,
}: {
  readonly onOpenImage: (attachment: ChatAttachmentRef) => void;
  readonly onUndo: () => void;
  readonly composer: ReactNode;
})
{
  const { t } = useTranslation("editor");
  const isEmpty = useAuiState((state) => state.thread.isEmpty);
  const { viewportRef, contentRef } = useChatFollowLatest();

  return (
    <ThreadPrimitive.Root className={`flex min-h-0 flex-1 flex-col ${isEmpty ? "justify-center" : ""}`}>
      <ThreadPrimitive.Viewport
        ref={viewportRef}
        role="log"
        aria-label={t("chat.transcriptLabel")}
        aria-live="off"
        data-testid="chat-transcript"
        className={`nosvg-selectable ${isEmpty ? "relative shrink-0 overflow-visible px-3 pt-6" : "relative min-h-0 flex-1 overflow-y-auto px-3"}`}
      >
        <ThreadPrimitive.Empty>
          <div className="mx-auto w-full max-w-4xl space-y-1.5 px-2 text-center">
            <h4 className={`${CHAT_TYPOGRAPHY.emptyTitle} font-semibold tracking-tight`}>{t("chat.emptyTitle")}</h4>
            <p className={`${CHAT_TYPOGRAPHY.emptyDescription} text-muted-foreground`}>{t("chat.emptyTranscript")}</p>
          </div>
        </ThreadPrimitive.Empty>
        <div ref={contentRef}>
          <ThreadPrimitive.Messages>
            {() => <AssistantChatMessageRouter onOpenImage={onOpenImage} onUndo={onUndo} />}
          </ThreadPrimitive.Messages>
        </div>
        <ThreadScrollToBottomButton isEmpty={isEmpty} />
      </ThreadPrimitive.Viewport>
      <div className={isEmpty ? "mx-auto mt-5 w-full max-w-4xl px-3" : "z-10 shrink-0 bg-background/95 px-3 pb-3 pt-5 backdrop-blur supports-[backdrop-filter]:bg-background/80"}>
        {composer}
      </div>
    </ThreadPrimitive.Root>
  );
}

function ThreadScrollToBottomButton({ isEmpty }: { readonly isEmpty: boolean })
{
  const { t } = useTranslation("editor");
  const isAtBottom = useThreadViewport((state) => state.isAtBottom);

  if (isEmpty || isAtBottom) {
    return null;
  }

  return (
    <ThreadPrimitive.ScrollToBottom
      aria-label={t("chat.jumpToLatest")}
      className="sticky bottom-3 left-1/2 z-20 -translate-x-1/2 cursor-pointer rounded-full border bg-background p-2 text-xs shadow-md transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ArrowDown aria-hidden="true" className="size-3.5" />
    </ThreadPrimitive.ScrollToBottom>
  );
}

function AssistantChatMessageRouter({
  onOpenImage,
  onUndo,
}: {
  readonly onOpenImage: (attachment: ChatAttachmentRef) => void;
  readonly onUndo: () => void;
})
{
  const role = useAuiState((state) => state.message.role);

  if (role === "user") {
    return <AssistantChatUserMessage onOpenImage={onOpenImage} />;
  }

  if (role === "assistant") {
    return <AssistantChatAssistantMessage onUndo={onUndo} />;
  }

  return null;
}
