import { Shapes } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { AgentInquiryAnswerBar } from "@/Views/Components/Chat/AgentInquiryAnswerBar";
import { AgentInquiryFrame } from "@/Views/Components/Chat/AgentInquiryFrame";
import { Badge } from "@/Views/Components/Ui/badge";
import { cn } from "@/Views/Lib/Cn/cn";
import type { AgentOptionsCardProps } from "@/Views/Models/Chat/Interfaces/AgentOptionsCardProps";

export function AgentOptionsCard({ inquiry, onAnswer }: AgentOptionsCardProps)
{
  const { t } = useTranslation("editor");
  const pictures = useMemo(() => inquiry.options.map((option) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(option.svg)}`), [inquiry.options]);

  return (
    <AgentInquiryFrame icon={Shapes} testId="agent-options" title={inquiry.question}>
      <div className="grid min-w-0 grid-cols-2 gap-2 @lg:grid-cols-4">
        {inquiry.options.map((option, index) => {
          const recommended = inquiry.recommended === index;

          return (
            <button
              key={`${index}-${option.label}`}
              className={cn(
                "group flex min-w-0 cursor-pointer flex-col gap-1.5 rounded-lg border bg-background p-2 text-left transition-colors outline-none hover:border-primary/60 hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring",
                recommended && "border-primary/50",
              )}
              data-testid={`agent-options-option-${index + 1}`}
              type="button"
              onClick={() => onAnswer({ kind: "option", index })}
            >
              <span className="nosvg-checkerboard flex aspect-square w-full items-center justify-center overflow-hidden rounded-md border">
                <img alt={option.label} className="size-full object-contain p-1.5" draggable={false} src={pictures[index]} />
              </span>
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{option.label}</span>
                {recommended && <Badge className="h-5 shrink-0 px-1.5 text-[10px]" variant="outline">{t("chat.inquiry.recommended")}</Badge>}
              </span>
              {option.description !== "" && <span className="line-clamp-2 text-xs text-muted-foreground">{option.description}</span>}
            </button>
          );
        })}
      </div>
      <AgentInquiryAnswerBar testId="agent-options" onDelegate={() => onAnswer({ kind: "delegate" })} onSubmit={(text) => onAnswer({ kind: "text", text })} />
    </AgentInquiryFrame>
  );
}
