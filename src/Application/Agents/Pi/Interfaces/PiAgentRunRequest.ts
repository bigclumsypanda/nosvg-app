import type { ThinkingBudgets } from "@earendil-works/pi-ai";

import type { PiAgentTool } from "../Types/PiAgentTool";
import type { PiHistoryMessage } from "../Types/PiHistoryMessage";
import type { PiImageAttachment } from "../Types/PiImageAttachment";
import type { PiModel } from "../Types/PiModel";
import type { PiThinkingLevel } from "../Types/PiThinkingLevel";
import type { PiConversationSystem } from "./PiConversationSystem";

export interface PiAgentRunRequest
{
  readonly systemPrompt: string;
  readonly system?: PiConversationSystem;
  readonly droppedTurns?: number;
  readonly history: readonly PiHistoryMessage[];
  readonly prompt: string;
  readonly images: readonly PiImageAttachment[];
  readonly model: PiModel;
  readonly thinkingLevel: PiThinkingLevel;
  readonly thinkingBudgets?: ThinkingBudgets;
  readonly tools: readonly PiAgentTool[];
  readonly sessionId?: string;
  readonly maxSteps?: number;
  readonly abortSignal?: AbortSignal;
}
