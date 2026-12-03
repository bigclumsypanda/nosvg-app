import type { VectorizationToolContext } from "../Interfaces/VectorizationToolContext";

export class TraceImportFrame
{
  static complete(context: VectorizationToolContext, input: Record<string, unknown>): Record<string, unknown>
  {
    if (input["frameId"] !== undefined || typeof input["handle"] !== "string") {
      return input;
    }

    const origin = context.sessions.get(context.scopeKey, input["handle"])?.origin;

    return origin === undefined ? input : { ...input, frameId: origin.frameId };
  }
}
