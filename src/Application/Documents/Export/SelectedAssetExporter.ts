import type { RenderPngResult } from "@/Application/Ports/Interfaces/RenderPngResult";
import type { SavePngDocumentResult } from "@/Application/Ports/Interfaces/SavePngDocumentResult";
import type { SaveSvgDocumentResult } from "@/Application/Ports/Interfaces/SaveSvgDocumentResult";
import { RenderError } from "@/Application/Ports/Models/RenderError";
import { RenderFontSettings } from "@/Application/Rendering/Fonts/RenderFontSettings";

import { DEFAULT_RASTER_BACKGROUND } from "../Config/RasterExportLimits";
import type { ExportJob } from "../Interfaces/ExportJob";
import type { RasterExportPlan } from "../Interfaces/RasterExportPlan";
import type { SelectedAssetExportDependencies } from "../Interfaces/SelectedAssetExportDependencies";
import type { SelectedAssetExportRequest } from "../Interfaces/SelectedAssetExportRequest";
import type { SelectedAssetExportResult } from "../Interfaces/SelectedAssetExportResult";
import { isLayeredExportFormat } from "../Types/LayeredExportFormat";
import { ExportCancellationError } from "./ExportCancellationError";
import { ExportJobTracker } from "./ExportJobTracker";
import { ExportProgressReporter } from "./ExportProgressReporter";
import { RasterExportPlanner } from "./RasterExportPlanner";
import { RasterSettingsResolver } from "./RasterSettingsResolver";
import { SvgExportError } from "./SvgExportError";
import { SvgExportNamer } from "./SvgExportNamer";
import { SvgExportRenderer } from "./SvgExportRenderer";

export class SelectedAssetExporter
{
  static async exportAsset(input: SelectedAssetExportRequest & SelectedAssetExportDependencies): Promise<SelectedAssetExportResult>
  {
    if (isLayeredExportFormat(input.format)) {
      throw new SvgExportError(`layered ${input.format.toUpperCase()} export must go through the layered exporter`, [], "native-unavailable");
    }

    const job = input.startJob();

    ExportJobTracker.assertCurrent(job);
    ExportProgressReporter.report(input.onProgress, "preparing");

    const settings = RasterSettingsResolver.forSnapshot(input.snapshot, input);

    const extracted = input.extraction.extract({
      artwork: input.snapshot.artwork,
      manifest: input.snapshot.manifest,
      revision: input.snapshot.revision,
    }, {
      layerIds: input.layerIds,
      padding: settings.padding,
      policy: "clean-export",
    });

    const warnings = extracted.warnings.map((warning) => warning.message);

    let rasterPlan: RasterExportPlan | null = null;

    if (input.format === "png") {
      try {
        rasterPlan = RasterExportPlanner.plan({
          bounds: {
            x: extracted.viewBox.minX,
            y: extracted.viewBox.minY,
            width: extracted.viewBox.width,
            height: extracted.viewBox.height,
          },
        }, { ...settings, padding: 0 });
      } catch (error) {
        throw RasterSettingsResolver.validationError(error, warnings);
      }
    }

    ExportJobTracker.assertCurrent(job);
    ExportProgressReporter.report(input.onProgress, "choosing-file");
    const pickPath = await SelectedAssetExporter.pickSelectionPath(input, extracted.layers.map((layer) => layer.name));

    if (pickPath === null) {
      return {
        status: "cancelled",
        format: input.format,
        path: null,
        sizeBytes: null,
        revision: input.snapshot.revision,
        layerIds: extracted.layerIds,
        viewBox: extracted.viewBox,
        bounds: extracted.bounds,
        dimensions: null,
        warnings,
      };
    }

    ExportJobTracker.assertCurrent(job);
    ExportProgressReporter.report(input.onProgress, "rendering");
    const rendered = await SelectedAssetExporter.renderSelectedAsset(input, extracted.svg, rasterPlan, job);
    ExportJobTracker.assertCurrent(job);

    const renderedWarnings = SelectedAssetExporter.uniqueWarnings([
      ...warnings,
      ...(rendered.warnings ?? []).map((warning) => warning.message),
    ]);

    SvgExportRenderer.assertRenderedDimensions(rendered, rasterPlan);
    ExportProgressReporter.report(input.onProgress, "saving");
    const saved = await SelectedAssetExporter.saveSelectedAsset({ input, path: pickPath, rendered, svg: extracted.svg });

    return {
      status: "exported",
      format: input.format,
      path: saved.path,
      sizeBytes: saved.sizeBytes,
      revision: input.snapshot.revision,
      layerIds: extracted.layerIds,
      viewBox: extracted.viewBox,
      bounds: extracted.bounds,
      dimensions: { width: rendered.width, height: rendered.height },
      warnings: renderedWarnings,
    };
  }

  private static async pickSelectionPath(input: SelectedAssetExportRequest & SelectedAssetExportDependencies, layerNames: readonly string[]): Promise<string | null>
  {
    const extension = input.format;

    const options = {
      suggestedName: SvgExportNamer.selectedSuggestedName(input, layerNames),
      suggestedDirectory: input.suggestedDirectory,
    };

    const picker = input.format === "svg" ? input.dependencies.files.pickSaveSvg?.bind(input.dependencies.files) : input.dependencies.files.pickSavePng?.bind(input.dependencies.files);

    if (picker === undefined) {
      throw new SvgExportError(`native ${extension.toUpperCase()} export is unavailable`, [], "native-unavailable");
    }

    const picked = await picker(options);

    return picked?.path ?? null;
  }

  private static async renderSelectedAsset(
    input: SelectedAssetExportRequest & SelectedAssetExportDependencies,
    svg: string,
    rasterPlan: RasterExportPlan | null,
    job: ExportJob,
  ): Promise<RenderPngResult>
  {
    try {
      const rendered = await input.dependencies.renderer.renderPng({
        svg,
        sanitized: true,
        revision: input.snapshot.revision,
        width: rasterPlan?.width,
        height: rasterPlan?.height,
        background: rasterPlan?.background ?? DEFAULT_RASTER_BACKGROUND,
        fonts: await RenderFontSettings.forMarkup(svg),
        purpose: "export",
        signal: input.signal,
        jobId: `export-${job.sequence}`,
      });

      ExportJobTracker.assertCurrent(job);

      return rendered;
    } catch (error) {
      if (error instanceof ExportCancellationError) {
        throw error;
      }

      if (input.signal?.aborted === true) {
        throw new ExportCancellationError("cancelled", "PNG export was cancelled");
      }

      const warnings = error instanceof RenderError ? error.warnings.map((item) => item.message) : [];
      throw new SvgExportError(`selected ${input.format.toUpperCase()} export could not render the extracted SVG: ${SelectedAssetExporter.errorMessage(error)}`, warnings, "render-failed");
    }
  }

  private static async saveSelectedAsset(request: {
    readonly input: SelectedAssetExportRequest & SelectedAssetExportDependencies;
    readonly path: string;
    readonly rendered: RenderPngResult;
    readonly svg: string;
  }): Promise<SaveSvgDocumentResult | SavePngDocumentResult>
  {
    const { input, path, rendered, svg } = request;

    if (input.format === "svg") {
      const saveSvgDocument = input.dependencies.files.saveSvgDocument?.bind(input.dependencies.files);

      if (saveSvgDocument === undefined) {
        throw new SvgExportError("native SVG export is unavailable", [], "native-unavailable");
      }

      return saveSvgDocument({ path, svg });
    }

    const savePngDocument = input.dependencies.files.savePngDocument?.bind(input.dependencies.files);

    if (savePngDocument === undefined) {
      throw new SvgExportError("native PNG export is unavailable", [], "native-unavailable");
    }

    return savePngDocument({ path, bytes: rendered.bytes });
  }

  private static uniqueWarnings(warnings: readonly string[]): string[]
  {
    return [...new Set(warnings.filter((warning) => warning.trim().length > 0))];
  }

  private static errorMessage(error: unknown): string
  {
    return error instanceof Error ? error.message : String(error);
  }
}
