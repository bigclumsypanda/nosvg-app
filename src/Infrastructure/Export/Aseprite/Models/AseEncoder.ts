import { zlibSync } from "fflate";

import type { LayeredExportCanvas } from "@/Application/Documents/Interfaces/LayeredExportCanvas";
import type { LayeredExportEncoder } from "@/Application/Documents/Interfaces/LayeredExportEncoder";
import type { LayeredExportNode } from "@/Application/Documents/Interfaces/LayeredExportNode";
import type { LayeredExportPlan } from "@/Application/Documents/Interfaces/LayeredExportPlan";
import type { LayeredExportSurface } from "@/Application/Documents/Interfaces/LayeredExportSurface";
import type { LayeredExportFormat } from "@/Application/Documents/Types/LayeredExportFormat";

import { ASE_EXPORT_CONFIG } from "../Config/AseExportConfig";
import type { AseLayerRecord } from "../Interfaces/AseLayerRecord";
import { AsepriteBinaryWriter } from "./AsepriteBinaryWriter";

export class AseEncoder implements LayeredExportEncoder
{
  readonly format: LayeredExportFormat = "aseprite";

  encode(input: {
    readonly plan: LayeredExportPlan;
    readonly surfaces: readonly LayeredExportSurface[];
    readonly composite: LayeredExportSurface | null;
    readonly suggestedName: string;
  }): Promise<Uint8Array>
  {
    AseEncoder.assertCanvas(input.plan.canvas);
    AseEncoder.assertRgba8Surfaces(input.surfaces);

    const layers = AseEncoder.collectLayers(input.plan, input.surfaces);
    const file = new AsepriteBinaryWriter();
    AseEncoder.writeHeader(file, input.plan.canvas);

    const frame = new AsepriteBinaryWriter();

    for (const layer of layers) {
      frame.writeBytes(AseEncoder.layerChunk(layer));
    }

    layers.forEach((layer, layerIndex) => {
      if (layer.cel !== null) {
        frame.writeBytes(AseEncoder.celChunk(layerIndex, layer));
      }
    });

    frame.writeBytes(AseEncoder.profileChunk());

    const celCount = layers.filter((layer) => layer.cel !== null).length;
    const chunks = layers.length + celCount + 1;
    const frameBytes = frame.concat();
    file.writeUint32(16 + frameBytes.length);
    file.writeUint16(ASE_EXPORT_CONFIG.frameMagic);
    file.writeUint16(Math.min(chunks, 0xffff));
    file.writeUint16(ASE_EXPORT_CONFIG.frameDurationMs);
    file.writeZeros(2);
    file.writeUint32(chunks);
    file.writeBytes(frameBytes);

    const output = file.concat();
    new DataView(output.buffer).setUint32(0, output.length, true);

    return Promise.resolve(output);
  }

  private static assertCanvas(canvas: LayeredExportCanvas): void
  {
    if (canvas.width > ASE_EXPORT_CONFIG.maxDimension || canvas.height > ASE_EXPORT_CONFIG.maxDimension) {
      throw new Error(`Aseprite export canvas ${canvas.width}×${canvas.height} exceeds the ${ASE_EXPORT_CONFIG.maxDimension}-pixel format limit`);
    }
  }

  private static assertRgba8Surfaces(surfaces: readonly LayeredExportSurface[]): void
  {
    for (const surface of surfaces) {
      if (surface.encoding !== "rgba8") {
        throw new Error(`Aseprite export needs straight RGBA surfaces but layer '${surface.name}' is ${surface.encoding}`);
      }

      if (!surface.empty && surface.bytes.length !== surface.width * surface.height * 4) {
        throw new Error(`Aseprite export layer '${surface.name}' has ${surface.bytes.length} bytes for a ${surface.width}×${surface.height} surface`);
      }
    }
  }

  private static collectLayers(plan: LayeredExportPlan, surfaces: readonly LayeredExportSurface[]): AseLayerRecord[]
  {
    const byPath = new Map<string, LayeredExportSurface>();

    for (const surface of surfaces) {
      byPath.set(surface.nodePath.join("."), surface);
    }

    const layers: AseLayerRecord[] = [];
    AseEncoder.collectLevel(plan.roots, [], 0, byPath, layers);

    return layers;
  }

  private static collectLevel(nodes: readonly LayeredExportNode[], prefix: readonly number[], level: number, byPath: ReadonlyMap<string, LayeredExportSurface>, layers: AseLayerRecord[]): void
  {
    nodes.forEach((node, index) => {
      const nodePath = [...prefix, index];

      if (node.kind === "group") {
        layers.push({ name: node.name, visible: node.visible, locked: node.locked, group: true, level, cel: null });
        AseEncoder.collectLevel(node.children, nodePath, level + 1, byPath, layers);

        return;
      }

      const surface = byPath.get(nodePath.join("."));

      if (surface === undefined) {
        throw new Error(`Aseprite export has no rendered surface for layer '${node.name}'`);
      }

      layers.push({
        name: node.name,
        visible: node.visible,
        locked: node.locked,
        group: false,
        level,
        cel: surface.empty ? null : { x: surface.x, y: surface.y, width: surface.width, height: surface.height, bytes: surface.bytes },
      });
    });
  }

  private static writeHeader(file: AsepriteBinaryWriter, canvas: LayeredExportCanvas): void
  {
    file.writeUint32(0);
    file.writeUint16(ASE_EXPORT_CONFIG.fileMagic);
    file.writeUint16(1);
    file.writeUint16(canvas.width);
    file.writeUint16(canvas.height);
    file.writeUint16(ASE_EXPORT_CONFIG.colorDepth);
    file.writeUint32(ASE_EXPORT_CONFIG.headerFlags);
    file.writeUint16(ASE_EXPORT_CONFIG.frameDurationMs);
    file.writeUint32(0);
    file.writeUint32(0);
    file.writeUint8(0);
    file.writeZeros(3);
    file.writeUint16(0);
    file.writeUint8(0);
    file.writeUint8(0);
    file.writeInt16(0);
    file.writeInt16(0);
    file.writeUint16(0);
    file.writeUint16(0);
    file.writeZeros(84);
  }

  private static layerChunk(layer: AseLayerRecord): Uint8Array
  {
    let flags = 0;

    if (layer.visible) {
      flags |= ASE_EXPORT_CONFIG.layerVisible;
    }

    if (!layer.locked) {
      flags |= ASE_EXPORT_CONFIG.layerEditable;
    } else {
      flags |= ASE_EXPORT_CONFIG.layerLockMovement;
    }

    const data = new AsepriteBinaryWriter();
    data.writeUint16(flags);
    data.writeUint16(layer.group ? ASE_EXPORT_CONFIG.layerTypeGroup : ASE_EXPORT_CONFIG.layerTypeImage);
    data.writeUint16(layer.level);
    data.writeUint16(0);
    data.writeUint16(0);
    data.writeUint16(ASE_EXPORT_CONFIG.blendNormal);
    data.writeUint8(ASE_EXPORT_CONFIG.fullOpacity);
    data.writeZeros(3);
    data.writeString(layer.name);

    return AseEncoder.framedChunk(ASE_EXPORT_CONFIG.layerChunk, data.concat());
  }

  private static celChunk(layerIndex: number, layer: AseLayerRecord): Uint8Array
  {
    const cel = layer.cel;

    if (cel === null) {
      throw new Error(`Aseprite export layer '${layer.name}' has no cel to write`);
    }

    const data = new AsepriteBinaryWriter();
    data.writeUint16(layerIndex);
    data.writeInt16(cel.x);
    data.writeInt16(cel.y);
    data.writeUint8(ASE_EXPORT_CONFIG.fullOpacity);
    data.writeUint16(ASE_EXPORT_CONFIG.celCompressedImage);
    data.writeInt16(ASE_EXPORT_CONFIG.defaultZIndex);
    data.writeZeros(5);
    data.writeUint16(cel.width);
    data.writeUint16(cel.height);
    data.writeBytes(zlibSync(cel.bytes));

    return AseEncoder.framedChunk(ASE_EXPORT_CONFIG.celChunk, data.concat());
  }

  private static profileChunk(): Uint8Array
  {
    const data = new AsepriteBinaryWriter();
    data.writeUint16(ASE_EXPORT_CONFIG.profileSrgb);
    data.writeUint16(0);
    data.writeUint32(0);
    data.writeZeros(8);

    return AseEncoder.framedChunk(ASE_EXPORT_CONFIG.profileChunk, data.concat());
  }

  private static framedChunk(type: number, data: Uint8Array): Uint8Array
  {
    const chunk = new AsepriteBinaryWriter();
    chunk.writeUint32(6 + data.length);
    chunk.writeUint16(type);
    chunk.writeBytes(data);

    return chunk.concat();
  }
}
