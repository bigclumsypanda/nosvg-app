import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";

export interface ParameterSource
{
  readonly layerId: string;
  readonly parameter: ParameterDef;
}
