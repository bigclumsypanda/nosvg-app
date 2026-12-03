import type { AgentMessage, AgentTurnContext } from "@earendil-works/pi-agent-core";
import type { AssistantMessage, StopReason, Usage } from "@earendil-works/pi-ai";
import { contentText } from "@earendil-works/pi-ai";

import { DEFAULT_PI_RUN_STEP_LIMIT, MAX_PI_RUN_STEP_LIMIT } from "../Config/PiAgentLimits";
import { PI_FINAL_RESPONSE_FOLLOW_UP } from "../Config/PiAgentPrompts";
import { PiRepeatedFailureGuard } from "./PiRepeatedFailureGuard";

export class PiRunTracker
{
  private textValue = "";
  private reasoningValue = "";
  private stepCount = 0;
  private toolCallCount = 0;
  private stepLimitReached = false;
  private finalResponseFollowUpSent = false;
  private finalAssistant: AssistantMessage | null = null;
  private readonly maxSteps: number;
  readonly failureGuard = new PiRepeatedFailureGuard();

  constructor(maxSteps: number)
  {
    this.maxSteps = maxSteps;
  }

  static clampStepLimit(requested: number | undefined): number
  {
    const fallback = DEFAULT_PI_RUN_STEP_LIMIT;

    if (requested === undefined || !Number.isSafeInteger(requested)) {
      return fallback;
    }

    return Math.min(MAX_PI_RUN_STEP_LIMIT, Math.max(1, requested));
  }

  get steps(): number
  {
    return this.stepCount;
  }

  get toolCalls(): number
  {
    return this.toolCallCount;
  }

  appendText(delta: string): void
  {
    this.textValue += delta;
  }

  appendReasoning(delta: string): void
  {
    this.reasoningValue += delta;
  }

  reasoning(): string
  {
    return this.reasoningValue;
  }

  recordMessage(message: AgentMessage): void
  {
    if (message.role === "assistant") {
      this.finalAssistant = message;
    }
  }

  recordToolEnd(): void
  {
    this.toolCallCount += 1;
  }

  recordTurnEnd(message: AgentMessage): void
  {
    if (message.role === "assistant") {
      this.finalAssistant = message;
    }

    this.stepCount += 1;
  }

  shouldStopAfterTurn(context: AgentTurnContext): boolean
  {
    const repeating = this.failureGuard.shouldStop(context);
    // Pi calls finishTurn before turn_end, so this turn is not in stepCount yet; count it here.
    const reached = this.stepCount + 1 >= this.maxSteps;

    if (reached || repeating) {
      this.stepLimitReached = true;
    }

    return reached || repeating;
  }

  outcome(): "completed" | "step-limit"
  {
    return this.stepLimitReached ? "step-limit" : "completed";
  }

  stopMessage(): string | null
  {
    return this.failureGuard.stopMessage();
  }

  truncated(): boolean
  {
    return this.finalAssistant?.stopReason === "length";
  }

  stopReason(): StopReason | null
  {
    return this.finalAssistant?.stopReason ?? null;
  }

  errorMessage(): string | null
  {
    return this.finalAssistant?.errorMessage ?? null;
  }

  usage(): Usage | null
  {
    return this.finalAssistant?.usage ?? null;
  }

  contextTokens(): number | null
  {
    const usage = this.usage();

    return usage === null ? null : usage.input + usage.cacheRead + usage.cacheWrite;
  }

  text(): string
  {
    if (this.textValue.length > 0) {
      return this.textValue;
    }

    const assistant = this.finalAssistant;

    if (assistant === null) {
      return "";
    }

    return contentText(assistant.content);
  }

  takeFinalResponseFollowUp(now: () => number, context: AgentTurnContext): AgentMessage[]
  {
    const finalText = this.finalAssistant === null ? "" : contentText(this.finalAssistant.content).trim();
    const hasToolCalls = context.message.role === "assistant" && context.message.content.some((part) => part.type === "toolCall");

    if (this.finalResponseFollowUpSent || this.stepLimitReached || this.toolCallCount === 0 || hasToolCalls || finalText.length > 0) {
      return [];
    }

    this.finalResponseFollowUpSent = true;

    return [{
      role: "user",
      content: [{ type: "text", text: PI_FINAL_RESPONSE_FOLLOW_UP }],
      timestamp: now(),
    }];
  }
}
