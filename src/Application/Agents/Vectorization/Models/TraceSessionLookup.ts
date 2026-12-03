import type { TraceSession } from "../Interfaces/TraceSession";
import type { VectorizationToolContext } from "../Interfaces/VectorizationToolContext";

export class TraceSessionLookup
{
  static find(context: VectorizationToolContext, handle: unknown): TraceSession | { readonly error: string }
  {
    const found = typeof handle === "string" ? context.sessions.get(context.scopeKey, handle) : undefined;

    if (found === undefined) {
      return {
        error: `trace '${
          String(handle)
        }' is not held any more (traces do not survive a restart, and each Pack keeps its last few); run trace_outlines again (a new trace of an imported picture still compares with its import)`,
      };
    }

    return found;
  }
}
