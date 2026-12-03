import type { ReparentValidationReason } from "@/Domain/Layers/Types/ReparentValidationReason";

export interface LayerDropCheck
{
  readonly allowed: boolean;
  readonly reason: ReparentValidationReason | "locked-source" | "locked-parent" | null;
}
