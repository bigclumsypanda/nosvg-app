import type { RenderBounds } from "@/Application/Ports/Interfaces/RenderBounds";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import type { RenderPngResult } from "@/Application/Ports/Interfaces/RenderPngResult";
import { RenderError } from "@/Application/Ports/Models/RenderError";
import { RenderFontSettings } from "@/Application/Rendering/Fonts/RenderFontSettings";

import type { RasterExportPlan } from "../Interfaces/RasterExportPlan";
import { ExportCancellationError } from "./ExportCancellationError";
import { SvgExportError } from "./SvgExportError";

export class SvgExportRenderer
{
  static async renderRasterAsset(request: {
    readonly renderer: RendererAccessPort;
    readonly svg: string;
    readonly revision: number;
    readonly plan: RasterExportPlan;
    readonly bounds?: RenderBounds;
    readonly signal?: AbortSignal;
    readonly jobId: string;
  }): Promise<RenderPngResult>
  {
    try {
      return await request.renderer.renderPng({
        svg: request.svg,
        sanitized: true,
        revision: request.revision,
        width: request.plan.width,
        height: request.plan.height,
        bounds: request.bounds,
        background: request.plan.background,
        fonts: await RenderFontSettings.forMarkup(request.svg),
        purpose: "export",
        signal: request.signal,
        jobId: request.jobId,
      });
    } catch (error) {
      if (request.signal?.aborted === true) {
        throw new ExportCancellationError("cancelled", "PNG export was cancelled");
      }

      const warnings = error instanceof RenderError ? error.warnings.map((item) => item.message) : [];
      throw new SvgExportError(`PNG export could not render the artwork: ${SvgExportRenderer.errorMessage(error)}`, warnings, "render-failed");
    }
  }

  static assertRenderedDimensions(rendered: RenderPngResult, plan: RasterExportPlan | null): void
  {
    if (plan === null) {
      return;
    }

    if (rendered.width === plan.width && rendered.height === plan.height) {
      return;
    }

    throw new SvgExportError(`native renderer returned ${rendered.width}×${rendered.height} for a ${plan.width}×${plan.height} request`, [], "dimension-mismatch");
  }

  static async renderForComparison(renderer: RendererAccessPort, svg: string, revision: number): Promise<RenderPngResult>
  {
    try {
      return await renderer.renderPng({
        svg,
        sanitized: true,
        revision,
        background: { kind: "transparent" },
        fonts: await RenderFontSettings.forMarkup(svg),
        purpose: "export",
      });
    } catch (error) {
      const warnings = error instanceof RenderError ? error.warnings.map((warning) => warning.message) : [];
      throw new SvgExportError(`export validation could not render the SVG: ${SvgExportRenderer.errorMessage(error)}`, warnings, "render-failed");
    }
  }

  static assertVisualEquivalence(before: RenderPngResult, after: RenderPngResult): void
  {
    if (
      before.width !== after.width
      || before.height !== after.height
      || !SvgExportRenderer.sameBytes(before.bytes, after.bytes)
    ) {
      throw new SvgExportError(`export validation changed rendered output (${before.width}×${before.height} → ${after.width}×${after.height})`, [], "dimension-mismatch");
    }
  }

  private static sameBytes(left: Uint8Array, right: Uint8Array): boolean
  {
    if (left.length !== right.length) {
      return false;
    }

    return left.every((value, index) => value === right[index]);
  }

  private static errorMessage(error: unknown): string
  {
    return error instanceof Error ? error.message : String(error);
  }
}
