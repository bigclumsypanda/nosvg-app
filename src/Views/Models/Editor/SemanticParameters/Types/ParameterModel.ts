import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";

import type { ParameterSource } from "./ParameterSource";

export interface ParameterModel
{
  readonly id: string;
  readonly parameter: ParameterDef;
  readonly sources: readonly ParameterSource[];
  readonly value: unknown;
  readonly mixed: boolean;
  readonly invalid: boolean;
  readonly broken: boolean;
  readonly error: string | null;
  readonly locked: boolean;
  readonly key: string;
}
