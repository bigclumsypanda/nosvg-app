import type { AgentInquiry } from "../Types/AgentInquiry";
import type { AgentInquiryAnswer } from "../Types/AgentInquiryAnswer";

export interface PendingAgentInquiry
{
  readonly inquiry: AgentInquiry;
  readonly resolve: (answer: AgentInquiryAnswer) => void;
}
