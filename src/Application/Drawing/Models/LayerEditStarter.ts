import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { BASE_LAYER_ID } from "@/Domain/Layers/Config/LayerDefaults";
import { LayerIdFactory } from "@/Domain/Layers/Models/LayerIdFactory";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import { ElementIdCollector } from "@/Domain/Transactions/Operations/Models/ElementIdCollector";
import { SubtreeIdDuplicator } from "@/Domain/Transactions/Operations/Models/SubtreeIdDuplicator";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

import type { LayerEditStart } from "../Interfaces/LayerEditStart";

export class LayerEditStarter
{
  static forLayer(engine: TransactionEngine, layerId: string): LayerEditStart | null
  {
    const tree = engine.treeState().artwork;
    const target = SvgNavigation.findByManagedId(tree, layerId);

    if (target === undefined) {
      return null;
    }

    return { layerId, isNewLayer: false, root: target.node, base: LayerEditStarter.parentMatrix(tree, target.path), takenIds: ElementIdCollector.collectAllElementIds(tree) };
  }

  static forNewLayer(engine: TransactionEngine, layerName: string): LayerEditStart
  {
    const tree = engine.treeState().artwork;
    const layerId = SubtreeIdDuplicator.uniqueIdInTree(tree, LayerIdFactory.slug(layerName));
    const base = SvgNavigation.findByManagedId(tree, BASE_LAYER_ID);

    return {
      layerId,
      isNewLayer: true,
      root: { kind: "element", name: "g", attrs: [[DATA_NOSVG_ID, layerId], ["id", layerId]], children: [] },
      base: base === undefined ? AffineMatrix.IDENTITY : BoundsMeasure.localToRootMatrix(tree, base.path),
      takenIds: [...ElementIdCollector.collectAllElementIds(tree), layerId],
    };
  }

  private static parentMatrix(tree: SvgTree, path: ChildPath): Matrix2D
  {
    return BoundsMeasure.localToRootMatrix(tree, path.slice(0, -1));
  }
}
