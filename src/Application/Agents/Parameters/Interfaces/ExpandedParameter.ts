import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";

import type { ArtworkAttributeEdit } from "./ArtworkAttributeEdit";

export interface ExpandedParameter
{
  readonly parameter: ParameterDef;
  readonly edits: readonly ArtworkAttributeEdit[];
}
