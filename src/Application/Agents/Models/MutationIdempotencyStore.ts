import type { StoredMutationResult } from "../Interfaces/StoredMutationResult";
import type { ReplayCheck } from "../Types/ReplayCheck";
import { MutationFingerprint } from "./MutationFingerprint";

export class MutationIdempotencyStore
{
  private readonly store: Map<string, StoredMutationResult>;

  constructor(store?: Map<string, StoredMutationResult>)
  {
    this.store = store ?? new Map<string, StoredMutationResult>();
  }

  checkReplay(toolName: string, operationId: string, fingerprintPayload: Record<string, unknown>): ReplayCheck
  {
    const stored = this.store.get(operationId);

    if (stored === undefined) {
      return null;
    }

    const fingerprint = MutationFingerprint.stableStringify({ tool: toolName, ...fingerprintPayload });

    if (stored.fingerprint === fingerprint) {
      return { replay: stored };
    }

    return {
      conflict: `operation-id conflict: operationId '${operationId}' was already used for a different `
        + `${toolName} request; every mutation needs a fresh unique operationId — `
        + `generate a new one instead of reusing this ID`,
    };
  }

  remember(toolName: string, operationId: string, fingerprintPayload: Record<string, unknown>, stored: Omit<StoredMutationResult, "fingerprint">): void
  {
    this.store.set(operationId, {
      fingerprint: MutationFingerprint.stableStringify({ tool: toolName, ...fingerprintPayload }),
      ...stored,
    });
  }
}
