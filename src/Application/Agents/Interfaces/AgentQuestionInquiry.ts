import type { AgentQuestionOption } from "./AgentQuestionOption";

export interface AgentQuestionInquiry
{
  readonly id: string;
  readonly kind: "question";
  readonly question: string;
  readonly options: readonly AgentQuestionOption[];
  readonly recommended: number;
}
