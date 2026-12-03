import type { LayerBinding } from "@/Domain/Document/Interfaces/LayerBinding";

export interface TraceColorParameter
{
  readonly id: string;
  readonly name: string;
  readonly kind: "color";
  readonly bindings: readonly LayerBinding[];
}
