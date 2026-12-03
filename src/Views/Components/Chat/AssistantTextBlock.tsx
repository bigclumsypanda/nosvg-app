import { CHAT_TYPOGRAPHY } from "@/Views/Models/Chat/Config/ChatTypography";

import { MarkdownText } from "./MarkdownText";

export function AssistantTextBlock({ text }: { readonly text: string })
{
  return (
    <div className={`animate-in ${CHAT_TYPOGRAPHY.body} fade-in duration-300 motion-reduce:animate-none`} data-testid="chat-block-text">
      <MarkdownText text={text} />
    </div>
  );
}
