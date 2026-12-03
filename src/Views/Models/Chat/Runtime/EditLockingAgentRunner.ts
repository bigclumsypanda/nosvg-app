import type { DocumentAgentRunner } from "@/Application/Agents/Interfaces/DocumentAgentRunner";
import type { DocumentAgentTurnOutcome } from "@/Application/Agents/Interfaces/DocumentAgentTurnOutcome";
import type { DocumentAgentTurnRequest } from "@/Application/Agents/Interfaces/DocumentAgentTurnRequest";
import type { DocumentAgentRuntimeKind } from "@/Application/Agents/Types/DocumentAgentRuntimeKind";
import type { ProjectEditLock } from "@/Application/Projects/ProjectFiles/Models/ProjectEditLock";

export class EditLockingAgentRunner implements DocumentAgentRunner
{
  private readonly inner: DocumentAgentRunner;
  private readonly lock: Pick<ProjectEditLock, "acquire">;

  constructor(inner: DocumentAgentRunner, lock: Pick<ProjectEditLock, "acquire">)
  {
    this.inner = inner;
    this.lock = lock;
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
    const release = this.lock.acquire("agent");

    try {
      return await this.inner.runTurn(request);
    } finally {
      release();
    }
  }
}
