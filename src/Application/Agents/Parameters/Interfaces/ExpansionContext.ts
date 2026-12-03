import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";

export interface ExpansionContext
{
  readonly usedIds: ReadonlyMap<string, string>;
  readonly accepted: readonly ParameterDef[];
}
