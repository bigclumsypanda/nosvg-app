import type { AgentOptionsInquiry } from "@/Application/Agents/Interfaces/AgentOptionsInquiry";
import type { AgentInquiryAnswer } from "@/Application/Agents/Types/AgentInquiryAnswer";

export interface AgentOptionsCardProps
{
  readonly inquiry: AgentOptionsInquiry;
  readonly onAnswer: (answer: AgentInquiryAnswer) => void;
}
