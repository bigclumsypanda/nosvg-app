import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";
import type { TraceSession } from "../Interfaces/TraceSession";

export class TraceSessionStore
{
  private readonly scopes = new Map<string, Map<string, TraceSession>>();
  private issued = 0;

  remember(scopeKey: string, session: Omit<TraceSession, "handle">): TraceSession
  {
    const sessions = this.scope(scopeKey);
    const handle = `t${++this.issued}`;
    const stored: TraceSession = { ...session, handle };

    sessions.set(handle, stored);

    for (const oldest of sessions.keys()) {
      if (sessions.size <= VECTORIZATION_LIMITS.handlesPerScope) {
        break;
      }

      sessions.delete(oldest);
    }

    return stored;
  }

  get(scopeKey: string, handle: string): TraceSession | undefined
  {
    const sessions = this.scopes.get(scopeKey);
    const found = sessions?.get(handle);

    if (sessions === undefined || found === undefined) {
      return undefined;
    }

    sessions.delete(handle);
    sessions.set(handle, found);

    return found;
  }

  importedHandles(scopeKey: string, label: string): string[]
  {
    const sessions = [...(this.scopes.get(scopeKey)?.values() ?? [])];

    return sessions.filter((session) => session.label === label && session.lastImport !== undefined).map((session) => session.handle).reverse();
  }

  update(scopeKey: string, session: TraceSession): void
  {
    this.scopes.get(scopeKey)?.set(session.handle, session);
  }

  private scope(scopeKey: string): Map<string, TraceSession>
  {
    const existing = this.scopes.get(scopeKey);

    if (existing !== undefined) {
      return existing;
    }

    const created = new Map<string, TraceSession>();
    this.scopes.set(scopeKey, created);

    return created;
  }
}
