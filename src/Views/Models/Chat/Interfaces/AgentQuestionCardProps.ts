import type { AgentQuestionInquiry } from "@/Application/Agents/Interfaces/AgentQuestionInquiry";
import type { AgentInquiryAnswer } from "@/Application/Agents/Types/AgentInquiryAnswer";

export interface AgentQuestionCardProps
{
  readonly inquiry: AgentQuestionInquiry;
  readonly onAnswer: (answer: AgentInquiryAnswer) => void;
}
