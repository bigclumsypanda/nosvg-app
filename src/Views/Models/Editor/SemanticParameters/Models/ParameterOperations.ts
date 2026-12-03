import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";

import type { ParameterSource } from "../Types/ParameterSource";

export class ParameterOperations
{
  static create(sources: readonly ParameterSource[], value: unknown): readonly DocumentOperation[]
  {
    return sources.map((source) => ({
      type: "set_parameter",
      layerId: source.layerId,
      parameterId: source.parameter.id,
      value,
    }));
  }
}
