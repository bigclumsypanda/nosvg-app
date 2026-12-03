import { writePsdUint8Array } from "ag-psd";
import type { Psd } from "ag-psd";

import type { LayeredExportCanvas } from "@/Application/Documents/Interfaces/LayeredExportCanvas";
import type { LayeredExportEncoder } from "@/Application/Documents/Interfaces/LayeredExportEncoder";
import type { LayeredExportPlan } from "@/Application/Documents/Interfaces/LayeredExportPlan";
import type { LayeredExportSurface } from "@/Application/Documents/Interfaces/LayeredExportSurface";
import type { LayeredExportFormat } from "@/Application/Documents/Types/LayeredExportFormat";

import { PSD_EXPORT_CONFIG } from "../Config/PsdExportConfig";
import { PsdLayerMapper } from "./PsdLayerMapper";

export class PsdEncoder implements LayeredExportEncoder
{
  readonly format: LayeredExportFormat = "psd";
  readonly wantsComposite = true;

  encode(input: {
    readonly plan: LayeredExportPlan;
    readonly surfaces: readonly LayeredExportSurface[];
    readonly composite: LayeredExportSurface | null;
    readonly suggestedName: string;
  }): Promise<Uint8Array>
  {
    PsdEncoder.assertCanvasWithinPsdLimits(input.plan.canvas);
    PsdEncoder.assertStraightSurfaces(input.surfaces, input.composite);

    const psd: Psd = {
      width: input.plan.canvas.width,
      height: input.plan.canvas.height,
      children: PsdLayerMapper.mapLayers(input.plan, input.surfaces),
      imageData: PsdEncoder.fullCanvasComposite(input.composite, input.plan.canvas),
    };

    return Promise.resolve(writePsdUint8Array(psd, { noBackground: true }));
  }

  private static assertCanvasWithinPsdLimits(canvas: LayeredExportCanvas): void
  {
    if (canvas.width > PSD_EXPORT_CONFIG.maxDimension || canvas.height > PSD_EXPORT_CONFIG.maxDimension) {
      throw new Error(`PSD export canvas ${canvas.width}×${canvas.height} exceeds the Photoshop v1 ${PSD_EXPORT_CONFIG.maxDimension}-pixel limit`);
    }
  }

  private static assertStraightSurfaces(surfaces: readonly LayeredExportSurface[], composite: LayeredExportSurface | null): void
  {
    for (const surface of [...surfaces, ...composite === null ? [] : [composite]]) {
      if (surface.encoding !== "rgba8") {
        throw new Error(`PSD export needs straight RGBA surfaces but layer '${surface.name}' is ${surface.encoding}`);
      }
    }
  }

  private static fullCanvasComposite(composite: LayeredExportSurface | null, canvas: LayeredExportCanvas): { readonly data: Uint8Array; readonly width: number; readonly height: number }
  {
    if (composite === null || composite.empty) {
      return { data: new Uint8Array(canvas.width * canvas.height * 4), width: canvas.width, height: canvas.height };
    }

    if (composite.bytes.length !== composite.width * composite.height * 4) {
      throw new Error(`PSD export composite for '${composite.name}' has ${composite.bytes.length} bytes for a ${composite.width}×${composite.height} surface`);
    }

    const coversCanvas = composite.x === 0 && composite.y === 0 && composite.width === canvas.width && composite.height === canvas.height;

    if (coversCanvas) {
      return { data: composite.bytes, width: composite.width, height: composite.height };
    }

    if (composite.x < 0 || composite.y < 0 || composite.x + composite.width > canvas.width || composite.y + composite.height > canvas.height) {
      throw new Error(`PSD export composite for '${composite.name}' falls outside the ${canvas.width}×${canvas.height} canvas`);
    }

    const full = new Uint8Array(canvas.width * canvas.height * 4);

    for (let row = 0; row < composite.height; row += 1) {
      const croppedRow = composite.bytes.subarray(row * composite.width * 4, (row + 1) * composite.width * 4);
      full.set(croppedRow, ((composite.y + row) * canvas.width + composite.x) * 4);
    }

    return { data: full, width: canvas.width, height: canvas.height };
  }
}
