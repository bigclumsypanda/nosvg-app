import { strToU8, zipSync } from "fflate";

import type { LayeredExportCanvas } from "@/Application/Documents/Interfaces/LayeredExportCanvas";
import type { LayeredExportEncoder } from "@/Application/Documents/Interfaces/LayeredExportEncoder";
import type { LayeredExportNode } from "@/Application/Documents/Interfaces/LayeredExportNode";
import type { LayeredExportPlan } from "@/Application/Documents/Interfaces/LayeredExportPlan";
import type { LayeredExportSurface } from "@/Application/Documents/Interfaces/LayeredExportSurface";
import type { LayeredExportFormat } from "@/Application/Documents/Types/LayeredExportFormat";

import { ORA_EXPORT_CONFIG } from "../Config/OraExportConfig";
import type { OraDecodedImage } from "../Interfaces/OraDecodedImage";
import { OraImageScaler } from "./OraImageScaler";
import { OraPngDecoder } from "./OraPngDecoder";
import { OraPngEncoder } from "./OraPngEncoder";
import { OraStackXmlBuilder } from "./OraStackXmlBuilder";

export class OraEncoder implements LayeredExportEncoder
{
  readonly format: LayeredExportFormat = "ora";
  readonly wantsComposite = true;

  encode(input: {
    readonly plan: LayeredExportPlan;
    readonly surfaces: readonly LayeredExportSurface[];
    readonly composite: LayeredExportSurface | null;
    readonly suggestedName: string;
  }): Promise<Uint8Array>
  {
    OraEncoder.assertPngSurfaces(input.surfaces, input.composite);

    const merged = OraEncoder.mergedImage(input.composite, input.plan.canvas);
    const layerFiles = OraEncoder.layerFiles(input.plan, input.surfaces);
    const thumbnail = OraImageScaler.fitWithin(merged, ORA_EXPORT_CONFIG.thumbnailMaxSide);

    const fileForLayer = (nodePath: readonly number[]): string => {
      const file = layerFiles.byPath.get(nodePath.join("."));

      if (file === undefined) {
        throw new Error("ORA export has no file mapping for a planned layer");
      }

      return file;
    };

    const entries: Record<string, Uint8Array | [Uint8Array, { readonly level: 0 }]> = {
      mimetype: [strToU8(ORA_EXPORT_CONFIG.mimetype), { level: 0 }],
      "stack.xml": [strToU8(OraStackXmlBuilder.buildXml(input.plan, input.surfaces, fileForLayer)), { level: 0 }],
    };

    for (const file of layerFiles.ordered) {
      entries[file.name] = [file.bytes, { level: 0 }];
    }

    entries["mergedimage.png"] = [OraPngEncoder.encode(merged.width, merged.height, merged.bytes), { level: 0 }];
    entries["Thumbnails/thumbnail.png"] = [OraPngEncoder.encode(thumbnail.width, thumbnail.height, thumbnail.bytes), { level: 0 }];

    return Promise.resolve(zipSync(entries, { mtime: new Date(1980, 0, 1) }));
  }

  private static assertPngSurfaces(surfaces: readonly LayeredExportSurface[], composite: LayeredExportSurface | null): void
  {
    for (const surface of [...surfaces, ...composite === null ? [] : [composite]]) {
      if (surface.encoding !== "png") {
        throw new Error(`ORA export needs PNG surfaces but layer '${surface.name}' is ${surface.encoding}`);
      }
    }
  }

  private static mergedImage(composite: LayeredExportSurface | null, canvas: LayeredExportCanvas): OraDecodedImage
  {
    if (composite === null || composite.empty) {
      return { width: canvas.width, height: canvas.height, bytes: new Uint8Array(canvas.width * canvas.height * 4) };
    }

    const decoded = OraPngDecoder.decode(composite.bytes);

    if (decoded.width !== composite.width || decoded.height !== composite.height) {
      throw new Error(`ORA export composite for '${composite.name}' decodes to ${decoded.width}×${decoded.height} instead of ${composite.width}×${composite.height}`);
    }

    if (composite.x === 0 && composite.y === 0 && composite.width === canvas.width && composite.height === canvas.height) {
      return decoded;
    }

    if (composite.x < 0 || composite.y < 0 || composite.x + composite.width > canvas.width || composite.y + composite.height > canvas.height) {
      throw new Error(`ORA export composite for '${composite.name}' falls outside the ${canvas.width}×${canvas.height} canvas`);
    }

    const full = new Uint8Array(canvas.width * canvas.height * 4);

    for (let row = 0; row < decoded.height; row += 1) {
      const croppedRow = decoded.bytes.subarray(row * decoded.width * 4, (row + 1) * decoded.width * 4);
      full.set(croppedRow, ((composite.y + row) * canvas.width + composite.x) * 4);
    }

    return { width: canvas.width, height: canvas.height, bytes: full };
  }

  private static layerFiles(plan: LayeredExportPlan, surfaces: readonly LayeredExportSurface[]): {
    readonly byPath: ReadonlyMap<string, string>;
    readonly ordered: readonly { readonly name: string; readonly bytes: Uint8Array }[];
  }
  {
    const bySurface = new Map<string, LayeredExportSurface>();

    for (const surface of surfaces) {
      bySurface.set(surface.nodePath.join("."), surface);
    }

    const collected = { byPath: new Map<string, string>(), ordered: [] as { name: string; bytes: Uint8Array }[], counter: 0 };
    OraEncoder.collectLayerFiles(plan.roots, [], bySurface, collected);

    return collected;
  }

  private static validatedLayerBytes(surface: LayeredExportSurface): Uint8Array
  {
    const header = OraPngDecoder.peekHeader(surface.bytes);

    if (header.width !== surface.width || header.height !== surface.height) {
      throw new Error(`ORA export layer '${surface.name}' declares ${surface.width}×${surface.height} but its PNG is ${header.width}×${header.height}`);
    }

    return surface.bytes;
  }

  private static collectLayerFiles(
    nodes: readonly LayeredExportNode[],
    prefix: readonly number[],
    bySurface: ReadonlyMap<string, LayeredExportSurface>,
    collected: { readonly byPath: Map<string, string>; readonly ordered: { name: string; bytes: Uint8Array }[]; counter: number },
  ): void
  {
    nodes.forEach((node, index) => {
      const nodePath = [...prefix, index];

      if (node.kind === "group") {
        OraEncoder.collectLayerFiles(node.children, nodePath, bySurface, collected);

        return;
      }

      const surface = bySurface.get(nodePath.join("."));

      if (surface === undefined) {
        throw new Error(`ORA export has no rendered surface for layer '${node.name}'`);
      }

      collected.counter += 1;
      const name = `data/layer-${String(collected.counter).padStart(ORA_EXPORT_CONFIG.layerFilenameDigits, "0")}.png`;
      collected.byPath.set(nodePath.join("."), name);

      collected.ordered.push({
        name,
        bytes: surface.empty ? OraPngEncoder.encode(1, 1, new Uint8Array(4)) : OraEncoder.validatedLayerBytes(surface),
      });
    });
  }
}
