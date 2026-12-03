import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface ParameterExpansionRequest
{
  readonly entries: readonly unknown[];
  readonly layerId: string;
  readonly root: SvgElement;
  readonly rootAliases: readonly string[];
  readonly takenIds: ReadonlyMap<string, string>;
}
