import type { ReasoningEffort } from "../Types/ReasoningEffort";

export interface CreateChatOptions
{
  readonly profileId?: string | null;
  readonly modelId?: string | null;
  readonly reasoningEffort?: ReasoningEffort | null;
  readonly defaultTitlePrefix?: string;
}
