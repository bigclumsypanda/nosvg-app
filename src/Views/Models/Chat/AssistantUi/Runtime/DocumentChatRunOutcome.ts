import type { MessageStatus } from "@assistant-ui/react";

import type { NoSvgAgentRunResult } from "@/Application/Agents/Interfaces/NoSvgAgentRunResult";
import type { ChatTokenUsage } from "@/Application/Chat/Interfaces/ChatTokenUsage";

export class DocumentChatRunOutcome
{
  static terminalStatus(outcome: NoSvgAgentRunResult["outcome"]): MessageStatus
  {
    if (outcome === "completed" || outcome === "step-limit") {
      return { type: "complete", reason: "stop" };
    }

    if (outcome === "cancelled") {
      return { type: "incomplete", reason: "cancelled" };
    }

    return { type: "incomplete", reason: "error" };
  }

  static tokenUsage(inputTokens: number | undefined, outputTokens: number | undefined): ChatTokenUsage | null
  {
    if (inputTokens === undefined || outputTokens === undefined || !Number.isFinite(inputTokens) || !Number.isFinite(outputTokens)) {
      return null;
    }

    const input = Math.max(0, Math.floor(inputTokens));
    const output = Math.max(0, Math.floor(outputTokens));

    return { inputTokens: input, outputTokens: output, totalTokens: input + output };
  }
}
