import type { SaveSvgDocumentResult } from "@/Application/Ports/Interfaces/SaveSvgDocumentResult";

import type { CleanSvgArtwork } from "../Interfaces/CleanSvgArtwork";
import type { RasterExportPlan } from "../Interfaces/RasterExportPlan";
import type { SvgExportCanvas } from "../Interfaces/SvgExportCanvas";
import type { SvgExportResult } from "../Interfaces/SvgExportResult";
import type { SvgExportService } from "../Interfaces/SvgExportService";
import type { SvgExportServiceFactoryDependencies } from "../Interfaces/SvgExportServiceFactoryDependencies";
import { SubtreeExtractionServiceFactory } from "../Subtree/SubtreeExtractionServiceFactory";
import { isLayeredExportFormat } from "../Types/LayeredExportFormat";
import { ExportJobTracker } from "./ExportJobTracker";
import { ExportProgressReporter } from "./ExportProgressReporter";
import { LayeredAssetExporter } from "./Layered/LayeredAssetExporter";
import { RasterExportPlanner } from "./RasterExportPlanner";
import { RasterSettingsResolver } from "./RasterSettingsResolver";
import { SelectedAssetExporter } from "./SelectedAssetExporter";
import { SvgExportCleaner } from "./SvgExportCleaner";
import { SvgExportError } from "./SvgExportError";
import { SvgExportNamer } from "./SvgExportNamer";
import { SvgExportRenderer } from "./SvgExportRenderer";

export class SvgExportServiceFactory
{
  static create(dependencies: SvgExportServiceFactoryDependencies): SvgExportService
  {
    const extraction = dependencies.extraction ?? SubtreeExtractionServiceFactory.create();
    let latestExportSequence = 0;

    return {
      async exportSvg(request)
      {
        const sequence = ++latestExportSequence;
        const job = ExportJobTracker.start(sequence, request.signal, request.isCurrent, () => latestExportSequence === sequence);
        ExportJobTracker.assertCurrent(job);
        ExportProgressReporter.report(request.onProgress, "preparing");
        const ingested = await dependencies.ingest.ingestDocument(request.snapshot.artwork);
        ExportJobTracker.assertCurrent(job);

        const initialWarnings = [
          ...ingested.warnings.map((warning) => warning.message),
          ...(ingested.compat?.status === "degraded" ? ingested.compat.warnings : []),
        ];

        if (ingested.errors.length > 0) {
          throw new SvgExportError(`export cannot use the current artwork: ${ingested.errors[0]!.message}`, initialWarnings, "artwork-invalid");
        }

        let cleanArtwork: CleanSvgArtwork;

        try {
          cleanArtwork = SvgExportCleaner.clean(ingested.svg);
        } catch (error) {
          if (error instanceof SvgExportError) {
            throw new SvgExportError(error.message, SvgExportServiceFactory.uniqueWarnings([...initialWarnings, ...error.warnings]), error.code);
          }

          throw new SvgExportError(SvgExportServiceFactory.errorMessage(error), initialWarnings);
        }

        ExportProgressReporter.report(request.onProgress, "rendering");
        const before = await SvgExportRenderer.renderForComparison(dependencies.renderer, ingested.svg, request.snapshot.revision);
        ExportJobTracker.assertCurrent(job);
        const after = await SvgExportRenderer.renderForComparison(dependencies.renderer, cleanArtwork.svg, request.snapshot.revision);
        SvgExportRenderer.assertVisualEquivalence(before, after);

        const warnings = SvgExportServiceFactory.uniqueWarnings([
          ...initialWarnings,
          ...(before.warnings ?? []).map((warning) => warning.message),
          ...(after.warnings ?? []).map((warning) => warning.message),
        ]);

        const pickSaveSvg = dependencies.files.pickSaveSvg?.bind(dependencies.files);
        const saveSvgDocument = dependencies.files.saveSvgDocument?.bind(dependencies.files);

        if (pickSaveSvg === undefined || saveSvgDocument === undefined) {
          throw new SvgExportError("native SVG export is unavailable", warnings, "native-unavailable");
        }

        ExportProgressReporter.report(request.onProgress, "choosing-file");

        const picked = await pickSaveSvg({
          suggestedName: SvgExportNamer.suggestedSvgName(request.suggestedName ?? request.snapshot.manifest.document.name),
          suggestedDirectory: request.suggestedDirectory,
        });

        const canvas = {
          viewBox: cleanArtwork.viewBox,
          width: cleanArtwork.width,
          height: cleanArtwork.height,
          preserveAspectRatio: cleanArtwork.preserveAspectRatio,
        } satisfies SvgExportCanvas;

        const dimensions = { width: after.width, height: after.height };

        if (picked === null) {
          return {
            status: "cancelled",
            path: null,
            sizeBytes: null,
            revision: request.snapshot.revision,
            dimensions,
            canvas,
            warnings,
          };
        }

        ExportJobTracker.assertCurrent(job);

        ExportProgressReporter.report(request.onProgress, "saving");

        const saved = await saveSvgDocument({
          path: picked.path,
          svg: cleanArtwork.svg,
        });

        return SvgExportServiceFactory.exportedResult(request.snapshot.revision, dimensions, canvas, warnings, saved);
      },
      async exportPng(request)
      {
        const sequence = ++latestExportSequence;
        const job = ExportJobTracker.start(sequence, request.signal, request.isCurrent, () => latestExportSequence === sequence);
        ExportJobTracker.assertCurrent(job);
        ExportProgressReporter.report(request.onProgress, "preparing");

        const ingested = await dependencies.ingest.ingestDocument(request.snapshot.artwork);
        ExportJobTracker.assertCurrent(job);

        const initialWarnings = [
          ...ingested.warnings.map((warning) => warning.message),
          ...(ingested.compat?.status === "degraded" ? ingested.compat.warnings : []),
        ];

        if (ingested.errors.length > 0) {
          throw new SvgExportError(`PNG export cannot use the current artwork: ${ingested.errors[0]!.message}`, initialWarnings, "artwork-invalid");
        }

        const settings = RasterSettingsResolver.forSnapshot(request.snapshot, request);
        let plan: RasterExportPlan;

        try {
          plan = RasterExportPlanner.plan(RasterSettingsResolver.fullDocumentSource(request.snapshot), settings);
        } catch (error) {
          throw RasterSettingsResolver.validationError(error, initialWarnings);
        }

        const pickSavePng = dependencies.files.pickSavePng?.bind(dependencies.files);
        const savePngDocument = dependencies.files.savePngDocument?.bind(dependencies.files);

        if (pickSavePng === undefined || savePngDocument === undefined) {
          throw new SvgExportError("native PNG export is unavailable", initialWarnings, "native-unavailable");
        }

        ExportProgressReporter.report(request.onProgress, "choosing-file");

        const picked = await pickSavePng({
          suggestedName: SvgExportNamer.suggestedAssetName(request.suggestedName ?? request.snapshot.manifest.document.name, "png"),
          suggestedDirectory: request.suggestedDirectory,
        });

        if (picked === null) {
          return {
            status: "cancelled",
            path: null,
            sizeBytes: null,
            revision: request.snapshot.revision,
            dimensions: { width: plan.width, height: plan.height },
            warnings: initialWarnings,
          };
        }

        ExportJobTracker.assertCurrent(job);

        ExportProgressReporter.report(request.onProgress, "rendering");

        const rendered = await SvgExportRenderer.renderRasterAsset({
          renderer: dependencies.renderer,
          svg: ingested.svg,
          revision: request.snapshot.revision,
          plan,
          signal: request.signal,
          jobId: `export-${job.sequence}`,
          bounds: settings.padding === undefined || settings.padding === 0 ? undefined : plan.sourceBounds,
        });

        ExportJobTracker.assertCurrent(job);
        SvgExportRenderer.assertRenderedDimensions(rendered, plan);

        const warnings = SvgExportServiceFactory.uniqueWarnings([
          ...initialWarnings,
          ...(rendered.warnings ?? []).map((warning) => warning.message),
        ]);

        ExportProgressReporter.report(request.onProgress, "saving");
        const saved = await savePngDocument({ path: picked.path, bytes: rendered.bytes });

        return {
          status: "exported",
          path: saved.path,
          sizeBytes: saved.sizeBytes,
          revision: request.snapshot.revision,
          dimensions: { width: rendered.width, height: rendered.height },
          warnings,
        };
      },
      async exportSelection(request)
      {
        if (isLayeredExportFormat(request.format)) {
          const encoder = dependencies.layeredEncoders?.[request.format];

          if (encoder === undefined) {
            throw new SvgExportError(`layered ${request.format.toUpperCase()} export has no registered encoder yet`, [], "layered-not-ready");
          }

          return LayeredAssetExporter.exportWithEncoder({
            ...request,
            format: request.format,
            dependencies,
            encoder,
            startJob: () => {
              const sequence = ++latestExportSequence;

              return ExportJobTracker.start(sequence, request.signal, request.isCurrent, () => latestExportSequence === sequence);
            },
          });
        }

        return SelectedAssetExporter.exportAsset({
          ...request,
          extraction,
          dependencies,
          startJob: () => {
            const sequence = ++latestExportSequence;

            return ExportJobTracker.start(sequence, request.signal, request.isCurrent, () => latestExportSequence === sequence);
          },
        });
      },
    };
  }

  private static exportedResult(
    revision: number,
    dimensions: { readonly width: number; readonly height: number },
    canvas: SvgExportCanvas,
    warnings: readonly string[],
    saved: SaveSvgDocumentResult,
  ): SvgExportResult
  {
    return {
      status: "exported",
      path: saved.path,
      sizeBytes: saved.sizeBytes,
      revision,
      dimensions,
      canvas,
      warnings,
    };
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
