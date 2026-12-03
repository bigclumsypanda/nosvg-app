import type { DocumentAgentRunner } from "@/Application/Agents/Interfaces/DocumentAgentRunner";
import type { DocumentAgentTurnOutcome } from "@/Application/Agents/Interfaces/DocumentAgentTurnOutcome";
import type { DocumentAgentTurnRequest } from "@/Application/Agents/Interfaces/DocumentAgentTurnRequest";
import type { DocumentAgentRuntimeKind } from "@/Application/Agents/Types/DocumentAgentRuntimeKind";

import type { AgentCompletion, AgentCompletionAnnouncer } from "./Interfaces/AgentCompletionAnnouncer";
import type { AgentCompletionNotifyingRunnerDependencies } from "./Interfaces/AgentCompletionNotifyingRunnerDependencies";

export class AgentCompletionNotifyingRunner implements DocumentAgentRunner
{
  private readonly inner: DocumentAgentRunner;
  private readonly announcer: AgentCompletionAnnouncer;

  constructor({ inner, announcer }: AgentCompletionNotifyingRunnerDependencies)
  {
    this.inner = inner;
    this.announcer = announcer;
  }

  get kind(): DocumentAgentRuntimeKind
  {
    return this.inner.kind;
  }

  contextKeyFor(chatId: string): string | null
  {
    return this.inner.contextKeyFor(chatId);
  }

  switchContext(chatId: string | null): void
  {
    this.inner.switchContext(chatId);
  }

  abort(): void
  {
    this.inner.abort();
  }

  async runTurn(request: DocumentAgentTurnRequest): Promise<DocumentAgentTurnOutcome>
  {
    let outcome: DocumentAgentTurnOutcome;

    try {
      outcome = await this.inner.runTurn(request);
    } catch (error) {
      await this.announce({ kind: "error" });

      throw error;
    }

    const completion = AgentCompletionNotifyingRunner.toCompletion(outcome);

    if (completion !== null) {
      await this.announce(completion);
    }

    return outcome;
  }

  private static toCompletion(outcome: DocumentAgentTurnOutcome): AgentCompletion | null
  {
    switch (outcome.result.outcome) {
      case "completed":
      case "step-limit":
        return { kind: "finished" };

      case "error":
        return outcome.result.message === undefined ? { kind: "error" } : { kind: "error", message: outcome.result.message };

      case "cancelled":
        return null;
    }
  }

  private async announce(completion: AgentCompletion): Promise<void>
  {
    try {
      await this.announcer.announce(completion);
    } catch (error) {
      console.warn("[nosvg] agent completion announcement failed", error);
    }
  }
}
