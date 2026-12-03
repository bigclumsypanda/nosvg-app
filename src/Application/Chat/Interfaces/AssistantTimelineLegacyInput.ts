import type { ChatToolActivity } from "./ChatToolActivity";

export interface AssistantTimelineLegacyInput
{
  readonly reasoning: string;
  readonly tools: readonly ChatToolActivity[];
  readonly text: string;
}
