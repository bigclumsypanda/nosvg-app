import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface FrameSvgImportAdoption
{
  readonly node: SvgElement;
  readonly layerId: string;
  readonly renames: ReadonlyMap<string, string>;
  readonly importedIds: ReadonlySet<string>;
}
