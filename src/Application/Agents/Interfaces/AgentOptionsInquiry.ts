import type { AgentVisualOption } from "./AgentVisualOption";

export interface AgentOptionsInquiry
{
  readonly id: string;
  readonly kind: "options";
  readonly question: string;
  readonly options: readonly AgentVisualOption[];
  readonly recommended: number;
}
