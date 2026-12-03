import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";

export interface CreateLayerInput
{
  readonly name: string;
  readonly id?: string;
  readonly parentId?: string | null;
  readonly index?: number | null;
  readonly subtreeXml?: string;
  readonly description?: string;
  readonly tags?: readonly string[];
  readonly parameters?: readonly ParameterDef[];
}
