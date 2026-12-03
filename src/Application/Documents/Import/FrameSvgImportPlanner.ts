import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

import type { FrameSvgImportPlan } from "../Interfaces/FrameSvgImportPlan";
import type { SvgImportRequest } from "../Interfaces/SvgImportRequest";
import type { SvgIngestService } from "../Interfaces/SvgIngestService";
import { SvgImportError } from "../Workflow/SvgImportError";
import { SvgCanvasReader } from "./SvgCanvasReader";
import { SvgLayerPlanner } from "./SvgLayerPlanner";
import { SvgManifestBuilder } from "./SvgManifestBuilder";
import { SvgRasterWrapperDetector } from "./SvgRasterWrapperDetector";

export class FrameSvgImportPlanner
{
  static async plan(ingest: SvgIngestService, request: SvgImportRequest): Promise<FrameSvgImportPlan>
  {
    const ingested = await ingest.ingestDocument(request.content);
    const sanitizerWarnings = ingested.warnings.map((warning) => warning.message);

    if (ingested.errors.length > 0) {
      throw new SvgImportError(ingested.errors.map((error) => error.message).join("; "), sanitizerWarnings);
    }

    const parsed = SvgTreeParser.parse(ingested.svg);
    const canvas = SvgCanvasReader.canvasFromSvg(parsed.root);
    const plan = SvgLayerPlanner.planLayers(parsed);
    const planned = plan.coarseGrouping ? parsed : SvgLayerPlanner.assignManagedIds(plan.tree, plan.candidates, false).tree;
    const layerName = SvgManifestBuilder.documentName(request.name);
    const compatWarnings = ingested.compat?.status === "degraded" ? ingested.compat.warnings : [];

    return {
      layerName,
      root: planned.root,
      viewBox: canvas.canvas.viewBox,
      layers: SvgManifestBuilder.layerMetadata(planned.root),
      warnings: [...new Set([...sanitizerWarnings, ...compatWarnings, ...canvas.warnings])],
      rasterOnly: SvgRasterWrapperDetector.isRasterOnly(planned.root),
    };
  }
}
