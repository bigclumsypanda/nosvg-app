import type { NoSvgToolHandler } from "../../Types/NoSvgToolHandler";
import { VECTORIZATION_LIMITS } from "../Config/VectorizationToolConfig";
import type { TraceRegionQuery } from "../Interfaces/TraceRegionQuery";
import type { VectorizationToolContext } from "../Interfaces/VectorizationToolContext";
import { TraceEngineCalls } from "../Models/TraceEngineCalls";
import { TraceSceneGraphFormatter } from "../Models/TraceSceneGraphFormatter";
import { TraceSessionLookup } from "../Models/TraceSessionLookup";

export class TraceRegionsHandler
{
  static create(context: VectorizationToolContext): NoSvgToolHandler
  {
    return async (input, call) => {
      const session = TraceSessionLookup.find(context, input["handle"]);

      if ("error" in session) {
        return { ok: false, error: session.error };
      }

      const within = typeof input["within"] === "string" ? input["within"] : undefined;
      const region = within === undefined ? undefined : session.trace.regions.find((candidate) => candidate.id === within);

      if (within !== undefined && region === undefined) {
        return { ok: false, error: `trace ${session.handle} has no region '${within}'` };
      }

      const query: TraceRegionQuery = {
        ...(within === undefined ? {} : { within }),
        ...(TraceRegionsHandler.isBox(input["box"]) ? { box: input["box"] } : {}),
        ...(typeof input["minArea"] === "number" ? { minArea: input["minArea"] } : {}),
        offset: typeof input["offset"] === "number" ? input["offset"] : 0,
        limit: typeof input["limit"] === "number" ? input["limit"] : VECTORIZATION_LIMITS.pageDefault,
      };

      const view = TraceSceneGraphFormatter.page(session, query);

      if (input["marks"] !== true) {
        return { ok: true, summary: view.summary, data: view.scene };
      }

      const marks = await new TraceEngineCalls(context, call.signal).marks(session, region?.bbox ?? query.box);

      return { ok: true, summary: view.summary, data: { ...view.scene, image: marks.value } };
    };
  }

  private static isBox(value: unknown): value is readonly [number, number, number, number]
  {
    return Array.isArray(value) && value.length === 4 && value.every((entry) => typeof entry === "number" && Number.isFinite(entry)) && (value[2] as number) > 0 && (value[3] as number) > 0;
  }
}
