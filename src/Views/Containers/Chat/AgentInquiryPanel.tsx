import type { AgentInquiryAnswer } from "@/Application/Agents/Types/AgentInquiryAnswer";
import { useAgentInquiries } from "@/Views/Hooks/Chat/useAgentInquiries";
import type { AgentInquiryPanelProps } from "@/Views/Models/Chat/Interfaces/AgentInquiryPanelProps";

import { AgentOptionsCard } from "./AgentOptionsCard";
import { AgentQuestionCard } from "./AgentQuestionCard";

export function AgentInquiryPanel({ inquiries }: AgentInquiryPanelProps)
{
  const open = useAgentInquiries(inquiries);

  if (open.length === 0) {
    return null;
  }

  const answer = (id: string, value: AgentInquiryAnswer): void => {
    inquiries.answer(id, value);
  };

  return (
    <div className="mx-auto mb-2 flex w-full max-w-4xl min-w-0 flex-col gap-2" data-testid="agent-inquiry-panel">
      {open.map((inquiry) => {
        if (inquiry.kind === "question") {
          return <AgentQuestionCard key={inquiry.id} inquiry={inquiry} onAnswer={(value) => answer(inquiry.id, value)} />;
        }

        return <AgentOptionsCard key={inquiry.id} inquiry={inquiry} onAnswer={(value) => answer(inquiry.id, value)} />;
      })}
    </div>
  );
}
