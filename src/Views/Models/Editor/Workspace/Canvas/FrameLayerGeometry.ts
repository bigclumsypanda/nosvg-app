import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import type { SemanticNode } from "@/Domain/Layers/Interfaces/SemanticNode";
import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";
import { LayerService } from "@/Domain/Layers/Models/LayerService";
import { LayerVisibleBounds } from "@/Domain/Layers/Models/LayerVisibleBounds";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { CompiledDrawOrder } from "@/Domain/Sorting/Interfaces/CompiledDrawOrder";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import { DrawOrderCompiler } from "@/Domain/Sorting/Models/DrawOrderCompiler";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

import { FrameLocalSpace } from "./FrameLocalSpace";
import type { FrameLayerBox } from "./Interfaces/FrameLayerBox";
import type { FrameSpace } from "./Interfaces/FrameSpace";

export class FrameLayerGeometry
{
  static measureFrame(engine: TransactionEngine, frame: Frame, sortingLayers: readonly SortingLayer[] = []): readonly FrameLayerBox[]
  {
    try {
      const { artwork, manifest } = engine.treeState();
      const drawOrder = DrawOrderCompiler.compile({ artwork, manifest, sortingLayers });

      return FrameLayerGeometry.measure({ space: FrameLocalSpace.of(frame), semantic: new LayerService(engine).project(), artwork, drawOrder });
    } catch {
      return [];
    }
  }

  static measure(
    input: { readonly space: FrameSpace; readonly semantic: SemanticTree; readonly artwork: SvgTree; readonly drawOrder?: Pick<CompiledDrawOrder, "ranks" | "parts"> },
  ): readonly FrameLayerBox[]
  {
    const ranked: { readonly box: FrameLayerBox; readonly rank: number }[] = [];

    for (const node of input.semantic.byId.values()) {
      if (node.id === BASE_LAYER_ID) {
        continue;
      }

      for (const piece of FrameLayerGeometry.pieces(input, node)) {
        ranked.push({ box: { ...FrameLayerGeometry.toBox(node, FrameLocalSpace.toWorldRect(input.space, piece.bounds)), paintPaths: piece.paths }, rank: piece.rank });
      }
    }

    return ranked
      .sort((left, right) => left.rank - right.rank || FrameLayerGeometry.comparePaths(left.box.path, right.box.path))
      .map((entry) => entry.box);
  }

  private static pieces(
    input: { readonly artwork: SvgTree; readonly drawOrder?: Pick<CompiledDrawOrder, "ranks" | "parts"> },
    node: SemanticNode,
  ): readonly { readonly bounds: Rect; readonly rank: number; readonly paths: readonly ChildPath[] }[]
  {
    const parts = input.drawOrder?.parts.get(node.id);

    if (parts === undefined) {
      const bounds = FrameLayerGeometry.boundsOf(input.artwork, node.path);

      return bounds === null ? [] : [{ bounds, rank: input.drawOrder?.ranks.get(node.id) ?? 0, paths: [node.path] }];
    }

    return parts.flatMap((part) => {
      const bounds = BoundsMeasure.union(part.paths.map((path) => FrameLayerGeometry.boundsOf(input.artwork, path)));

      return bounds === null ? [] : [{ bounds, rank: part.rank, paths: part.paths }];
    });
  }

  private static toBox(node: SemanticNode, bounds: FrameLayerBox["bounds"]): FrameLayerBox
  {
    return {
      paintPaths: [node.path],
      id: node.id,
      parentId: node.parentId === BASE_LAYER_ID ? null : node.parentId,
      name: node.name,
      path: node.path,
      locked: node.locked,
      visible: node.visible,
      isGroup: node.children.length > 0,
      bounds,
    };
  }

  private static boundsOf(artwork: SvgTree, path: ChildPath): Rect | null
  {
    try {
      return LayerVisibleBounds.of(artwork, path);
    } catch {
      return null;
    }
  }

  private static comparePaths(left: ChildPath, right: ChildPath): number
  {
    const length = Math.min(left.length, right.length);

    for (let index = 0; index < length; index += 1) {
      const difference = (left[index] ?? 0) - (right[index] ?? 0);

      if (difference !== 0) {
        return difference;
      }
    }

    return left.length - right.length;
  }
}
