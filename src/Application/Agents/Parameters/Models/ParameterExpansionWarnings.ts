import type { ParameterExpansion } from "../Interfaces/ParameterExpansion";

export class ParameterExpansionWarnings
{
  static from(expansion: ParameterExpansion | null): readonly { readonly code: string; readonly message: string }[]
  {
    return (expansion?.problems ?? []).map((message) => ({ code: "parameter_not_added", message }));
  }

  static missing(expansion: ParameterExpansion | null, layerId: string): readonly { readonly code: string; readonly message: string }[]
  {
    if (expansion !== null && expansion.parameters.length > 0) {
      return [];
    }

    return [{ code: "no_parameters", message: `layer '${layerId}' has no parameters, so the user cannot adjust it; add colors and key sizes with add_layer_parameters` }];
  }
}
