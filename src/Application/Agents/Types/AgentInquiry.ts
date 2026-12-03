import type { AgentOptionsInquiry } from "../Interfaces/AgentOptionsInquiry";
import type { AgentQuestionInquiry } from "../Interfaces/AgentQuestionInquiry";

export type AgentInquiry = AgentQuestionInquiry | AgentOptionsInquiry;

export type AgentInquiryDraft = Omit<AgentQuestionInquiry, "id"> | Omit<AgentOptionsInquiry, "id">;
