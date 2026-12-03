import type { ExportJob } from "@/Application/Documents/Interfaces/ExportJob";
import type { LayeredExportEncoder } from "@/Application/Documents/Interfaces/LayeredExportEncoder";
import type { LayeredExportRequest } from "@/Application/Documents/Interfaces/LayeredExportRequest";
import type { LayeredExportResult } from "@/Application/Documents/Interfaces/LayeredExportResult";
import { layeredSurfaceEncodingFor } from "@/Application/Documents/Interfaces/LayeredExportSurface";
import type { LayeredExportSurface } from "@/Application/Documents/Interfaces/LayeredExportSurface";
import type { LayeredExportFormat } from "@/Application/Documents/Types/LayeredExportFormat";
import type { DocumentFilesPort } from "@/Application/Ports/Interfaces/DocumentFilesPort";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";

import { ExportJobTracker } from "../ExportJobTracker";
import { ExportProgressReporter } from "../ExportProgressReporter";
import { SvgExportError } from "../SvgExportError";
import { SvgExportNamer } from "../SvgExportNamer";
import { LayeredExportPlanner } from "./LayeredExportPlanner";
import { LayeredExportSurfaceRenderer } from "./LayeredExportSurfaceRenderer";

export class LayeredAssetExporter
{
  static async exportWithEncoder(
    input: LayeredExportRequest & {
      readonly format: LayeredExportFormat;
      readonly dependencies: { readonly files: DocumentFilesPort; readonly renderer: RendererAccessPort };
      readonly startJob: () => ExportJob;
      readonly encoder: LayeredExportEncoder;
    },
  ): Promise<LayeredExportResult>
  {
    const job = input.startJob();
    ExportJobTracker.assertCurrent(job);
    ExportProgressReporter.report(input.onProgress, "preparing");

    const plan = LayeredExportPlanner.plan(input);
    ExportJobTracker.assertCurrent(job);

    const warnings = plan.warnings.map((warning) => warning.message);
    ExportProgressReporter.report(input.onProgress, "choosing-file");
    const picked = await LayeredAssetExporter.pickLayeredPath(input, plan.roots.map((root) => root.name));

    if (picked === null) {
      return {
        status: "cancelled",
        format: input.format,
        path: null,
        sizeBytes: null,
        revision: plan.revision,
        layerIds: plan.layerIds,
        viewBox: plan.viewBox,
        bounds: plan.bounds,
        dimensions: null,
        warnings,
      };
    }

    ExportJobTracker.assertCurrent(job);

    const surfaces = await LayeredExportSurfaceRenderer.renderAll({
      plan,
      renderer: input.dependencies.renderer,
      encoding: layeredSurfaceEncodingFor(input.format),
      job,
      signal: input.signal,
      onRendered: (fraction) => ExportProgressReporter.report(input.onProgress, "rendering", fraction),
    });

    ExportJobTracker.assertCurrent(job);

    const suggestedName = picked.split(/[\\/]/).pop() ?? `${plan.roots[0]?.name ?? "Layered asset"}`;

    let composite: LayeredExportSurface | null = null;

    if (input.encoder.wantsComposite === true) {
      composite = await LayeredExportSurfaceRenderer.renderComposite({
        plan,
        renderer: input.dependencies.renderer,
        encoding: layeredSurfaceEncodingFor(input.format),
        job,
        signal: input.signal,
      });
    }

    ExportJobTracker.assertCurrent(job);

    ExportProgressReporter.report(input.onProgress, "encoding");
    const bytes = await input.encoder.encode({ plan, surfaces, suggestedName, composite });

    ExportJobTracker.assertCurrent(job);

    ExportProgressReporter.report(input.onProgress, "saving");
    const saved = await LayeredAssetExporter.saveLayeredBytes(input, picked, bytes);

    return {
      status: "exported",
      format: input.format,
      path: saved.path,
      sizeBytes: saved.sizeBytes,
      revision: plan.revision,
      layerIds: plan.layerIds,
      viewBox: plan.viewBox,
      bounds: plan.bounds,
      dimensions: { width: plan.canvas.width, height: plan.canvas.height },
      warnings,
    };
  }

  private static async pickLayeredPath(
    input: LayeredExportRequest & { readonly format: LayeredExportFormat; readonly dependencies: { readonly files: DocumentFilesPort } },
    rootNames: readonly string[],
  ): Promise<string | null>
  {
    const fallback = "Layered asset";
    const baseName = rootNames.length === 0 ? fallback : rootNames.join(" + ");
    const picker = input.dependencies.files.pickSaveLayeredAsset?.bind(input.dependencies.files);

    if (picker === undefined) {
      throw new SvgExportError(`native ${input.format.toUpperCase()} export is unavailable`, [], "native-unavailable");
    }

    const picked = await picker(input.format, {
      suggestedName: SvgExportNamer.suggestedAssetName(input.suggestedName ?? baseName, input.format),
      suggestedDirectory: input.suggestedDirectory,
    });

    return picked?.path ?? null;
  }

  private static async saveLayeredBytes(
    input: LayeredExportRequest & { readonly format: LayeredExportFormat; readonly dependencies: { readonly files: DocumentFilesPort } },
    path: string,
    bytes: Uint8Array,
  )
  {
    const saver = input.dependencies.files.saveLayeredAsset?.bind(input.dependencies.files);

    if (saver === undefined) {
      throw new SvgExportError(`native ${input.format.toUpperCase()} export is unavailable`, [], "native-unavailable");
    }

    return saver({ path, kind: input.format, bytes });
  }
}
