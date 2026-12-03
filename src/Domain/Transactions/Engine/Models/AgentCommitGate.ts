import type { TransactionSource } from "../../Transaction/Types/TransactionSource";
import { AgentEditLockedError } from "./AgentEditLockedError";

export class AgentCommitGate
{
  private reasonValue: string | null = null;

  get reason(): string | null
  {
    return this.reasonValue;
  }

  lock(reason: string | null): void
  {
    this.reasonValue = reason;
  }

  assertAllowed(source: TransactionSource, onRefused: (reason: string) => void): void
  {
    if (source !== "ai" || this.reasonValue === null) {
      return;
    }

    onRefused(this.reasonValue);

    throw new AgentEditLockedError(this.reasonValue);
  }
}
