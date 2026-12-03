import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

import type { MentionableLayer } from "../Interfaces/MentionableLayer";
import type { MentionableLayerFrame } from "../Interfaces/MentionableLayerFrame";
import { MentionTargetId } from "./MentionTargetId";

export class MentionableLayerProjector
{
  static project(frame: MentionableLayerFrame, artwork: SvgTree, manifest: NoSvgManifest): readonly MentionableLayer[]
  {
    const projected = SemanticTreeProjector.project({ artwork, manifest });
    const layers: MentionableLayer[] = [];

    for (const root of projected.roots) {
      MentionableLayerProjector.visit(frame, root, [], layers);
    }

    return layers;
  }

  private static visit(frame: MentionableLayerFrame, node: SemanticNode, ancestors: readonly string[], output: MentionableLayer[]): void
  {
    const isBase = node.id === BASE_LAYER_ID;
    const path = isBase ? ancestors : [...ancestors, node.name];

    if (!isBase) {
      output.push({
        id: MentionTargetId.forLayer(frame.id, node.id),
        layerId: node.id,
        frameId: frame.id,
        packId: frame.packId,
        name: node.name,
        path: [frame.name, ...path],
        ...(node.description === undefined ? {} : { description: node.description }),
      });
    }

    for (const child of node.children) {
      MentionableLayerProjector.visit(frame, child, path, output);
    }
  }
}
