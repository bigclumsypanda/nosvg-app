import { Blend, Hash, List, type LucideIcon, Palette, ToggleRight, Type } from "lucide-react";

import type { ParameterKind } from "@/Domain/Document/Types/ParameterKind";

export const PARAMETER_KIND_ICONS: Readonly<Record<ParameterKind, LucideIcon>> = Object.freeze({
  color: Palette,
  number: Hash,
  opacity: Blend,
  boolean: ToggleRight,
  enum: List,
  text: Type,
});
