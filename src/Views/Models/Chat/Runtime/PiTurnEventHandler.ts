import type { NoSvgRecordedToolCall } from "@/Application/Agents/Interfaces/NoSvgRecordedToolCall";
import type { PiAgentRunEvent } from "@/Application/Agents/Pi/Interfaces/PiAgentRunEvent";
import type { NoSvgGenerationOutcome } from "@/Application/Agents/Types/NoSvgGenerationOutcome";
import { McpToolName } from "@/Application/Mcp/Models/McpToolName";
import { ProviderErrorNormalizer } from "@/Application/Security/ProviderError/ProviderErrorNormalizer";

import type { PiTurnEventHandlerDependencies } from "./Interfaces/PiTurnEventHandlerDependencies";

export class PiTurnEventHandler
{
  private readonly dependencies: PiTurnEventHandlerDependencies;
  private readonly stepText = new Map<number, string>();
  private readonly stepToolCalls = new Map<number, (NoSvgRecordedToolCall & { readonly stepNumber: number })[]>();
  private readonly committedOperationIdList: string[] = [];
  private readonly mcpToolStartedAt = new Map<string, number>();
  private stepNumber = 1;
  private finalTextValue = "";
  private outcomeValue: NoSvgGenerationOutcome = "completed";
  private truncatedValue = false;
  private failureMessageValue: string | null = null;

  constructor(dependencies: PiTurnEventHandlerDependencies)
  {
    this.dependencies = dependencies;
  }

  get finalText(): string
  {
    return this.finalTextValue;
  }

  get outcome(): NoSvgGenerationOutcome
  {
    return this.outcomeValue;
  }

  get truncated(): boolean
  {
    return this.truncatedValue;
  }

  get failureMessage(): string | null
  {
    return this.failureMessageValue;
  }

  get committedOperationIds(): readonly string[]
  {
    return this.committedOperationIdList;
  }

  get stepTextByStep(): ReadonlyMap<number, string>
  {
    return this.stepText;
  }

  get stepToolCallsByStep(): ReadonlyMap<number, readonly (NoSvgRecordedToolCall & { readonly stepNumber: number })[]>
  {
    return this.stepToolCalls;
  }

  currentStep(): number
  {
    return Math.max(1, this.stepNumber);
  }

  recordCommittedOperation(operationId: string): void
  {
    if (!this.committedOperationIdList.includes(operationId)) {
      this.committedOperationIdList.push(operationId);
    }
  }

  recordToolCall(record: NoSvgRecordedToolCall & { readonly stepNumber: number }): void
  {
    const calls = this.stepToolCalls.get(record.stepNumber) ?? [];
    calls.push(record);
    this.stepToolCalls.set(record.stepNumber, calls);
    this.stepNumber = record.stepNumber + 1;
  }

  handle(event: PiAgentRunEvent): void
  {
    const { base, emit } = this.dependencies;

    switch (event.type) {
      case "started":
        emit({
          ...base,
          type: "generation-started",
          profileId: this.dependencies.profileId,
          modelId: this.dependencies.modelId,
          stepLimit: this.dependencies.stepLimit,
        });

        return;

      case "text-delta": {
        const step = this.currentStep();
        const current = this.stepText.get(step) ?? "";
        this.stepText.set(step, `${current}${event.delta}`);
        this.finalTextValue += event.delta;
        emit({ ...base, type: "text-delta", stepNumber: step, delta: event.delta });

        return;
      }

      case "reasoning-delta":
        emit({ ...base, type: "reasoning-delta", stepNumber: this.currentStep(), delta: event.delta });

        return;

      case "tool-call-delta":
        emit({
          ...base,
          type: "tool-call-delta",
          stepNumber: this.currentStep(),
          toolName: event.toolName,
          toolCallId: event.toolCallId,
          ...(event.input === undefined ? {} : { input: event.input }),
        });

        return;

      case "replay":
        emit({ ...base, type: "turn-replay", replay: event.replay });

        return;

      case "completed":
        this.outcomeValue = event.outcome;
        this.truncatedValue = event.truncated;
        this.finalTextValue = event.text.length > 0 ? event.text : this.finalTextValue;

        emit({
          ...base,
          type: "generation-completed",
          outcome: this.outcomeValue,
          finalText: this.finalTextValue,
          steps: event.steps,
          toolCalls: event.toolCalls,
          ...(event.truncated ? { truncated: true } : {}),
          ...(event.inputTokens === undefined ? {} : { inputTokens: event.inputTokens }),
          ...(event.outputTokens === undefined ? {} : { outputTokens: event.outputTokens }),
          ...(event.outcome === "step-limit" ? { message: event.stopMessage ?? `The assistant reached the step limit (${this.dependencies.stepLimit}). Narrow the request and try again.` } : {}),
        });

        return;

      case "cancelled":
        this.outcomeValue = "cancelled";
        emit({ ...base, type: "cancelled", committedOperationIds: [...this.committedOperationIdList] });

        return;

      case "error":
        this.applyFatalError(new Error(event.message));

        return;

      case "tool-start":
        this.emitMcpToolRequested(event);

        return;

      case "tool-end":
        this.emitMcpToolResult(event);

        return;

      default:
        return;
    }
  }

  private emitMcpToolRequested(event: Extract<PiAgentRunEvent, { readonly type: "tool-start" }>): void
  {
    if (!McpToolName.isNamespaced(event.toolName)) {
      return;
    }

    this.mcpToolStartedAt.set(event.toolCallId, Date.now());

    const { base, emit } = this.dependencies;
    const stepNumber = this.currentStep();

    emit({
      ...base,
      type: "tool-requested",
      stepNumber,
      toolName: event.toolName,
      toolCallId: event.toolCallId,
      ...(event.input === undefined ? {} : { input: event.input }),
    });

    emit({ ...base, type: "tool-execution-started", stepNumber, toolName: event.toolName, toolCallId: event.toolCallId });
  }

  private emitMcpToolResult(event: Extract<PiAgentRunEvent, { readonly type: "tool-end" }>): void
  {
    if (!McpToolName.isNamespaced(event.toolName)) {
      return;
    }

    const { base, emit } = this.dependencies;
    const durationMs = this.takeMcpToolDuration(event.toolCallId);

    if (event.isError) {
      emit({
        ...base,
        type: "tool-result",
        stepNumber: this.currentStep(),
        toolName: event.toolName,
        toolCallId: event.toolCallId,
        category: "error",
        durationMs,
        message: event.output ?? "the remote MCP tool call failed",
      });

      return;
    }

    emit({
      ...base,
      type: "tool-result",
      stepNumber: this.currentStep(),
      toolName: event.toolName,
      toolCallId: event.toolCallId,
      // A remote server's readOnlyHint is opt-in; without it the call is treated as a mutation, never assumed safe.
      category: event.mcpReadOnly === true ? "read" : "mutation",
      durationMs,
      ...(event.summary === undefined ? {} : { summary: event.summary }),
      ...(event.output === undefined ? {} : { output: event.output }),
      ...(event.files === undefined ? {} : { files: event.files }),
    });
  }

  private takeMcpToolDuration(toolCallId: string): number
  {
    const startedAt = this.mcpToolStartedAt.get(toolCallId);

    this.mcpToolStartedAt.delete(toolCallId);

    return startedAt === undefined ? 0 : Math.max(0, Date.now() - startedAt);
  }

  handleFatalError(error: unknown): void
  {
    this.applyFatalError(error);
  }

  private applyFatalError(error: unknown): void
  {
    const diagnostic = ProviderErrorNormalizer.normalize(error, {
      operation: "generate",
      profileId: this.dependencies.profileId,
      modelId: this.dependencies.modelId,
    });

    this.outcomeValue = "error";
    this.failureMessageValue = diagnostic.message;
    this.dependencies.emit({ ...this.dependencies.base, type: "provider-error", diagnostic });
  }
}
