import type { DefinitionUnits } from "../Types/DefinitionUnits";
import type { GradientKind } from "../Types/GradientKind";
import type { GradientStop } from "./GradientStop";

export interface GradientDefinitionRequest
{
  readonly id: string;
  readonly kind: GradientKind;
  readonly stops: readonly GradientStop[];
  readonly units: DefinitionUnits;
  readonly coordinates: Readonly<Record<string, number>>;
  readonly transform?: string;
}
