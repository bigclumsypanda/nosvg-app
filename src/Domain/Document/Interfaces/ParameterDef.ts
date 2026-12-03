import type { ParameterKind } from "../Types/ParameterKind";
import type { LayerBinding } from "./LayerBinding";
import type { ParameterConstraints } from "./ParameterConstraints";

export interface ParameterDef
{
  // Parameter schema version; omitted in legacy definitions and read as v1.
  schemaVersion?: number;
  id: string;
  name: string;
  kind: ParameterKind;
  default: unknown;
  current?: unknown;
  constraints?: ParameterConstraints;
  bindings: readonly LayerBinding[];
}
