import type { LayerBinding } from "@/Domain/Document/Interfaces/LayerBinding";

export interface BindingPlan
{
  readonly target: string;
  readonly bindings: readonly LayerBinding[];
}
