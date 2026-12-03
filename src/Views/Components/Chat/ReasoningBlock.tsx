import { Brain, ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";

import { CollapsibleTrigger } from "@/Views/Components/Ui/collapsible";
import { ReasoningContent, ReasoningRoot, ReasoningText } from "@/Views/Components/Vendor/AssistantUi/reasoning.aui";
import { MarkdownText } from "./MarkdownText";

export function ReasoningBlock({
  text,
  streaming,
}: {
  readonly text: string;
  readonly streaming: boolean;
})
{
  const { t } = useTranslation("editor");

  return (
    <ReasoningRoot
      streaming={streaming}
      variant="ghost"
      className="mb-0"
      data-testid="chat-message-reasoning"
    >
      <CollapsibleTrigger className="group flex items-center gap-1.5 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground">
        <Brain aria-hidden="true" className="size-3.5" />
        <span>{t("chat.reasoningTitle")}</span>
        {streaming && <span className="shimmer motion-reduce:animate-none">{t("chat.reasoningStreaming")}</span>}
        <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 -rotate-90 transition-transform duration-200 group-data-[state=open]:rotate-0 motion-reduce:transition-none" />
      </CollapsibleTrigger>
      <ReasoningContent aria-busy={streaming}>
        <ReasoningText className="ps-5 text-xs">
          <MarkdownText text={text} />
        </ReasoningText>
      </ReasoningContent>
    </ReasoningRoot>
  );
}
