import {
  MessagePrimitive,
  type ReasoningMessagePartComponent,
  type TextMessagePartComponent,
  type ToolCallMessagePartComponent,
  type ToolCallMessagePartProps,
  useAui,
  useAuiState,
} from "@assistant-ui/react";
import { Loader2, RotateCcw, TriangleAlert } from "lucide-react";
import { useCallback, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";

import { Alert, AlertDescription, AlertTitle } from "@/Views/Components/Ui/alert";
import { DocumentChatMetadataReader } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatMetadataReader";
import { DocumentChatTranscriptMapper } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatTranscriptMapper";
import { ProviderErrorExplanation } from "@/Views/Models/Chat/ProviderErrorExplanation";
import { AssistantChatToolPart } from "./AssistantChatToolPart";
import { AssistantTextBlock } from "./AssistantTextBlock";
import { ReasoningBlock } from "./ReasoningBlock";

// Keep part renderers stable: assistant-ui remounts a part on identity change, losing reasoning open/scroll state.
const AssistantTextPart: TextMessagePartComponent = ({ text }) => <AssistantTextBlock text={text} />;
const AssistantReasoningPart: ReasoningMessagePartComponent = ({ text, status }) => <ReasoningBlock text={text} streaming={status.type === "running"} />;

export function AssistantChatAssistantMessage({ onUndo }: { readonly onUndo: () => void })
{
  const { t } = useTranslation("editor");
  const aui = useAui();
  const message = useAuiState((state) => state.message);
  const onUndoRef = useRef(onUndo);
  onUndoRef.current = onUndo;
  const undo = useCallback((): void => onUndoRef.current(), []);
  const toolPart = useMemo<ToolCallMessagePartComponent>(() => (props: ToolCallMessagePartProps) => <AssistantChatToolPart {...props} onUndo={undo} />, [undo]);

  const components = useMemo(() => ({
    Text: AssistantTextPart,
    Reasoning: AssistantReasoningPart,
    tools: {
      Fallback: toolPart,
    },
  }), [toolPart]);

  if (message.role !== "assistant") {
    return null;
  }

  const metadata = DocumentChatMetadataReader.assistantMetadata(message);
  const status = DocumentChatTranscriptMapper.statusFromUi(message.status);
  const hasCommittedMutations = (metadata?.committedOperationIds.length ?? 0) > 0;
  const canRegenerate = !hasCommittedMutations && (status === "error" || status === "cancelled" || status === "interrupted");
  const error = metadata?.error ?? null;

  return (
    <div
      className="mx-auto flex w-full max-w-4xl animate-in flex-col gap-1.5 px-2 py-2.5 fade-in slide-in-from-bottom-1 duration-300 motion-reduce:animate-none"
      data-testid="chat-message-assistant"
      data-status={status}
    >
      <MessagePrimitive.Parts components={components} />
      {status === "streaming" && message.parts.length === 0 && (
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
          <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
          {t("chat.streaming")}
        </div>
      )}
      {status === "cancelled" && <p className="text-xs text-muted-foreground" role="status">{t("chat.stoppedNote")}</p>}
      {status === "interrupted" && (
        <p className="flex items-center gap-1 text-xs text-muted-foreground" role="status">
          <TriangleAlert aria-hidden="true" className="size-3.5" />
          {t("chat.interruptedNote")}
        </p>
      )}
      {status === "error" && error !== null && (
        <Alert variant="destructive" className="px-2.5 py-1.5 text-xs">
          <AlertTitle>{t(ProviderErrorExplanation.keyFor(error), { defaultValue: t("chat.errors.unknown") })}</AlertTitle>
          <AlertDescription>
            {error.message.length > 0 && <p className="break-words">{error.message}</p>}
            {error.retryable && <p>{t("chat.retryHint")}</p>}
          </AlertDescription>
        </Alert>
      )}
      {canRegenerate && (
        <div>
          <button
            type="button"
            onClick={() => aui.message.reload()}
            className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            {t("chat.retry")}
          </button>
        </div>
      )}
    </div>
  );
}
