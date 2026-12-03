import { LayerLockedError } from "@/Domain/Layers/Models/LayerLockedError";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import { ElementIdCollector } from "@/Domain/Transactions/Operations/Models/ElementIdCollector";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

export class MutationTargetGuard
{
  private readonly engine: TransactionEngine;

  constructor(engine: TransactionEngine)
  {
    this.engine = engine;
  }

  requireTarget(layerId: string, operation: string): void
  {
    if (SvgNavigation.resolveTarget(this.engine.treeState().artwork, layerId) === undefined) {
      throw new Error(`${operation}: layer '${layerId}' does not exist`);
    }
  }

  assertUnlockedTarget(layerId: string): void
  {
    const manifest = this.engine.treeState().manifest;

    if (manifest.layers[layerId]?.locked === true) {
      throw new LayerLockedError(layerId);
    }
  }

  assertSubtreeUnlocked(layerId: string): void
  {
    const { artwork, manifest } = this.engine.treeState();
    const resolved = SvgNavigation.resolveTarget(artwork, layerId);

    if (resolved === undefined) {
      return;
    }

    for (const childId of ElementIdCollector.collectManagedIds(resolved.node)) {
      if (childId !== layerId && manifest.layers[childId]?.locked === true) {
        throw new LayerLockedError(childId);
      }
    }
  }
}
