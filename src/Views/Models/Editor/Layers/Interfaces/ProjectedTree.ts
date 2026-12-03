import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";

export interface ProjectedTree
{
  readonly manifest: NoSvgManifest;
  readonly tree: SemanticTree;
}
