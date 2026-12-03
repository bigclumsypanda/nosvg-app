import type { ParameterKind } from "@/Domain/Document/Types/ParameterKind";

import type { LocatedElement } from "./LocatedElement";

export interface BindingPlanRequest
{
  readonly kind: ParameterKind;
  readonly record: Readonly<Record<string, unknown>>;
  readonly elements: readonly LocatedElement[];
}
