import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";
import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

import type { ProjectedTree } from "./Interfaces/ProjectedTree";

export class SemanticTreeCache
{
  private readonly projected = new WeakMap<SvgTree, ProjectedTree>();

  project(engine: TransactionEngine): SemanticTree
  {
    const state = engine.treeState();
    const cached = this.projected.get(state.artwork);

    if (cached !== undefined && cached.manifest === state.manifest) {
      return cached.tree;
    }

    const tree = SemanticTreeProjector.project(state);

    this.projected.set(state.artwork, { manifest: state.manifest, tree });

    return tree;
  }
}
