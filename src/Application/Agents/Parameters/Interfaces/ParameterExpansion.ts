import type { ParameterDef } from "@/Domain/Document/Interfaces/ParameterDef";

import type { ArtworkAttributeEdit } from "./ArtworkAttributeEdit";

export interface ParameterExpansion
{
  readonly parameters: readonly ParameterDef[];
  readonly edits: readonly ArtworkAttributeEdit[];
  readonly problems: readonly string[];
}
