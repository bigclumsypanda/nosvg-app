import type { ExportJob } from "@/Application/Documents/Interfaces/ExportJob";
import type { LayeredExportNode } from "@/Application/Documents/Interfaces/LayeredExportNode";
import type { LayeredExportPlan } from "@/Application/Documents/Interfaces/LayeredExportPlan";
import type { LayeredExportSurface } from "@/Application/Documents/Interfaces/LayeredExportSurface";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import { RenderError } from "@/Application/Ports/Models/RenderError";
import { RenderFontSettings } from "@/Application/Rendering/Fonts/RenderFontSettings";

import { ExportCancellationError } from "../ExportCancellationError";
import { ExportJobTracker } from "../ExportJobTracker";
import { SvgExportError } from "../SvgExportError";

export class LayeredExportSurfaceRenderer
{
  static async renderAll(input: {
    readonly plan: LayeredExportPlan;
    readonly renderer: RendererAccessPort;
    readonly encoding: "png" | "rgba8";
    readonly job: ExportJob;
    readonly signal?: AbortSignal;
    readonly onRendered?: (fraction: number) => void;
  }): Promise<LayeredExportSurface[]>
  {
    const collected: LayeredExportSurface[] = [];
    const fragments = LayeredExportSurfaceRenderer.collectFragments(input.plan.roots, []);

    for (const [index, fragment] of fragments.entries()) {
      ExportJobTracker.assertCurrent(input.job);
      input.onRendered?.(index / Math.max(1, fragments.length));

      if (fragment.node.empty || fragment.node.fragmentSvg.length === 0) {
        const raster = fragment.node;

        collected.push({
          nodePath: fragment.nodePath,
          sourceLayerId: raster.sourceLayerId,
          name: raster.name,
          visible: raster.visible,
          locked: raster.locked,
          empty: true,
          x: 0,
          y: 0,
          width: 0,
          height: 0,
          bytes: new Uint8Array(),
          encoding: input.encoding,
        });

        continue;
      }

      const raster = fragment.node;
      const rendered = await LayeredExportSurfaceRenderer.renderFragment(input, raster.fragmentSvg);

      ExportJobTracker.assertCurrent(input.job);

      if (rendered.kind === "empty") {
        collected.push({
          nodePath: fragment.nodePath,
          sourceLayerId: raster.sourceLayerId,
          name: raster.name,
          visible: raster.visible,
          locked: raster.locked,
          empty: true,
          x: 0,
          y: 0,
          width: 0,
          height: 0,
          bytes: new Uint8Array(),
          encoding: input.encoding,
        });

        continue;
      }

      collected.push({
        nodePath: fragment.nodePath,
        sourceLayerId: raster.sourceLayerId,
        name: raster.name,
        visible: raster.visible,
        locked: raster.locked,
        empty: false,
        x: rendered.x,
        y: rendered.y,
        width: rendered.width,
        height: rendered.height,
        bytes: rendered.bytes,
        encoding: rendered.encoding,
      });
    }

    input.onRendered?.(1);

    return collected;
  }

  static async renderComposite(input: {
    readonly plan: LayeredExportPlan;
    readonly renderer: RendererAccessPort;
    readonly encoding: "png" | "rgba8";
    readonly job: ExportJob;
    readonly signal?: AbortSignal;
  }): Promise<LayeredExportSurface>
  {
    if (input.plan.compositeFragmentSvg.length === 0) {
      return LayeredExportSurfaceRenderer.emptyComposite(input.encoding);
    }

    ExportJobTracker.assertCurrent(input.job);
    const rendered = await LayeredExportSurfaceRenderer.renderFragment(input, input.plan.compositeFragmentSvg);
    ExportJobTracker.assertCurrent(input.job);

    if (rendered.kind === "empty") {
      return LayeredExportSurfaceRenderer.emptyComposite(input.encoding);
    }

    return {
      nodePath: [],
      sourceLayerId: "",
      name: "Composite",
      visible: true,
      locked: false,
      empty: false,
      x: rendered.x,
      y: rendered.y,
      width: rendered.width,
      height: rendered.height,
      bytes: rendered.bytes,
      encoding: rendered.encoding,
    };
  }

  private static emptyComposite(encoding: "png" | "rgba8"): LayeredExportSurface
  {
    return {
      nodePath: [],
      sourceLayerId: "",
      name: "Composite",
      visible: true,
      locked: false,
      empty: true,
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      bytes: new Uint8Array(),
      encoding,
    };
  }

  private static collectFragments(
    nodes: readonly LayeredExportNode[],
    prefix: readonly number[],
  ): { readonly node: Extract<LayeredExportNode, { kind: "raster" }>; readonly nodePath: readonly number[] }[]
  {
    const fragments: { readonly node: Extract<LayeredExportNode, { kind: "raster" }>; readonly nodePath: readonly number[] }[] = [];

    nodes.forEach((node, index) => {
      const nodePath = [...prefix, index];

      if (node.kind === "raster") {
        fragments.push({ node, nodePath });

        return;
      }

      fragments.push(...LayeredExportSurfaceRenderer.collectFragments(node.children, nodePath));
    });

    return fragments;
  }

  private static async renderFragment(input: {
    readonly plan: LayeredExportPlan;
    readonly renderer: RendererAccessPort;
    readonly encoding: "png" | "rgba8";
    readonly job: ExportJob;
    readonly signal?: AbortSignal;
  }, fragmentSvg: string)
  {
    try {
      if (input.renderer.renderLayerSurface === undefined) {
        throw new SvgExportError("native layered export is unavailable", [], "native-unavailable");
      }

      return await input.renderer.renderLayerSurface({
        svg: fragmentSvg,
        sanitized: true,
        revision: input.plan.revision,
        width: input.plan.canvas.width,
        height: input.plan.canvas.height,
        encoding: input.encoding,
        fonts: await RenderFontSettings.forMarkup(fragmentSvg),
        jobId: `layered-export-${input.job.sequence}`,
        signal: input.signal,
      });
    } catch (error) {
      if (error instanceof ExportCancellationError) {
        throw error;
      }

      if (input.signal?.aborted === true) {
        throw new ExportCancellationError("cancelled", "layered export was cancelled");
      }

      const warnings = error instanceof RenderError ? error.warnings.map((item) => item.message) : [];
      throw new SvgExportError(`layered export could not render a layer surface: ${error instanceof Error ? error.message : String(error)}`, warnings, "render-failed");
    }
  }
}
