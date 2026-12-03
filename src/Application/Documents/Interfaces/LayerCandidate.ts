import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface LayerCandidate
{
  readonly element: SvgElement;
  readonly sourceId: string | undefined;
  readonly name: string | undefined;
  readonly description: string | undefined;
  readonly forced: boolean;
}
