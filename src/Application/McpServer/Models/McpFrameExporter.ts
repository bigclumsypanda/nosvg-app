import { DocumentReadEncoding } from "@/Application/Agents/Models/DocumentReadEncoding";
import { DocumentReadRenderDimensions } from "@/Application/Agents/Models/DocumentReadRenderDimensions";
import { ProjectFileReadHandlers } from "@/Application/Agents/Tools/ProjectFileReadHandlers";
import type { NoSvgToolOutcome } from "@/Application/Agents/Types/NoSvgToolOutcome";
import { SvgExportCleaner } from "@/Application/Documents/Export/SvgExportCleaner";
import { SubtreeExtractionServiceFactory } from "@/Application/Documents/Subtree/SubtreeExtractionServiceFactory";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import { DrawOrderRendering } from "@/Application/Rendering/DrawOrder/DrawOrderRendering";
import { RenderFontSettings } from "@/Application/Rendering/Fonts/RenderFontSettings";
import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";

import { MCP_EXPORT_LIMITS } from "../Config/McpServerConfig";
import type { McpExportRequest } from "../Interfaces/McpExportRequest";
import type { McpProjectFileStore } from "../Interfaces/McpProjectFileStore";
import type { McpExportAsset } from "../Types/McpExportAsset";

export class McpFrameExporter
{
  private readonly renderer: RendererAccessPort;

  constructor(renderer: RendererAccessPort)
  {
    this.renderer = renderer;
  }

  async export(request: McpExportRequest): Promise<NoSvgToolOutcome>
  {
    const asset = await this.asset(request);

    if (!asset.ok) {
      return asset;
    }

    const label = McpFrameExporter.label(request);

    if (asset.value.kind === "svg") {
      return { ok: true, summary: `${label} as SVG (${asset.value.byteLength} bytes):\n${asset.value.svg}` };
    }

    const { bytes, width, height, clampedFrom } = asset.value;
    const clampedNote = clampedFrom === null ? "" : ` (clamped from ${clampedFrom})`;

    return {
      ok: true,
      summary: `${label} as PNG ${width}x${height}${clampedNote}, ${bytes.byteLength} bytes`,
      data: { frameId: request.target.frameId, layerId: request.layerId, image: { mediaType: "image/png", dataBase64: DocumentReadEncoding.encodeBase64(bytes), width, height } },
    };
  }

  async picture(request: Omit<McpExportRequest, "format">): Promise<{ readonly ok: true; readonly bytes: Uint8Array } | { readonly ok: false; readonly error: string }>
  {
    const source = McpFrameExporter.source({ ...request, format: "png" });

    if (!source.ok) {
      return source;
    }

    const asset = await this.png({ ...request, format: "png" }, source, { capped: false });

    return asset.ok && asset.value.kind === "png" ? { ok: true, bytes: asset.value.bytes } : { ok: false, error: asset.ok ? "the render produced no picture" : asset.error };
  }

  async exportToProject(request: McpExportRequest, store: McpProjectFileStore): Promise<NoSvgToolOutcome>
  {
    const asset = await this.asset(request);

    if (!asset.ok) {
      return asset;
    }

    if (request.isCurrent?.() === false) {
      return { ok: false, error: "The project or pack changed in NoSVG while the export rendered; nothing was saved." };
    }

    const extension = asset.value.kind;
    const bytes = asset.value.kind === "svg" ? new TextEncoder().encode(asset.value.svg) : asset.value.bytes;
    const stem = request.layerId === null ? request.target.name : `${request.target.name} ${request.layerId}`;

    try {
      const file = await store.add(`${stem}.${extension}`, bytes);

      return { ok: true, summary: `${McpFrameExporter.label(request)} as project file ${file.id}: ${file.name}`, data: { file: ProjectFileReadHandlers.describe(file) } };
    } catch (error) {
      return { ok: false, error: `export_frame: ${McpFrameExporter.message(error)}` };
    }
  }

  private async asset(request: McpExportRequest): Promise<{ readonly ok: true; readonly value: McpExportAsset } | { readonly ok: false; readonly error: string }>
  {
    const source = McpFrameExporter.source(request);

    if (!source.ok) {
      return source;
    }

    if (request.format === "svg") {
      return McpFrameExporter.svg(request, source.svg);
    }

    return this.png(request, source, { capped: true });
  }

  private static source(request: McpExportRequest): { readonly ok: true; readonly svg: string; readonly viewBox: ViewBox } | { readonly ok: false; readonly error: string }
  {
    const { target, layerId } = request;
    const painted = DrawOrderRendering.document({ artwork: target.artwork, manifest: target.manifest, revision: target.revision }, target.sortingLayers);

    if (layerId === null) {
      return { ok: true, svg: painted.document.artwork, viewBox: target.manifest.canvas.viewBox };
    }

    try {
      const extracted = SubtreeExtractionServiceFactory.create().extract(painted.document, {
        layerIds: [...DrawOrderRendering.expandIds([layerId], painted.aliases)],
        policy: "clean-export",
      });

      return { ok: true, svg: extracted.svg, viewBox: extracted.viewBox };
    } catch (error) {
      return { ok: false, error: `export_frame: layer '${layerId}' cannot be exported: ${McpFrameExporter.message(error)}` };
    }
  }

  private static svg(request: McpExportRequest, painted: string): { readonly ok: true; readonly value: McpExportAsset } | { readonly ok: false; readonly error: string }
  {
    let svg: string;

    try {
      svg = request.layerId === null ? SvgExportCleaner.clean(painted).svg : painted;
    } catch (error) {
      return { ok: false, error: `export_frame: ${McpFrameExporter.message(error)}` };
    }

    const byteLength = DocumentReadEncoding.utf8ByteLength(svg);

    if (byteLength > MCP_EXPORT_LIMITS.svgMaxBytes) {
      return { ok: false, error: `export_frame: the SVG is ${byteLength} bytes, over the ${MCP_EXPORT_LIMITS.svgMaxBytes} byte limit; export single layers (layerId) or use format "png"` };
    }

    return { ok: true, value: { kind: "svg", svg, byteLength } };
  }

  private async png(
    request: McpExportRequest,
    source: { readonly svg: string; readonly viewBox: ViewBox },
    limit: { readonly capped: boolean },
  ): Promise<{ readonly ok: true; readonly value: McpExportAsset } | { readonly ok: false; readonly error: string }>
  {
    const requested: { width?: number; height?: number } = request.width === undefined && request.height === undefined ? { width: source.viewBox.width } : {
      ...(request.width === undefined ? {} : { width: request.width }),
      ...(request.height === undefined ? {} : { height: request.height }),
    };

    const dimensions = DocumentReadRenderDimensions.fit(source.viewBox, requested, MCP_EXPORT_LIMITS.raster);

    const rendered = await this.renderer.renderPng({
      svg: source.svg,
      sanitized: true,
      revision: request.target.revision,
      width: dimensions.width,
      height: dimensions.height,
      background: request.layerId === null ? request.target.background : { kind: "transparent" },
      fonts: await RenderFontSettings.forMarkup(source.svg),
      purpose: "export",
      ...(request.signal === undefined ? {} : { signal: request.signal }),
    });

    if (limit.capped && rendered.bytes.byteLength > MCP_EXPORT_LIMITS.pngMaxBytes) {
      return { ok: false, error: `export_frame: the PNG is ${rendered.bytes.byteLength} bytes, over the ${MCP_EXPORT_LIMITS.pngMaxBytes} byte limit; ask for a smaller width or height` };
    }

    const clampedFrom = dimensions.clamped ? `${dimensions.logicalWidth}x${dimensions.logicalHeight}` : null;

    return { ok: true, value: { kind: "png", bytes: rendered.bytes, width: rendered.width, height: rendered.height, clampedFrom } };
  }

  private static label(request: McpExportRequest): string
  {
    const frame = request.target.frameId === null ? "document" : `frame '${request.target.frameId}'`;

    return request.layerId === null ? `Exported ${frame}` : `Exported layer '${request.layerId}' of ${frame}`;
  }

  private static message(error: unknown): string
  {
    return error instanceof Error ? error.message : "unknown error";
  }
}
