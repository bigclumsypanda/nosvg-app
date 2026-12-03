import type { ReasoningEffort } from "../Types/ReasoningEffort";

// Model and reasoning share one session row; commit them together or concurrent read-modify-writes clobber each other.
export interface ChatSelectionUpdate
{
  readonly profileId: string | null;
  readonly modelId: string | null;
  readonly reasoningEffort: ReasoningEffort | null;
}
