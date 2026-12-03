import type { Layer } from "ag-psd";

import type { LayeredExportNode } from "@/Application/Documents/Interfaces/LayeredExportNode";
import type { LayeredExportPlan } from "@/Application/Documents/Interfaces/LayeredExportPlan";
import type { LayeredExportSurface } from "@/Application/Documents/Interfaces/LayeredExportSurface";

export class PsdLayerMapper
{
  static mapLayers(plan: LayeredExportPlan, surfaces: readonly LayeredExportSurface[]): Layer[]
  {
    const byPath = new Map<string, LayeredExportSurface>();

    for (const surface of surfaces) {
      byPath.set(PsdLayerMapper.surfaceKey(surface.nodePath), surface);
    }

    return PsdLayerMapper.mapLevel(plan.roots, [], byPath);
  }

  private static mapLevel(nodes: readonly LayeredExportNode[], prefix: readonly number[], byPath: ReadonlyMap<string, LayeredExportSurface>): Layer[]
  {
    const mapped = nodes.map((node, index) => {
      const nodePath = [...prefix, index];

      if (node.kind === "group") {
        return PsdLayerMapper.mapGroup(node, nodePath, byPath);
      }

      return PsdLayerMapper.mapRaster(node, nodePath, byPath);
    });

    return mapped.reverse();
  }

  private static mapGroup(node: Extract<LayeredExportNode, { kind: "group" }>, nodePath: readonly number[], byPath: ReadonlyMap<string, LayeredExportSurface>): Layer
  {
    return {
      name: node.name,
      hidden: !node.visible,
      ...(node.locked ? { protected: { transparency: true, composite: true, position: true } } : {}),
      children: PsdLayerMapper.mapLevel(node.children, nodePath, byPath),
    };
  }

  private static mapRaster(node: Extract<LayeredExportNode, { kind: "raster" }>, nodePath: readonly number[], byPath: ReadonlyMap<string, LayeredExportSurface>): Layer
  {
    const surface = byPath.get(PsdLayerMapper.surfaceKey(nodePath));

    if (surface === undefined) {
      throw new Error(`PSD export has no rendered surface for layer '${node.name}'`);
    }

    return {
      name: node.name,
      left: surface.x,
      top: surface.y,
      blendMode: "normal",
      opacity: 1,
      hidden: !node.visible,
      ...(node.locked ? { protected: { transparency: true, composite: true, position: true } } : {}),
      ...(surface.empty ? {} : { imageData: { data: surface.bytes, width: surface.width, height: surface.height } }),
    };
  }

  private static surfaceKey(nodePath: readonly number[]): string
  {
    return nodePath.join(".");
  }
}
