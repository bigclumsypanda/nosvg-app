import type { NoSvgToolHandler } from "../../Types/NoSvgToolHandler";
import type { VectorizationToolContext } from "../Interfaces/VectorizationToolContext";
import { TraceEngineCalls } from "../Models/TraceEngineCalls";
import { TraceSceneGraphFormatter } from "../Models/TraceSceneGraphFormatter";
import { TraceSourceResolver } from "../Models/TraceSourceResolver";

export class TraceImageHandler
{
  static create(context: VectorizationToolContext): NoSvgToolHandler
  {
    return async (input, call) => {
      const resolved = TraceSourceResolver.resolve(context, input);

      if (!resolved.ok) {
        return { ok: false, error: resolved.error };
      }

      const calls = new TraceEngineCalls(context, call.signal);
      const closes = input["closes"] as readonly (readonly [number, number, number, number])[] | undefined;
      const options = closes === undefined || closes.length === 0 ? undefined : { closes };
      const trace = await calls.analyze(resolved.source, options);

      const session = context.sessions.remember(context.scopeKey, {
        trace,
        source: resolved.source,
        label: resolved.label,
        ...(options === undefined ? {} : { options }),
        ...(resolved.origin === undefined ? {} : { origin: resolved.origin }),
      });

      const marks = await calls.marks(session);
      const view = TraceSceneGraphFormatter.overview(marks.session);

      return { ok: true, summary: `${resolved.label}: ${view.summary}`, data: { ...view.scene, image: marks.value } };
    };
  }
}
