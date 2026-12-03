import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

import type { RenderEffectLayer } from "../Interfaces/RenderEffectLayer";

export class RenderEffectLayerCollector
{
  static collect(input: { readonly artwork: SvgTree; readonly manifest: NoSvgManifest; readonly rootId: string | null }): readonly RenderEffectLayer[]
  {
    const semantic = SemanticTreeProjector.project({ artwork: input.artwork, manifest: input.manifest });
    const root = input.rootId === null ? semantic.byId.get(BASE_LAYER_ID) : semantic.byId.get(input.rootId);
    const starts = root === undefined ? semantic.roots : root.children;
    const layers: RenderEffectLayer[] = [];

    if (root !== undefined && input.rootId !== null) {
      RenderEffectLayerCollector.add(layers, input.artwork, root, 0);
    }

    const visit = (node: SemanticNode, depth: number): void => {
      if (!node.visible) {
        return;
      }

      RenderEffectLayerCollector.add(layers, input.artwork, node, depth);

      for (const child of node.children) {
        visit(child, depth + 1);
      }
    };

    for (const start of starts) {
      visit(start, 1);
    }

    return layers;
  }

  private static add(layers: RenderEffectLayer[], artwork: SvgTree, node: SemanticNode, depth: number): void
  {
    let bounds: ReturnType<typeof BoundsMeasure.forPath>["bounds"];

    try {
      bounds = BoundsMeasure.forPath(artwork, node.path).bounds;
    } catch {
      return;
    }

    if (bounds !== null) {
      layers.push({ id: node.id, name: node.name, depth, bounds });
    }
  }
}
