import type { PiThinkingLevel } from "@/Application/Agents/Pi/Types/PiThinkingLevel";

export interface ModelsDevModelMetadata
{
  readonly name: string | null;
  readonly reasoning: boolean;
  readonly reasoningLevels: readonly PiThinkingLevel[] | null;
  readonly contextWindow: number | null;
  readonly maxOutputTokens: number | null;
  readonly imageInput: boolean;
}
