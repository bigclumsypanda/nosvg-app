import type { ReasoningEffort } from "@/Application/Chat/Types/ReasoningEffort";

export interface DocumentChatModelSelection
{
  readonly profileId: string;
  readonly modelId: string;
  readonly reasoningEffort: ReasoningEffort | null;
}
