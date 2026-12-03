import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface LayerClipOutput
{
  readonly clipPaths: SvgElement[];
  readonly taken: Set<string>;
}
