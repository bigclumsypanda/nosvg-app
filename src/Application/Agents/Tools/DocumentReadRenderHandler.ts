import type { SemanticSubtreeExtractionService } from "@/Application/Documents/Interfaces/SemanticSubtreeExtractionService";
import { SubtreeExtractionServiceFactory } from "@/Application/Documents/Subtree/SubtreeExtractionServiceFactory";
import { DrawOrderRendering } from "@/Application/Rendering/DrawOrder/DrawOrderRendering";
import { RenderEffectLayerCollector } from "@/Application/Rendering/Effects/Models/RenderEffectLayerCollector";
import { RenderEffectPipeline } from "@/Application/Rendering/Effects/Models/RenderEffectPipeline";
import { RenderTransparencyBackdrop } from "@/Application/Rendering/Effects/Models/RenderTransparencyBackdrop";
import { RenderFontSettings } from "@/Application/Rendering/Fonts/RenderFontSettings";
import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import { SemanticVisibility } from "@/Domain/Layers/Models/SemanticVisibility";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import type { DocumentReadRuntime } from "../Interfaces/DocumentReadRuntime";
import type { DocumentReadToolDependencies } from "../Interfaces/DocumentReadToolDependencies";
import { DocumentReadCompactSvg } from "../Models/DocumentReadCompactSvg";
import { DocumentReadEncoding } from "../Models/DocumentReadEncoding";
import { DocumentReadFailures } from "../Models/DocumentReadFailures";
import { DocumentReadRenderDimensions } from "../Models/DocumentReadRenderDimensions";
import { DocumentReadRenderRegion } from "../Models/DocumentReadRenderRegion";
import { DocumentReadRevisionGuard } from "../Models/DocumentReadRevisionGuard";
import { WholeDocumentScope } from "../Models/WholeDocumentScope";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentReadRenderHandler
{
  static create(dependencies: DocumentReadToolDependencies, runtime: DocumentReadRuntime): NoSvgToolHandler
  {
    const { snapshot, now, report } = runtime;
    const extraction = dependencies.extraction ?? SubtreeExtractionServiceFactory.create();

    return async (input, context) => {
      const startedAt = now();
      const current = snapshot();
      const stale = DocumentReadRevisionGuard.checkExpectedRevision(input, current.revision);

      if (stale !== null) {
        return stale;
      }

      const layerId = input["layerId"] as string;
      const wholeDocument = WholeDocumentScope.isWholeDocumentId(layerId);

      const tree = SvgTreeParser.parse(current.artwork);
      let extractedSvg: string;
      let viewBox: { minX: number; minY: number; width: number; height: number };
      let bounds: { x: number; y: number; width: number; height: number } | null;
      let warnings: readonly { code: string; message: string }[];
      let visible: boolean;

      const painted = DrawOrderRendering.document({ artwork: current.artwork, manifest: current.manifest }, runtime.sortingLayers());

      if (wholeDocument) {
        extractedSvg = DocumentReadCompactSvg.compact(painted.document.artwork);
        viewBox = { ...current.manifest.canvas.viewBox };

        bounds = {
          x: viewBox.minX,
          y: viewBox.minY,
          width: viewBox.width,
          height: viewBox.height,
        };

        warnings = [];
      } else {
        const semantic = SemanticTreeProjector.project({ artwork: tree, manifest: current.manifest });
        const node = semantic.byId.get(layerId);

        if (node === undefined) {
          return DocumentReadFailures.missingLayer(layerId, current.revision);
        }

        visible = node.visible && SemanticVisibility.effectiveVisibility(tree, node.path);
        let extracted: ReturnType<SemanticSubtreeExtractionService["extract"]>;

        try {
          extracted = extraction.extract({ ...painted.document, revision: current.revision }, { layerIds: [...DrawOrderRendering.expandIds([layerId], painted.aliases)], policy: "ai" });
        } catch (error) {
          if (error instanceof Error && /not found|invalid_selection/.test(error.message)) {
            return DocumentReadFailures.missingLayer(layerId, current.revision);
          }

          throw error;
        }

        if (!visible) {
          const data: Record<string, unknown> = {
            revision: current.revision,
            layerId,
            status: "hidden" as const,
            image: null,
            visible: false,
            explanation: `layer '${layerId}' is hidden (display/visibility chain); no raster was produced — `
              + `make it visible first or inspect it with get_layer/get_layer_svg`,
            viewBox: { ...extracted.viewBox },
            bounds: extracted.bounds === null ? null : { ...extracted.bounds },
            diagnostics: { durationMs: Math.max(0, now() - startedAt), revision: current.revision },
          };

          report("render_layer", startedAt, DocumentReadEncoding.utf8ByteLength(JSON.stringify(data)), current.revision);

          return {
            ok: true as const,
            summary: `layer '${layerId}' is hidden at revision ${current.revision}`,
            revision: current.revision,
            data,
          };
        }

        if (extracted.bounds === null) {
          const data: Record<string, unknown> = {
            revision: current.revision,
            layerId,
            status: "empty" as const,
            image: null,
            visible,
            explanation: `layer '${layerId}' has no measurable painted bounds; no raster was produced — `
              + `inspect it with get_layer/get_layer_svg instead`,
            viewBox: { ...extracted.viewBox },
            bounds: null,
            diagnostics: { durationMs: Math.max(0, now() - startedAt), revision: current.revision },
          };

          report("render_layer", startedAt, DocumentReadEncoding.utf8ByteLength(JSON.stringify(data)), current.revision);

          return {
            ok: true as const,
            summary: `layer '${layerId}' is empty at revision ${current.revision}`,
            revision: current.revision,
            data,
          };
        }

        extractedSvg = extracted.svg;
        viewBox = { ...extracted.viewBox };
        bounds = extracted.bounds === null ? null : { ...extracted.bounds };
        warnings = extracted.warnings.map((warning) => ({ ...warning }));
      }

      const region = DocumentReadRenderRegion.of(input["region"]);

      if (region !== null) {
        extractedSvg = DocumentReadRenderRegion.crop(extractedSvg, region);
        viewBox = { ...region };
        bounds = { x: region.minX, y: region.minY, width: region.width, height: region.height };
      }

      const dimensions = DocumentReadRenderDimensions.fit(viewBox, {
        ...(typeof input["width"] === "number" ? { width: input["width"] } : {}),
        ...(typeof input["height"] === "number" ? { height: input["height"] } : {}),
      });

      const processed = RenderEffectPipeline.apply(
        {
          svg: extractedSvg,
          width: dimensions.width,
          height: dimensions.height,
          artwork: { x: 0, y: 0, width: dimensions.width, height: dimensions.height },
          viewBox,
        },
        input["effects"],
        {
          layers: () => RenderEffectLayerCollector.collect({ artwork: tree, manifest: current.manifest, rootId: wholeDocument ? null : layerId }),
        },
      );

      const scene = RenderTransparencyBackdrop.apply(processed.scene);

      const rendered = await dependencies.renderer.renderPng({
        svg: scene.svg,
        sanitized: true,
        revision: current.revision,
        width: scene.width,
        height: scene.height,
        background: { kind: "transparent" },
        fonts: await RenderFontSettings.forMarkup(scene.svg),
        purpose: "ai",
        signal: context.signal,
      });

      // Isolation: model input carries bytes and dimensions only, never the local render/cache path.
      const data: Record<string, unknown> = {
        revision: current.revision,
        layerId,
        ...(wholeDocument ? { wholeDocument: true as const } : {}),
        ...(region === null ? {} : { region: { x: region.minX, y: region.minY, width: region.width, height: region.height } }),
        status: "ready" as const,
        image: {
          mediaType: "image/png",
          dataBase64: DocumentReadEncoding.encodeBase64(rendered.bytes),
          width: rendered.width,
          height: rendered.height,
        },
        requestedDimensions: { width: dimensions.logicalWidth, height: dimensions.logicalHeight },
        ...(processed.reports.length === 0 ? {} : { effects: processed.reports }),
        viewBox: { ...viewBox },
        bounds,
        warnings: [
          ...warnings,
          ...(rendered.warnings ?? []).map((warning) => ({
            code: warning.code,
            message: warning.message,
          })),
        ],
        diagnostics: { durationMs: Math.max(0, now() - startedAt), revision: current.revision },
      };

      if (dimensions.clamped) {
        data["clamped"] = true as const;

        data["narrowing"] =
          `render size exceeded the bounded raster budget and was clamped to ${dimensions.width}x${dimensions.height} (requested ${dimensions.logicalWidth}x${dimensions.logicalHeight})`;
      }

      report("render_layer", startedAt, rendered.bytes.byteLength, current.revision);

      return {
        ok: true as const,
        summary: `raster for '${layerId}' at revision ${current.revision} (${rendered.width}x${rendered.height})`,
        revision: current.revision,
        data,
      };
    };
  }
}
