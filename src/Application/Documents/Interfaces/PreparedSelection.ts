import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface PreparedSelection
{
  readonly content: SvgElement;
  readonly sourceContent: ReadonlySet<SvgElement>;
}
