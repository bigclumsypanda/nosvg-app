import type { DocumentState } from "@/Domain/Transactions/Operations/Interfaces/DocumentState";

export class StateFreezer
{
  static freeze(state: DocumentState): DocumentState
  {
    StateFreezer.deepFreeze(state.artwork);
    StateFreezer.deepFreeze(state.manifest);
    StateFreezer.deepFreeze(state.references);

    return Object.freeze(state);
  }

  private static deepFreeze(value: unknown, seen: Set<object> = new Set()): void
  {
    if (value === null || typeof value !== "object") {
      return;
    }

    if (ArrayBuffer.isView(value)) {
      return;
    }

    if (seen.has(value)) {
      return;
    }

    seen.add(value);

    if (Array.isArray(value)) {
      for (const item of value) {
        StateFreezer.deepFreeze(item, seen);
      }
    } else {
      for (const key of Object.keys(value)) {
        StateFreezer.deepFreeze((value as Record<string, unknown>)[key], seen);
      }
    }

    Object.freeze(value);
  }
}
