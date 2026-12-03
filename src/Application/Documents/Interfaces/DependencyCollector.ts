import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface DependencyCollector
{
  readonly dependencies: SvgElement[];
}
