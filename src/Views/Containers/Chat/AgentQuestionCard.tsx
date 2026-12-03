import { MessageCircleQuestion } from "lucide-react";
import { useTranslation } from "react-i18next";

import { AgentInquiryAnswerBar } from "@/Views/Components/Chat/AgentInquiryAnswerBar";
import { AgentInquiryFrame } from "@/Views/Components/Chat/AgentInquiryFrame";
import { Badge } from "@/Views/Components/Ui/badge";
import { Button } from "@/Views/Components/Ui/button";
import type { AgentQuestionCardProps } from "@/Views/Models/Chat/Interfaces/AgentQuestionCardProps";

export function AgentQuestionCard({ inquiry, onAnswer }: AgentQuestionCardProps)
{
  const { t } = useTranslation("editor");

  return (
    <AgentInquiryFrame icon={MessageCircleQuestion} testId="agent-question" title={inquiry.question}>
      <div className="flex min-w-0 flex-col gap-1.5">
        {inquiry.options.map((option, index) => {
          const recommended = inquiry.recommended === index;

          return (
            <Button
              key={`${index}-${option.label}`}
              className="h-auto w-full justify-start gap-2 py-2 text-left whitespace-normal"
              data-testid={`agent-question-option-${index + 1}`}
              type="button"
              variant={recommended ? "secondary" : "outline"}
              onClick={() => onAnswer({ kind: "option", index })}
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-medium">{option.label}</span>
                {option.description !== "" && <span className="text-xs font-normal text-muted-foreground">{option.description}</span>}
              </span>
              {recommended && <Badge className="shrink-0" variant="outline">{t("chat.inquiry.recommended")}</Badge>}
            </Button>
          );
        })}
      </div>
      <AgentInquiryAnswerBar testId="agent-question" onDelegate={() => onAnswer({ kind: "delegate" })} onSubmit={(text) => onAnswer({ kind: "text", text })} />
    </AgentInquiryFrame>
  );
}
